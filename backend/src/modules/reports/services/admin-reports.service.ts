import { Injectable } from '@nestjs/common';
import {
  CaseStatus,
  DeliveryStatus,
  OutboxStatus,
  Prisma,
  RefundStatus,
  ReturnStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  REPORT_MAX_DAY_RANGE_DAYS,
  REPORT_MAX_MONTH_RANGE_DAYS,
  REPORT_TIMEZONE,
  REPORT_TOP_PRODUCTS_LIMIT,
  ReportGroupBy,
} from '../constants/report.constants';
import {
  ReportDateRangeQueryDto,
  ReportActivityResponseDto,
  ReportSummaryQueryDto,
  ReportSummaryResponseDto,
  RevenueBreakdownResponseDto,
  TopProductsResponseDto,
} from '../dto/report-query.dto';
import {
  ResolvedReportDateRange,
  resolveReportDateRange,
} from '../rules/report-date.rules';
import {
  aggregateReportSummary,
  aggregateRevenueBreakdown,
  aggregateTopProducts,
  DeliveredOrderRecord,
  ReturnReceiptRecord,
} from '../rules/report-aggregation.rules';

const orderReconciliationSelect = {
  paymentMethod: true,
  paymentStatus: true,
  paymentSummary: { select: { status: true } },
  syncOutbox: {
    where: { status: { not: OutboxStatus.DONE } },
    select: { status: true },
    take: 1,
  },
  refundObligations: {
    where: { status: RefundStatus.NEEDS_RECONCILIATION },
    select: { status: true },
    take: 1,
  },
  payments: {
    select: {
      reconciliations: {
        where: { status: CaseStatus.OPEN },
        select: { status: true },
        take: 1,
      },
    },
  },
} satisfies Prisma.OrderSelect;

@Injectable()
export class AdminReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getActivity(query: ReportDateRangeQueryDto): Promise<ReportActivityResponseDto> {
    const range = resolveReportDateRange(query.from, query.to, REPORT_MAX_DAY_RANGE_DAYS);
    const createdAt = { gte: range.startUtc, lt: range.endExclusiveUtc };
    const [newCustomers, groups] = await Promise.all([
      this.prisma.user.count({ where: { role: UserRole.CUSTOMER, createdAt } }),
      this.prisma.order.groupBy({
        by: ['status'],
        where: { createdAt },
        _count: { _all: true },
      }),
    ]);
    return {
      newCustomers,
      orders: groups.map(({ status, _count }) => ({ status, count: _count._all })),
    };
  }

  async getSummary(
    query: ReportSummaryQueryDto,
  ): Promise<ReportSummaryResponseDto> {
    const groupBy = query.groupBy ?? ReportGroupBy.DAY;
    const range = resolveReportDateRange(
      query.from,
      query.to,
      this.maxDaysFor(groupBy),
    );

    const data = await this.loadPeriodFinancialData(range);
    const summary = aggregateReportSummary(data);

    return {
      from: range.from,
      to: range.to,
      timezone: REPORT_TIMEZONE,
      groupBy,
      deliveredRevenue: summary.deliveredRevenue,
      returnedRevenue: summary.returnedRevenue,
      netRevenue: summary.netRevenue,
      deliveredOrderCount: summary.deliveredOrderCount,
      deliveredQuantity: summary.deliveredQuantity,
      returnedQuantity: summary.returnedQuantity,
      generatedAt: new Date().toISOString(),
      dataStatus: summary.dataStatus,
    };
  }

  async getRevenueBreakdown(
    query: ReportSummaryQueryDto,
  ): Promise<RevenueBreakdownResponseDto> {
    const groupBy = query.groupBy ?? ReportGroupBy.DAY;
    const range = resolveReportDateRange(
      query.from,
      query.to,
      this.maxDaysFor(groupBy),
    );

    const data = await this.loadPeriodFinancialData(range);
    const breakdown = aggregateRevenueBreakdown({
      from: range.from,
      to: range.to,
      groupBy,
      ...data,
    });

    return {
      from: range.from,
      to: range.to,
      timezone: REPORT_TIMEZONE,
      groupBy,
      items: breakdown.items,
      generatedAt: new Date().toISOString(),
      dataStatus: breakdown.dataStatus,
    };
  }

  async getTopProducts(
    query: ReportDateRangeQueryDto,
  ): Promise<TopProductsResponseDto> {
    const range = resolveReportDateRange(
      query.from,
      query.to,
      REPORT_MAX_MONTH_RANGE_DAYS,
    );

    const { deliveredItems, returnedItems } = await this.prisma.$transaction(
      async (tx) => {
        const [delivered, returned] = await Promise.all([
          tx.orderItem.findMany({
            where: {
              order: {
                deliveryStatus: DeliveryStatus.DELIVERED,
                deliveredAt: {
                  gte: range.startUtc,
                  lt: range.endExclusiveUtc,
                },
              },
            },
            select: {
              quantity: true,
              productName: true,
              variant: {
                select: {
                  productId: true,
                  product: { select: { name: true } },
                },
              },
            },
          }),
          tx.returnReceiptItem.findMany({
            where: {
              acceptedQuantity: { gt: 0 },
              receipt: {
                receivedAt: {
                  gte: range.startUtc,
                  lt: range.endExclusiveUtc,
                },
                request: {
                  status: {
                    in: [ReturnStatus.RECEIVED, ReturnStatus.COMPLETED],
                  },
                  order: {
                    deliveryStatus: DeliveryStatus.DELIVERED,
                    deliveredAt: { not: null },
                  },
                },
              },
            },
            select: {
              acceptedQuantity: true,
              requestItem: {
                select: {
                  orderItem: {
                    select: {
                      productName: true,
                      variant: {
                        select: {
                          productId: true,
                          product: { select: { name: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          }),
        ]);

        return { deliveredItems: delivered, returnedItems: returned };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );

    const items = aggregateTopProducts({
      deliveredItems,
      returnedItems,
      limit: REPORT_TOP_PRODUCTS_LIMIT,
    });

    return { items };
  }

  private maxDaysFor(groupBy: ReportGroupBy): number {
    return groupBy === ReportGroupBy.MONTH
      ? REPORT_MAX_MONTH_RANGE_DAYS
      : REPORT_MAX_DAY_RANGE_DAYS;
  }

  private async loadPeriodFinancialData(
    range: ResolvedReportDateRange,
  ): Promise<{
    deliveredOrders: DeliveredOrderRecord[];
    returnReceipts: ReturnReceiptRecord[];
    openReconciliationCasesInRange: number;
  }> {
    return this.prisma.$transaction(
      async (tx) => {
        const [rawDeliveredOrders, returnReceipts, openReconciliationCasesInRange] =
          await Promise.all([
            tx.order.findMany({
              where: {
                deliveryStatus: DeliveryStatus.DELIVERED,
                deliveredAt: {
                  gte: range.startUtc,
                  lt: range.endExclusiveUtc,
                },
              },
              select: {
                id: true,
                deliveredAt: true,
                subtotal: true,
                discountAmount: true,
                items: { select: { quantity: true } },
                ...orderReconciliationSelect,
              },
            }),
            tx.returnReceipt.findMany({
              where: {
                receivedAt: {
                  gte: range.startUtc,
                  lt: range.endExclusiveUtc,
                },
                request: {
                  status: {
                    in: [ReturnStatus.RECEIVED, ReturnStatus.COMPLETED],
                  },
                  order: {
                    deliveryStatus: DeliveryStatus.DELIVERED,
                    deliveredAt: { not: null },
                  },
                },
              },
              select: {
                id: true,
                receivedAt: true,
                request: {
                  select: {
                    order: { select: orderReconciliationSelect },
                  },
                },
                items: {
                  select: {
                    acceptedQuantity: true,
                    netAmountDelta: true,
                  },
                },
              },
            }),
            tx.paymentReconciliationCase.count({
              where: {
                status: CaseStatus.OPEN,
                createdAt: {
                  gte: range.startUtc,
                  lt: range.endExclusiveUtc,
                },
              },
            }),
          ]);

        const deliveredOrders: DeliveredOrderRecord[] = [];
        for (const order of rawDeliveredOrders) {
          if (order.deliveredAt !== null) {
            deliveredOrders.push({
              ...order,
              deliveredAt: order.deliveredAt,
            });
          }
        }

        return {
          deliveredOrders,
          returnReceipts,
          openReconciliationCasesInRange,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}
