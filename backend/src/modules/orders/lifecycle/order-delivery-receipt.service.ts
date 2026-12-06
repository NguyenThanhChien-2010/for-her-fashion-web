
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { Prisma } from '@prisma/client';

import {
  validateReturnReceiptQuantities,
} from '../../inventory/returns/return-inventory.contract';

export interface DeliveryReceiptVerification {
  readonly orderId: number;
  readonly receiptId: number;
  readonly sourceDocumentId: string;
  readonly receivedAt: Date;
  readonly receivedQuantity: number;
  readonly resalableQuantity: number;
}

function isPositiveInt32(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 2_147_483_647
  );
}

type ReceiptItem = Prisma.DeliveryReturnItemGetPayload<{ include: { orderItem: true } }>;
type OrderReceiptItem = Prisma.DeliveryReturnItemGetPayload<{
  include: {
    receipt: { select: { orderId: true } };
    orderItem: { select: { orderId: true; quantity: true } };
  };
}>;

function readReceiptQuantities(
  items: readonly ReceiptItem[],
  orderId: number,
  receiptId: number,
): Pick<DeliveryReceiptVerification, 'receivedQuantity' | 'resalableQuantity'> {
  const seen = new Set<number>();

  let receivedQuantity = 0;
  let resalableQuantity = 0;

  for (const item of items) {
    const orderItem = item.orderItem;

    if (
      item.receiptId !== receiptId ||
      !isPositiveInt32(item.id) ||
      !isPositiveInt32(orderItem.id) ||
      item.orderItemId !== orderItem.id ||
      orderItem.orderId !== orderId ||
      !isPositiveInt32(orderItem.variantId) ||
      !isPositiveInt32(orderItem.quantity) ||
      seen.has(orderItem.id)
    ) {
      throw new ConflictException(
        'Invalid return receipt item identity.',
      );
    }

    seen.add(orderItem.id);

    validateReturnReceiptQuantities({
      kind: 'DELIVERY_RETURN',
      receivedQuantity: item.receivedQuantity,
      resalableQuantity: item.resalableQuantity,
    });

    if (
      item.receivedQuantity > orderItem.quantity
    ) {
      throw new ConflictException(
        'Received quantity exceeds ordered quantity.',
      );
    }

    receivedQuantity += item.receivedQuantity;
    resalableQuantity += item.resalableQuantity;

    if (
      receivedQuantity > 2_147_483_647 ||
      resalableQuantity > 2_147_483_647
    ) {
      throw new ConflictException(
        'Return receipt quantity exceeds supported limit.',
      );
    }
  }

  if (receivedQuantity === 0) {
    throw new ConflictException(
      'Return receipt has no received goods.',
    );
  }

  return { receivedQuantity, resalableQuantity };
}

function assertCumulativeReceiptQuantities(
  allItems: readonly OrderReceiptItem[],
  receiptItems: readonly ReceiptItem[],
  orderId: number,
  receiptId: number,
): void {
  const totals = new Map<number, number>();
  const currentItems = new Set<number>();

  for (const item of allItems) {
    if (
      item.receipt.orderId !== orderId ||
      item.orderItem.orderId !== orderId ||
      !isPositiveInt32(item.orderItemId) ||
      !isPositiveInt32(item.orderItem.quantity)
    ) {
      throw new ConflictException('Cross-order return receipt item.');
    }

    validateReturnReceiptQuantities({
      kind: 'DELIVERY_RETURN',
      receivedQuantity: item.receivedQuantity,
      resalableQuantity: item.resalableQuantity,
    });

    const total = (totals.get(item.orderItemId) ?? 0) + item.receivedQuantity;

    if (total > item.orderItem.quantity) {
      throw new ConflictException('Cumulative received quantity exceeds ordered quantity.');
    }

    totals.set(item.orderItemId, total);

    if (item.receiptId === receiptId) {
      const original = receiptItems.find(row => row.id === item.id);
      if (
        !original ||
        original.orderItemId !== item.orderItemId ||
        original.receivedQuantity !== item.receivedQuantity ||
        original.resalableQuantity !== item.resalableQuantity ||
        original.orderItem.quantity !== item.orderItem.quantity ||
        currentItems.has(item.id)
      ) {
        throw new ConflictException('Return receipt changed during validation.');
      }
      currentItems.add(item.id);
    }
  }

  if (currentItems.size !== receiptItems.length) {
    throw new ConflictException('Return receipt changed during validation.');
  }
}

@Injectable()
export class OrderDeliveryReceiptService {
  async validate(
    tx: Prisma.TransactionClient,
    orderId: number,
    receiptId: number,
    sourceDocumentId: string,
  ): Promise<DeliveryReceiptVerification> {
    if (
      !isPositiveInt32(orderId) ||
      !isPositiveInt32(receiptId)
    ) {
      throw new BadRequestException(
        'Invalid order or receipt ID.',
      );
    }

    if (
      typeof sourceDocumentId !== 'string' ||
      sourceDocumentId.length === 0 ||
      sourceDocumentId.length > 100 ||
      sourceDocumentId.trim() !== sourceDocumentId
    ) {
      throw new BadRequestException(
        'Invalid source document ID.',
      );
    }

    const receipt = await tx.deliveryReturnReceipt.findUnique({
      where: { id: receiptId },
      include: {
        items: {
          include: {
            orderItem: true,
          },
        },
      },
    });

    if (receipt?.id !== receiptId) {
      throw new NotFoundException(
        'Delivery return receipt not found.',
      );
    }

    if (
      receipt.orderId !== orderId ||
      receipt.kiotDocumentId !== sourceDocumentId
    ) {
      throw new ConflictException(
        'Return receipt identity does not match.',
      );
    }

    if (
      !(receipt.receivedAt instanceof Date) ||
      !Number.isFinite(receipt.receivedAt.getTime()) ||
      receipt.receivedAt.getTime() > Date.now()
    ) {
      throw new ConflictException(
        'Invalid return receipt time.',
      );
    }

    if (
      typeof receipt.sourceKey !== 'string' ||
      receipt.sourceKey.trim().length === 0 ||
      receipt.items.length === 0
    ) {
      throw new ConflictException(
        'Return receipt is incomplete.',
      );
    }

    const { receivedQuantity, resalableQuantity } = readReceiptQuantities(
      receipt.items,
      orderId,
      receiptId,
    );

    const allItems = await tx.deliveryReturnItem.findMany({
      where: {
        OR: [
          { receipt: { orderId } },
          { orderItem: { orderId } },
        ],
      },
      include: {
        receipt: { select: { orderId: true } },
        orderItem: { select: { orderId: true, quantity: true } },
      },
    });

    assertCumulativeReceiptQuantities(allItems, receipt.items, orderId, receiptId);

    return {
      orderId,
      receiptId,
      sourceDocumentId,
      receivedAt: new Date(receipt.receivedAt),
      receivedQuantity,
      resalableQuantity,
    };
  }
}
