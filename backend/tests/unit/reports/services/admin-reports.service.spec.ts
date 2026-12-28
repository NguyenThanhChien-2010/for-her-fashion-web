import {
  CaseStatus,
  DeliveryStatus,
  OutboxStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RefundStatus,
  ReturnStatus,
} from '@prisma/client';
import { PrismaService } from '../../../../src/modules/prisma/prisma.service';
import { AdminReportsService } from '../../../../src/modules/reports/services/admin-reports.service';
import {
  REPORT_TIMEZONE,
  ReportDataStatus,
  ReportGroupBy,
} from '../../../../src/modules/reports/constants/report.constants';

function makeOrder(
  overrides: Partial<{
    id: number;
    deliveredAt: Date;
    subtotal: number;
    discountAmount: number;
    items: Array<{ quantity: number }>;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    paymentSummary: { status: PaymentStatus } | null;
    syncOutbox: Array<{ status: OutboxStatus }>;
    refundObligations: Array<{ status: RefundStatus }>;
    payments: Array<{ reconciliations: Array<{ status: CaseStatus }> }>;
  }> = {},
) {
  return {
    id: overrides.id ?? 1,
    deliveredAt: overrides.deliveredAt ?? new Date('2026-11-17T03:00:00.000Z'),
    subtotal: new Prisma.Decimal(overrides.subtotal ?? 1_000_000),
    discountAmount: new Prisma.Decimal(overrides.discountAmount ?? 100_000),
    items: overrides.items ?? [{ quantity: 2 }],
    paymentMethod: overrides.paymentMethod ?? PaymentMethod.VNPAY,
    paymentStatus: overrides.paymentStatus ?? PaymentStatus.PAID,
    paymentSummary: overrides.paymentSummary ?? null,
    syncOutbox: overrides.syncOutbox ?? [],
    refundObligations: overrides.refundObligations ?? [],
    payments: overrides.payments ?? [],
  };
}

function makeReturnReceipt(
  overrides: Partial<{
    id: number;
    receivedAt: Date;
    items: Array<{ acceptedQuantity: number; netAmountDelta: number }>;
    order: ReturnType<typeof makeOrder>;
  }> = {},
) {
  return {
    id: overrides.id ?? 10,
    receivedAt: overrides.receivedAt ?? new Date('2026-11-18T05:00:00.000Z'),
    request: {
      order: overrides.order ?? makeOrder(),
    },
    items: (
      overrides.items ?? [{ acceptedQuantity: 1, netAmountDelta: -300_000 }]
    ).map((item) => ({
      acceptedQuantity: item.acceptedQuantity,
      netAmountDelta: new Prisma.Decimal(item.netAmountDelta),
    })),
  };
}

describe('AdminReportsService', () => {
  it('counts new customers and groups orders for the same Vietnamese calendar days', async () => {
    const count = jest.fn().mockResolvedValue(3);
    const groupBy = jest.fn().mockResolvedValue([
      { status: 'DELIVERED', _count: { _all: 4 } },
    ]);
    const service = new AdminReportsService({
      user: { count },
      order: { groupBy },
    } as unknown as PrismaService);
    const result = await service.getActivity({ from: '2026-11-30', to: '2026-12-01' });
    const createdAt = {
      gte: new Date('2026-11-29T17:00:00Z'),
      lt: new Date('2026-12-01T17:00:00Z'),
    };
    expect(count).toHaveBeenCalledWith({ where: { role: 'CUSTOMER', createdAt } });
    expect(groupBy).toHaveBeenCalledWith({
      by: ['status'], where: { createdAt }, _count: { _all: true },
    });
    expect(result).toEqual({ newCustomers: 3, orders: [{ status: 'DELIVERED', count: 4 }] });
  });

  let service: AdminReportsService;
  let tx: {
    order: { findMany: jest.Mock };
    returnReceipt: { findMany: jest.Mock };
    paymentReconciliationCase: { count: jest.Mock };
    orderItem: { findMany: jest.Mock };
    returnReceiptItem: { findMany: jest.Mock };
  };
  let prisma: { $transaction: jest.Mock };

  beforeEach(() => {
    tx = {
      order: { findMany: jest.fn().mockResolvedValue([]) },
      returnReceipt: { findMany: jest.fn().mockResolvedValue([]) },
      paymentReconciliationCase: { count: jest.fn().mockResolvedValue(0) },
      orderItem: { findMany: jest.fn().mockResolvedValue([]) },
      returnReceiptItem: { findMany: jest.fn().mockResolvedValue([]) },
    };
    prisma = {
      $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    };
    service = new AdminReportsService(prisma as unknown as PrismaService);
  });

  describe('getSummary', () => {
    it('computes net revenue excluding shipping fee, recognizes return by receipt date, and ignores rejected return items', async () => {
      tx.order.findMany.mockResolvedValue([
        makeOrder({
          id: 1,
          deliveredAt: new Date('2026-11-17T03:00:00.000Z'),
          subtotal: 1_000_000,
          discountAmount: 200_000, // merchandise net = 800,000 (shippingFee excluded)
          items: [{ quantity: 2 }, { quantity: 1 }],
        }),
        makeOrder({
          id: 2,
          deliveredAt: new Date('2026-11-18T10:00:00.000Z'),
          subtotal: 500_000,
          discountAmount: 0,
          items: [{ quantity: 1 }],
          paymentStatus: PaymentStatus.PAID,
        }),
      ]);
      tx.returnReceipt.findMany.mockResolvedValue([
        makeReturnReceipt({
          id: 101,
          receivedAt: new Date('2026-11-18T04:00:00.000Z'),
          items: [
            { acceptedQuantity: 1, netAmountDelta: -250_000 },
            // Rejected item (acceptedQuantity = 0) must not deduct revenue or quantity
            { acceptedQuantity: 0, netAmountDelta: -150_000 },
          ],
        }),
        makeReturnReceipt({
          id: 102,
          receivedAt: new Date('2026-11-19T02:00:00.000Z'),
          // Positive netAmountDelta storage convention also handled safely via abs()
          items: [{ acceptedQuantity: 2, netAmountDelta: 100_000 }],
        }),
      ]);

      const result = await service.getSummary({
        from: '2026-11-17',
        to: '2026-11-19',
        groupBy: ReportGroupBy.DAY,
      });

      expect(result).toMatchObject({
        from: '2026-11-17',
        to: '2026-11-19',
        timezone: REPORT_TIMEZONE,
        groupBy: ReportGroupBy.DAY,
        deliveredRevenue: 1_300_000,
        returnedRevenue: 350_000,
        netRevenue: 950_000,
        deliveredOrderCount: 2,
        deliveredQuantity: 4,
        returnedQuantity: 3,
        dataStatus: ReportDataStatus.CONFIRMED,
      });
      expect(Number.isNaN(Date.parse(result.generatedAt))).toBe(false);

      // Must query by deliveryStatus=DELIVERED & deliveredAt without filtering out return statuses
      const orderWhere = tx.order.findMany.mock.calls[0][0].where;
      expect(orderWhere).toEqual({
        deliveryStatus: DeliveryStatus.DELIVERED,
        deliveredAt: {
          gte: new Date('2026-11-16T17:00:00.000Z'),
          lt: new Date('2026-11-19T17:00:00.000Z'),
        },
      });
      expect(orderWhere.status).toBeUndefined();

      const receiptWhere = tx.returnReceipt.findMany.mock.calls[0][0].where;
      expect(receiptWhere.request.status).toEqual({
        in: [ReturnStatus.RECEIVED, ReturnStatus.COMPLETED],
      });
    });

    it('returns negative netRevenue when period only contains return receipts', async () => {
      tx.order.findMany.mockResolvedValue([]);
      tx.returnReceipt.findMany.mockResolvedValue([
        makeReturnReceipt({
          receivedAt: new Date('2026-11-20T03:00:00.000Z'),
          items: [{ acceptedQuantity: 1, netAmountDelta: 450_000 }],
        }),
      ]);

      const result = await service.getSummary({
        from: '2026-11-20',
        to: '2026-11-20',
        groupBy: ReportGroupBy.DAY,
      });

      expect(result).toMatchObject({
        deliveredRevenue: 0,
        returnedRevenue: 450_000,
        netRevenue: -450_000,
        deliveredOrderCount: 0,
        deliveredQuantity: 0,
        returnedQuantity: 1,
        dataStatus: ReportDataStatus.CONFIRMED,
      });
    });

    it('flags an UNPAID delivered online order as PENDING_RECONCILIATION', async () => {
      tx.order.findMany.mockResolvedValue([
        makeOrder({
          paymentStatus: PaymentStatus.UNPAID,
          paymentSummary: null,
        }),
      ]);

      const result = await service.getSummary({
        from: '2026-11-17',
        to: '2026-11-17',
        groupBy: ReportGroupBy.DAY,
      });

      expect(result.dataStatus).toBe(ReportDataStatus.PENDING_RECONCILIATION);
    });

    it('confirms a delivered COD order even when its payment status remains UNPAID', async () => {
      tx.order.findMany.mockResolvedValue([
        makeOrder({
          paymentMethod: PaymentMethod.COD,
          paymentStatus: PaymentStatus.UNPAID,
          paymentSummary: null,
        }),
      ]);

      const result = await service.getSummary({
        from: '2026-11-17',
        to: '2026-11-17',
        groupBy: ReportGroupBy.DAY,
      });

      expect(result.dataStatus).toBe(ReportDataStatus.CONFIRMED);
    });

    it('still flags a delivered COD order with an explicit reconciliation state', async () => {
      tx.order.findMany.mockResolvedValue([
        makeOrder({
          paymentMethod: PaymentMethod.COD,
          paymentStatus: PaymentStatus.NEEDS_RECONCILIATION,
        }),
      ]);

      const result = await service.getSummary({
        from: '2026-11-17',
        to: '2026-11-17',
        groupBy: ReportGroupBy.DAY,
      });

      expect(result.dataStatus).toBe(ReportDataStatus.PENDING_RECONCILIATION);
    });

    it('trusts PaymentSummary PAID over stale Order.paymentStatus UNPAID', async () => {
      tx.order.findMany.mockResolvedValue([
        makeOrder({
          paymentStatus: PaymentStatus.UNPAID,
          paymentSummary: { status: PaymentStatus.PAID },
        }),
      ]);

      const result = await service.getSummary({
        from: '2026-11-17',
        to: '2026-11-17',
        groupBy: ReportGroupBy.DAY,
      });

      expect(result.dataStatus).toBe(ReportDataStatus.CONFIRMED);
    });

    it('flags PENDING_RECONCILIATION when open reconciliation cases, unresolved refunds, or pending sync jobs exist', async () => {
      tx.paymentReconciliationCase.count.mockResolvedValueOnce(1);
      const resCase = await service.getSummary({
        from: '2026-11-17',
        to: '2026-11-17',
        groupBy: ReportGroupBy.DAY,
      });
      expect(resCase.dataStatus).toBe(ReportDataStatus.PENDING_RECONCILIATION);

      tx.order.findMany.mockResolvedValueOnce([
        makeOrder({
          refundObligations: [{ status: RefundStatus.NEEDS_RECONCILIATION }],
        }),
      ]);
      const resRefund = await service.getSummary({
        from: '2026-11-17',
        to: '2026-11-17',
        groupBy: ReportGroupBy.DAY,
      });
      expect(resRefund.dataStatus).toBe(
        ReportDataStatus.PENDING_RECONCILIATION,
      );

      tx.order.findMany.mockResolvedValueOnce([
        makeOrder({
          syncOutbox: [{ status: OutboxStatus.FAILED }],
        }),
      ]);
      const resSync = await service.getSummary({
        from: '2026-11-17',
        to: '2026-11-17',
        groupBy: ReportGroupBy.DAY,
      });
      expect(resSync.dataStatus).toBe(ReportDataStatus.PENDING_RECONCILIATION);

      tx.order.findMany.mockResolvedValueOnce([
        makeOrder({
          paymentStatus: PaymentStatus.NEEDS_RECONCILIATION,
        }),
      ]);
      const resPaymentRecon = await service.getSummary({
        from: '2026-11-17',
        to: '2026-11-17',
        groupBy: ReportGroupBy.DAY,
      });
      expect(resPaymentRecon.dataStatus).toBe(
        ReportDataStatus.PENDING_RECONCILIATION,
      );
    });
  });

  describe('getRevenueBreakdown', () => {
    it('fills empty days with zeros and buckets events by Asia/Ho_Chi_Minh date', async () => {
      tx.order.findMany.mockResolvedValue([
        makeOrder({
          id: 1,
          // 2026-11-17T16:30:00Z = 2026-11-17 23:30:00+07:00 -> 2026-11-17
          deliveredAt: new Date('2026-11-17T16:30:00.000Z'),
          subtotal: 800_000,
          discountAmount: 0,
        }),
        makeOrder({
          id: 2,
          // 2026-11-17T17:30:00Z = 2026-11-18 00:30:00+07:00 -> 2026-11-18
          deliveredAt: new Date('2026-11-17T17:30:00.000Z'),
          subtotal: 500_000,
          discountAmount: 50_000,
        }),
      ]);
      tx.returnReceipt.findMany.mockResolvedValue([
        makeReturnReceipt({
          id: 11,
          // 2026-11-19 10:00+07:00 -> return-only day
          receivedAt: new Date('2026-11-19T03:00:00.000Z'),
          items: [{ acceptedQuantity: 1, netAmountDelta: 200_000 }],
        }),
      ]);

      const result = await service.getRevenueBreakdown({
        from: '2026-11-17',
        to: '2026-11-20',
        groupBy: ReportGroupBy.DAY,
      });

      expect(result.items).toEqual([
        {
          period: '2026-11-17',
          periodStart: '2026-11-17',
          periodEnd: '2026-11-17',
          deliveredOrderCount: 1,
          deliveredRevenue: 800_000,
          returnedRevenue: 0,
          netRevenue: 800_000,
        },
        {
          period: '2026-11-18',
          periodStart: '2026-11-18',
          periodEnd: '2026-11-18',
          deliveredOrderCount: 1,
          deliveredRevenue: 450_000,
          returnedRevenue: 0,
          netRevenue: 450_000,
        },
        {
          period: '2026-11-19',
          periodStart: '2026-11-19',
          periodEnd: '2026-11-19',
          deliveredOrderCount: 0,
          deliveredRevenue: 0,
          returnedRevenue: 200_000,
          netRevenue: -200_000,
        },
        {
          period: '2026-11-20',
          periodStart: '2026-11-20',
          periodEnd: '2026-11-20',
          deliveredOrderCount: 0,
          deliveredRevenue: 0,
          returnedRevenue: 0,
          netRevenue: 0,
        },
      ]);
    });

    it('groups by MONTH with clamped periodStart/periodEnd and zero-filled months', async () => {
      tx.order.findMany.mockResolvedValue([
        makeOrder({
          id: 1,
          // 2026-11-30T17:15:00Z = 2026-12-01 00:15+07:00 -> 2026-12
          deliveredAt: new Date('2026-11-30T17:15:00.000Z'),
          subtotal: 1_200_000,
          discountAmount: 100_000,
        }),
      ]);

      const result = await service.getRevenueBreakdown({
        from: '2026-11-17',
        to: '2027-01-10',
        groupBy: ReportGroupBy.MONTH,
      });

      expect(result.groupBy).toBe(ReportGroupBy.MONTH);
      expect(result.items).toEqual([
        {
          period: '2026-11',
          periodStart: '2026-11-17',
          periodEnd: '2026-11-30',
          deliveredOrderCount: 0,
          deliveredRevenue: 0,
          returnedRevenue: 0,
          netRevenue: 0,
        },
        {
          period: '2026-12',
          periodStart: '2026-12-01',
          periodEnd: '2026-12-31',
          deliveredOrderCount: 1,
          deliveredRevenue: 1_100_000,
          returnedRevenue: 0,
          netRevenue: 1_100_000,
        },
        {
          period: '2027-01',
          periodStart: '2027-01-01',
          periodEnd: '2027-01-10',
          deliveredOrderCount: 0,
          deliveredRevenue: 0,
          returnedRevenue: 0,
          netRevenue: 0,
        },
      ]);
    });
  });

  describe('getTopProducts', () => {
    it('aggregates across variants, excludes non-positive netQuantity, tie-breaks by numeric productId ASC, and limits to top 5', async () => {
      tx.orderItem.findMany.mockResolvedValue([
        // Product 10 across 2 variants: delivered = 5
        {
          quantity: 3,
          productName: 'Old Name 10',
          variant: { productId: 10, product: { name: 'Áo dài 10' } },
        },
        {
          quantity: 2,
          productName: 'Old Name 10',
          variant: { productId: 10, product: { name: 'Áo dài 10' } },
        },
        // Product 2: delivered = 4 -> ties with Product 10 after Product 10 returns 1; numeric 2 < 10
        {
          quantity: 4,
          productName: 'Áo kiểu 2',
          variant: { productId: 2, product: { name: 'Áo kiểu 2' } },
        },
        // Product 3: delivered = 6
        {
          quantity: 6,
          productName: 'Đầm 3',
          variant: { productId: 3, product: { name: 'Đầm 3' } },
        },
        // Product 4: delivered = 3
        {
          quantity: 3,
          productName: 'Quần 4',
          variant: { productId: 4, product: { name: 'Quần 4' } },
        },
        // Product 5: delivered = 2
        {
          quantity: 2,
          productName: 'Chân váy 5',
          variant: { productId: 5, product: { name: 'Chân váy 5' } },
        },
        // Product 6: delivered = 1 (should be cut off at rank 6)
        {
          quantity: 1,
          productName: 'Áo yếm 6',
          variant: { productId: 6, product: { name: 'Áo yếm 6' } },
        },
        // Product 7: delivered = 2, returned = 2 -> net 0 (excluded)
        {
          quantity: 2,
          productName: 'Sản phẩm 7',
          variant: { productId: 7, product: { name: 'Sản phẩm 7' } },
        },
      ]);

      tx.returnReceiptItem.findMany.mockResolvedValue([
        {
          acceptedQuantity: 1,
          requestItem: {
            orderItem: {
              productName: 'Old Name 10',
              variant: { productId: 10, product: { name: 'Áo dài 10' } },
            },
          },
        },
        {
          acceptedQuantity: 2,
          requestItem: {
            orderItem: {
              productName: 'Sản phẩm 7',
              variant: { productId: 7, product: { name: 'Sản phẩm 7' } },
            },
          },
        },
        // Product 8 only returned (net = -1, excluded)
        {
          acceptedQuantity: 1,
          requestItem: {
            orderItem: {
              productName: 'Sản phẩm 8',
              variant: { productId: 8, product: { name: 'Sản phẩm 8' } },
            },
          },
        },
      ]);

      const result = await service.getTopProducts({
        from: '2026-11-17',
        to: '2026-11-25',
      });

      expect(result.items).toEqual([
        {
          rank: 1,
          productId: '3',
          name: 'Đầm 3',
          deliveredQuantity: 6,
          returnedQuantity: 0,
          netQuantity: 6,
        },
        {
          rank: 2,
          productId: '2',
          name: 'Áo kiểu 2',
          deliveredQuantity: 4,
          returnedQuantity: 0,
          netQuantity: 4,
        },
        {
          rank: 3,
          productId: '10',
          name: 'Áo dài 10',
          deliveredQuantity: 5,
          returnedQuantity: 1,
          netQuantity: 4,
        },
        {
          rank: 4,
          productId: '4',
          name: 'Quần 4',
          deliveredQuantity: 3,
          returnedQuantity: 0,
          netQuantity: 3,
        },
        {
          rank: 5,
          productId: '5',
          name: 'Chân váy 5',
          deliveredQuantity: 2,
          returnedQuantity: 0,
          netQuantity: 2,
        },
      ]);
    });
  });
});
