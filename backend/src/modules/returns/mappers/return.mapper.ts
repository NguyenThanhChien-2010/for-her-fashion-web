import { Prisma, ReturnStatus, TransactionStatus } from "@prisma/client";
import { displayOrderCode } from "../../kiotviet/web-codes";

export const returnInclude = {
  user: { select: { fullName: true, phone: true } },
  order: {
    include: {
      kiotvietLink: { select: { kiotvietCode: true } },
      payments: { orderBy: { createdAt: "desc" as const } },
    },
  },
  items: {
    include: { orderItem: true },
    orderBy: { id: "asc" as const },
  },
  images: {
    include: { file: { select: { storageKey: true, mimeType: true } } },
    orderBy: { id: "asc" as const },
  },
  refunds: { orderBy: { updatedAt: "desc" as const } },
} satisfies Prisma.ReturnRequestInclude;

export type ReturnRecord = Prisma.ReturnRequestGetPayload<{
  include: typeof returnInclude;
}>;

export function isClosed(status: ReturnStatus): boolean {
  return (
    [
      ReturnStatus.REJECTED,
      ReturnStatus.COMPLETED,
      ReturnStatus.CANCELLED,
    ] as ReturnStatus[]
  ).includes(status);
}

export function toAdminReturnListItem(request: ReturnRecord) {
  return {
    id: String(request.id),
    code: request.code,
    orderId: String(request.orderId),
    orderCode: displayOrderCode(request.order.kiotvietLink?.kiotvietCode),
    customerId: String(request.userId),
    customerName: request.user.fullName,
    createdAt: request.createdAt.toISOString(),
    orderStatus: request.order.status,
    customerPhone: request.user.phone,
    type: request.requestType,
    status: request.status,
    isClosed: isClosed(request.status),
    version: request.version,
  };
}

export function toReturnResponse(request: ReturnRecord) {
  const payment =
    request.order.payments.find(
      (item) => item.status === TransactionStatus.SUCCEEDED,
    ) ??
    request.order.payments[0] ??
    null;
  const refund = request.refunds[0] ?? null;
  return {
    ...toAdminReturnListItem(request),
    items: request.items.map((item) => {
      const ordered = item.orderItem;
      const unitNet = new Prisma.Decimal(ordered.netAmount).div(
        ordered.quantity,
      );
      const refundable = unitNet
        .mul(item.acceptedQuantity)
        .minus(item.refundedNetAmount);
      return {
        orderItemId: String(item.orderItemId),
        variantId: String(ordered.variantId),
        sku: ordered.sku,
        productName: ordered.productName,
        colorName: ordered.colorName,
        sizeCode: ordered.sizeCode,
        orderedQuantity: ordered.quantity,
        requestedQuantity: item.quantity,
        approvedQuantity: item.approvedQuantity,
        receivedQuantity: item.receivedQuantity,
        acceptedQuantity: item.acceptedQuantity,
        resalableQuantity: item.resalableQuantity,
        reservedQuantity: item.reservedQuantity,
        refundableNetAmount: Math.max(0, Number(refundable)),
        inspectionNote: item.inspectionNote,
      };
    }),
    reason: request.reason,
    evidenceImages: request.images.map((image) => ({
      fileId: String(image.fileId),
      url: `/uploads/${image.file.storageKey}`,
      mimeType: image.file.mimeType,
    })),
    paymentId: payment ? String(payment.id) : null,
    paymentMethod: payment?.method ?? request.order.paymentMethod,
    paymentStatus: request.order.paymentStatus,
    refund: refund
      ? {
          id: String(refund.id),
          amount: Number(refund.amount),
          status: refund.status,
          updatedAt: refund.updatedAt.toISOString(),
        }
      : null,
    refundIds: request.refunds.map((item) => String(item.id)),
  };
}
