import {
  CaseStatus,
  OutboxStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RefundStatus,
} from '@prisma/client';
import {
  REPORT_TOP_PRODUCTS_LIMIT,
  ReportDataStatus,
  ReportGroupBy,
} from '../constants/report.constants';
import {
  buildPeriodBuckets,
  formatVietnamPeriod,
} from './report-date.rules';
import type {
  RevenueBreakdownItemDto,
  TopProductItemDto,
} from '../dto/report-query.dto';

export interface ReportOrderReconciliationSlice {
  readonly paymentMethod: PaymentMethod;
  readonly paymentStatus: PaymentStatus;
  readonly paymentSummary: { readonly status: PaymentStatus } | null;
  readonly syncOutbox: readonly { readonly status: OutboxStatus }[];
  readonly refundObligations: readonly { readonly status: RefundStatus }[];
  readonly payments: readonly {
    readonly reconciliations: readonly { readonly status: CaseStatus }[];
  }[];
}

export interface DeliveredOrderRecord extends ReportOrderReconciliationSlice {
  readonly id: number;
  readonly deliveredAt: Date;
  readonly subtotal: Prisma.Decimal;
  readonly discountAmount: Prisma.Decimal;
  readonly items: readonly { readonly quantity: number }[];
}

export interface ReturnReceiptRecord {
  readonly id: number;
  readonly receivedAt: Date;
  readonly request: {
    readonly order: ReportOrderReconciliationSlice;
  };
  readonly items: readonly {
    readonly acceptedQuantity: number;
    readonly netAmountDelta: Prisma.Decimal;
  }[];
}

export interface DeliveredProductItemRecord {
  readonly quantity: number;
  readonly productName: string;
  readonly variant: {
    readonly productId: number;
    readonly product: { readonly name: string } | null;
  };
}

export interface ReturnedProductItemRecord {
  readonly acceptedQuantity: number;
  readonly requestItem: {
    readonly orderItem: {
      readonly productName: string;
      readonly variant: {
        readonly productId: number;
        readonly product: { readonly name: string } | null;
      };
    };
  };
}

export function decimalToIntegerBigInt(value: Prisma.Decimal): bigint {
  const fixed = value.toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toFixed(0);
  return BigInt(fixed);
}

export function bigIntToSafeNumber(value: bigint): number {
  const num = Number(value);
  if (!Number.isSafeInteger(num)) {
    throw new RangeError(
      `Report metric exceeds safe integer range: ${value.toString()}`,
    );
  }
  return num;
}

/**
 * Doanh thu tiền hàng của một đơn giao thành công sau giảm giá,
 * không gồm phí vận chuyển (subtotal - discountAmount = tổng netAmount của các dòng).
 */
export function computeDeliveredOrderMerchandiseRevenue(order: {
  readonly subtotal: Prisma.Decimal;
  readonly discountAmount: Prisma.Decimal;
}): bigint {
  const net =
    decimalToIntegerBigInt(order.subtotal) -
    decimalToIntegerBigInt(order.discountAmount);
  return net > 0n ? net : 0n;
}

/**
 * Giá trị hàng nhận hoàn được chấp nhận của một dòng phiếu nhận hoàn.
 * Chỉ tính các dòng có acceptedQuantity > 0 và dùng trị tuyệt đối để an toàn với cả lưu âm/dương.
 */
export function computeAcceptedReturnItemRevenue(item: {
  readonly acceptedQuantity: number;
  readonly netAmountDelta: Prisma.Decimal;
}): bigint {
  if (item.acceptedQuantity <= 0) {
    return 0n;
  }
  const amount = decimalToIntegerBigInt(item.netAmountDelta);
  return amount < 0n ? -amount : amount;
}

function hasOrderPendingReconciliation(
  order: ReportOrderReconciliationSlice,
  requireConfirmedPayment: boolean,
): boolean {
  const effectivePaymentStatus =
    order.paymentSummary?.status ?? order.paymentStatus;

  if (effectivePaymentStatus === PaymentStatus.NEEDS_RECONCILIATION) {
    return true;
  }

  if (
    requireConfirmedPayment &&
    order.paymentMethod !== PaymentMethod.COD &&
    effectivePaymentStatus !== PaymentStatus.PAID
  ) {
    return true;
  }

  if (order.syncOutbox.some((job) => job.status !== OutboxStatus.DONE)) {
    return true;
  }

  if (
    order.refundObligations.some(
      (refund) => refund.status === RefundStatus.NEEDS_RECONCILIATION,
    )
  ) {
    return true;
  }

  if (
    order.payments.some((payment) =>
      payment.reconciliations.some((item) => item.status === CaseStatus.OPEN),
    )
  ) {
    return true;
  }

  return false;
}

export function resolveReportDataStatus(input: {
  readonly deliveredOrders: readonly ReportOrderReconciliationSlice[];
  readonly returnReceiptOrders: readonly ReportOrderReconciliationSlice[];
  readonly openReconciliationCasesInRange: number;
}): ReportDataStatus {
  if (input.openReconciliationCasesInRange > 0) {
    return ReportDataStatus.PENDING_RECONCILIATION;
  }

  if (
    input.deliveredOrders.some((order) =>
      hasOrderPendingReconciliation(order, true),
    )
  ) {
    return ReportDataStatus.PENDING_RECONCILIATION;
  }

  if (
    input.returnReceiptOrders.some((order) =>
      hasOrderPendingReconciliation(order, false),
    )
  ) {
    return ReportDataStatus.PENDING_RECONCILIATION;
  }

  return ReportDataStatus.CONFIRMED;
}

export function aggregateReportSummary(input: {
  readonly deliveredOrders: readonly DeliveredOrderRecord[];
  readonly returnReceipts: readonly ReturnReceiptRecord[];
  readonly openReconciliationCasesInRange: number;
}): {
  deliveredRevenue: number;
  returnedRevenue: number;
  netRevenue: number;
  deliveredOrderCount: number;
  deliveredQuantity: number;
  returnedQuantity: number;
  dataStatus: ReportDataStatus;
} {
  let deliveredRevenue = 0n;
  let deliveredQuantity = 0n;

  for (const order of input.deliveredOrders) {
    deliveredRevenue += computeDeliveredOrderMerchandiseRevenue(order);
    for (const item of order.items) {
      deliveredQuantity += BigInt(item.quantity);
    }
  }

  let returnedRevenue = 0n;
  let returnedQuantity = 0n;

  for (const receipt of input.returnReceipts) {
    for (const item of receipt.items) {
      if (item.acceptedQuantity <= 0) continue;
      returnedQuantity += BigInt(item.acceptedQuantity);
      returnedRevenue += computeAcceptedReturnItemRevenue(item);
    }
  }

  const netRevenue = deliveredRevenue - returnedRevenue;
  const dataStatus = resolveReportDataStatus({
    deliveredOrders: input.deliveredOrders,
    returnReceiptOrders: input.returnReceipts.map((r) => r.request.order),
    openReconciliationCasesInRange: input.openReconciliationCasesInRange,
  });

  return {
    deliveredRevenue: bigIntToSafeNumber(deliveredRevenue),
    returnedRevenue: bigIntToSafeNumber(returnedRevenue),
    netRevenue: bigIntToSafeNumber(netRevenue),
    deliveredOrderCount: input.deliveredOrders.length,
    deliveredQuantity: bigIntToSafeNumber(deliveredQuantity),
    returnedQuantity: bigIntToSafeNumber(returnedQuantity),
    dataStatus,
  };
}

export function aggregateRevenueBreakdown(input: {
  readonly from: string;
  readonly to: string;
  readonly groupBy: ReportGroupBy;
  readonly deliveredOrders: readonly DeliveredOrderRecord[];
  readonly returnReceipts: readonly ReturnReceiptRecord[];
  readonly openReconciliationCasesInRange: number;
}): {
  items: RevenueBreakdownItemDto[];
  dataStatus: ReportDataStatus;
} {
  const descriptors = buildPeriodBuckets(input.from, input.to, input.groupBy);
  const bucketMap = new Map<
    string,
    {
      period: string;
      periodStart: string;
      periodEnd: string;
      deliveredOrderCount: number;
      deliveredRevenue: bigint;
      returnedRevenue: bigint;
    }
  >();

  for (const descriptor of descriptors) {
    bucketMap.set(descriptor.period, {
      ...descriptor,
      deliveredOrderCount: 0,
      deliveredRevenue: 0n,
      returnedRevenue: 0n,
    });
  }

  for (const order of input.deliveredOrders) {
    const key = formatVietnamPeriod(order.deliveredAt, input.groupBy);
    const bucket = bucketMap.get(key);
    if (!bucket) continue;
    bucket.deliveredOrderCount += 1;
    bucket.deliveredRevenue += computeDeliveredOrderMerchandiseRevenue(order);
  }

  for (const receipt of input.returnReceipts) {
    const key = formatVietnamPeriod(receipt.receivedAt, input.groupBy);
    const bucket = bucketMap.get(key);
    if (!bucket) continue;
    for (const item of receipt.items) {
      if (item.acceptedQuantity <= 0) continue;
      bucket.returnedRevenue += computeAcceptedReturnItemRevenue(item);
    }
  }

  const items: RevenueBreakdownItemDto[] = descriptors.map((descriptor) => {
    const bucket = bucketMap.get(descriptor.period)!;
    const netRevenue = bucket.deliveredRevenue - bucket.returnedRevenue;
    return {
      period: bucket.period,
      periodStart: bucket.periodStart,
      periodEnd: bucket.periodEnd,
      deliveredOrderCount: bucket.deliveredOrderCount,
      deliveredRevenue: bigIntToSafeNumber(bucket.deliveredRevenue),
      returnedRevenue: bigIntToSafeNumber(bucket.returnedRevenue),
      netRevenue: bigIntToSafeNumber(netRevenue),
    };
  });

  const dataStatus = resolveReportDataStatus({
    deliveredOrders: input.deliveredOrders,
    returnReceiptOrders: input.returnReceipts.map((r) => r.request.order),
    openReconciliationCasesInRange: input.openReconciliationCasesInRange,
  });

  return { items, dataStatus };
}

export function aggregateTopProducts(input: {
  readonly deliveredItems: readonly DeliveredProductItemRecord[];
  readonly returnedItems: readonly ReturnedProductItemRecord[];
  readonly limit?: number;
}): TopProductItemDto[] {
  const limit = input.limit ?? REPORT_TOP_PRODUCTS_LIMIT;
  const stats = new Map<
    number,
    {
      productId: number;
      name: string;
      deliveredQuantity: bigint;
      returnedQuantity: bigint;
    }
  >();

  for (const item of input.deliveredItems) {
    const productId = item.variant.productId;
    const name = item.variant.product?.name ?? item.productName;
    const existing = stats.get(productId);
    if (existing) {
      existing.deliveredQuantity += BigInt(item.quantity);
    } else {
      stats.set(productId, {
        productId,
        name,
        deliveredQuantity: BigInt(item.quantity),
        returnedQuantity: 0n,
      });
    }
  }

  for (const item of input.returnedItems) {
    if (item.acceptedQuantity <= 0) continue;
    const orderItem = item.requestItem.orderItem;
    const productId = orderItem.variant.productId;
    const name = orderItem.variant.product?.name ?? orderItem.productName;
    const existing = stats.get(productId);
    if (existing) {
      existing.returnedQuantity += BigInt(item.acceptedQuantity);
    } else {
      stats.set(productId, {
        productId,
        name,
        deliveredQuantity: 0n,
        returnedQuantity: BigInt(item.acceptedQuantity),
      });
    }
  }

  const ranked = [...stats.values()]
    .map((entry) => ({
      ...entry,
      netQuantity: entry.deliveredQuantity - entry.returnedQuantity,
    }))
    .filter((entry) => entry.netQuantity > 0n)
    .sort((a, b) => {
      if (a.netQuantity !== b.netQuantity) {
        return a.netQuantity > b.netQuantity ? -1 : 1;
      }
      return a.productId - b.productId;
    })
    .slice(0, limit);

  return ranked.map((entry, index) => ({
    rank: index + 1,
    productId: String(entry.productId),
    name: entry.name,
    deliveredQuantity: bigIntToSafeNumber(entry.deliveredQuantity),
    returnedQuantity: bigIntToSafeNumber(entry.returnedQuantity),
    netQuantity: bigIntToSafeNumber(entry.netQuantity),
  }));
}
