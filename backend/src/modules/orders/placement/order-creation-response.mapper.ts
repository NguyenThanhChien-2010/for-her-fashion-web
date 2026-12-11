import { InternalServerErrorException } from "@nestjs/common";
import {
  DeliveryStatus,
  PaymentMethod,
  PaymentStatus,
  SyncState,
} from "@prisma/client";

import type { PersistedOrder } from "../persistence/order-persistence.service";
import { mapOrderReadResponse } from "../tracking/mapper/order-read.mapper";

export type OrderCreationImage = Readonly<{
  fileId: string;
  url: string;
}>;

export interface OrderCreationResponseMetadata {
  readonly customerName: string;
  readonly imagesByVariantId: ReadonlyMap<number, OrderCreationImage>;
}

function invalidResponse(field: string): never {
  throw new InternalServerErrorException(
    `Inconsistent order creation response: ${field}.`,
  );
}

function validateInitialState(order: Readonly<PersistedOrder>): void {
  if (
    order.version !== 1 ||
    order.paymentStatus !== PaymentStatus.UNPAID ||
    order.deliveryStatus !== DeliveryStatus.NOT_SHIPPED
  ) {
    return invalidResponse("initialState");
  }

  switch (order.paymentMethod) {
    case PaymentMethod.COD:
      if (
        order.status !== "AWAITING_CONFIRMATION" ||
        order.paymentExpiresAt !== null
      ) {
        return invalidResponse("COD");
      }
      return;

    case PaymentMethod.MOMO:
    case PaymentMethod.VNPAY:
      if (
        order.status !== "AWAITING_PAYMENT" ||
        !(order.paymentExpiresAt instanceof Date) ||
        !Number.isFinite(order.paymentExpiresAt.getTime()) ||
        order.paymentExpiresAt.getTime() <= order.createdAt.getTime()
      ) {
        return invalidResponse(order.paymentMethod);
      }
      return;

    default:
      return invalidResponse("paymentMethod");
  }
}

function validateUniqueVariants(order: Readonly<PersistedOrder>): void {
  const variantIds = new Set<number>();
  for (const item of order.items) {
    if (variantIds.has(item.variantId)) {
      return invalidResponse("items.identity");
    }
    variantIds.add(item.variantId);
  }
}

/**
 * Map a newly created order into the M06 OpenAPI Order schema.
 * Initial-state rules stay creation-specific; the common response mapping and
 * consistency checks are delegated to the historical order mapper.
 */
export function mapOrderCreationResponse(
  order: Readonly<PersistedOrder>,
  metadata: Readonly<OrderCreationResponseMetadata>,
) {
  validateInitialState(order);
  validateUniqueVariants(order);
  return mapOrderReadResponse(order, {
    ...metadata,
    kiotOrderCode: null,
    syncStatus: SyncState.PENDING,
  });
}

export type OrderCreationResponse = ReturnType<typeof mapOrderCreationResponse>;
