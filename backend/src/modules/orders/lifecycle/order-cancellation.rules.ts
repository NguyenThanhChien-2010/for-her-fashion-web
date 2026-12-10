import { BadRequestException, ConflictException } from "@nestjs/common";

export interface CancellationOrderState {
  readonly status: string;
  readonly deliveryStatus: string;
  readonly paymentMethod: string;
  readonly paymentStatus: string;
  readonly paymentExpiresAt: Date | null;
  readonly deliveredAt: Date | null;
}

export type CancellationEvidence =
  | {
      readonly source: "KIOTVIET";
      readonly verified: boolean;
      readonly reason: string;
    }
  | {
      readonly source: "PAYMENT_EXPIRED";
      readonly verified: boolean;
      readonly paymentOutcome: "NOT_COLLECTED" | "UNKNOWN" | "COLLECTED";
      readonly now: Date;
    };

export interface CancellationDecision {
  readonly status: "CANCELLED";
  readonly reason: string;
  readonly historySource: "KIOTVIET" | "SYSTEM";
}

export function evaluateOrderCancellation(
  order: Readonly<CancellationOrderState>,
  evidence: CancellationEvidence,
): CancellationDecision {
  if (evidence.verified !== true) {
    throw new ConflictException("Cancellation evidence is not verified.");
  }

  if (order.deliveryStatus !== "NOT_SHIPPED" || order.deliveredAt !== null) {
    throw new ConflictException("Order has entered delivery.");
  }

  if (evidence.source === "KIOTVIET") {
    if (
      order.status !== "AWAITING_CONFIRMATION" &&
      order.status !== "CONFIRMED"
    ) {
      throw new ConflictException(
        "Order status does not permit operational cancellation.",
      );
    }

    if (
      typeof evidence.reason !== "string" ||
      evidence.reason.trim().length === 0
    ) {
      throw new BadRequestException("Cancellation reason is required.");
    }

    return {
      status: "CANCELLED",
      reason: evidence.reason.trim(),
      historySource: "KIOTVIET",
    };
  }

  if (evidence.source !== "PAYMENT_EXPIRED") {
    throw new BadRequestException("Unsupported cancellation source.");
  }

  if (
    order.status !== "AWAITING_PAYMENT" ||
    (order.paymentMethod !== "MOMO" && order.paymentMethod !== "VNPAY") ||
    order.paymentStatus !== "UNPAID"
  ) {
    throw new ConflictException(
      "Order is not eligible for payment expiry cancellation.",
    );
  }

  if (evidence.paymentOutcome !== "NOT_COLLECTED") {
    throw new ConflictException("Payment outcome must be reconciled.");
  }

  if (
    !(evidence.now instanceof Date) ||
    !Number.isFinite(evidence.now.getTime())
  ) {
    throw new BadRequestException("Invalid evaluation time.");
  }

  if (
    !(order.paymentExpiresAt instanceof Date) ||
    !Number.isFinite(order.paymentExpiresAt.getTime()) ||
    evidence.now.getTime() < order.paymentExpiresAt.getTime()
  ) {
    throw new ConflictException("Payment deadline has not been reached.");
  }

  return {
    status: "CANCELLED",
    reason: "Payment expired",
    historySource: "SYSTEM",
  };
}
