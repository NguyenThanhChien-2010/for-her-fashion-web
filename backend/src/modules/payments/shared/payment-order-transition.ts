import { ConflictException } from "@nestjs/common";
import {
  OutboxStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  StatusSource,
  SyncType,
} from "@prisma/client";

import { orderPushKey } from "../../orders/outbox/order-outbox-integration.service";

type PaymentOrderState = Readonly<{
  id: number;
  version: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: string;
}>;

export async function markAwaitingPaymentOrderAsPaid(
  tx: Prisma.TransactionClient,
  order: PaymentOrderState,
  paymentMethod: PaymentMethod,
  historyNote: string,
): Promise<boolean> {
  if (
    order.paymentMethod !== paymentMethod ||
    order.paymentStatus !== PaymentStatus.UNPAID ||
    order.status !== "AWAITING_PAYMENT"
  ) {
    return false;
  }

  const changed = await tx.order.updateMany({
    where: {
      id: order.id,
      version: order.version,
      paymentMethod,
      paymentStatus: PaymentStatus.UNPAID,
      status: "AWAITING_PAYMENT",
    },
    data: {
      status: "AWAITING_CONFIRMATION",
      paymentStatus: PaymentStatus.PAID,
      paymentExpiresAt: null,
      version: { increment: 1 },
    },
  });
  if (changed.count !== 1) {
    throw new ConflictException("Đơn hàng đã được cập nhật.");
  }

  await tx.orderStatusHistory.create({
    data: {
      orderId: order.id,
      fromStatus: "AWAITING_PAYMENT",
      toStatus: "AWAITING_CONFIRMATION",
      source: StatusSource.SYSTEM,
      note: historyNote,
    },
  });
  await enqueueOrderPush(tx, order.id);
  return true;
}

export function enqueueOrderPush(
  tx: Prisma.TransactionClient,
  orderId: number,
): Prisma.PrismaPromise<unknown> {
  return tx.syncOutbox.upsert({
    where: { idempotencyKey: orderPushKey(orderId) },
    create: {
      orderId,
      type: SyncType.PUSH_ORDER,
      payload: { orderId: String(orderId) },
      idempotencyKey: orderPushKey(orderId),
      status: OutboxStatus.PENDING,
    },
    update: {},
  });
}
