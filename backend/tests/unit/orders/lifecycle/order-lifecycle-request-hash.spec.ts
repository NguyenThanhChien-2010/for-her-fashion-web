import { BadRequestException } from "@nestjs/common";

import {
  buildLifecycleRequestHash,
  type LifecycleHashRequest,
} from "../../../../src/modules/orders/lifecycle/order-lifecycle-request-hash";

const cancelled = {
  orderId: 1,
  sourceEventId: "KV-EVENT-001",
  operation: "CANCEL",
  reason: "Verified cancellation",
  disposition: "VERIFIED_KIOTVIET",
} as const;

const expired = {
  orderId: 1,
  sourceEventId: "PAYMENT-001",
  operation: "PAYMENT_EXPIRED",
  paymentOutcome: "NOT_COLLECTED",
  disposition: "VERIFIED_LOCAL_ONLY",
} as const;

const failed = {
  orderId: 1,
  sourceEventId: "KV-EVENT-002",
  operation: "DELIVERY_FAILED",
  occurredAt: new Date("2026-12-01T09:00:00Z"),
} as const;

const returned = {
  orderId: 1,
  sourceEventId: "KV-EVENT-003",
  operation: "DELIVERY_RETURN_RECEIVED",
  receiptId: 7,
  sourceDocumentId: "KV-RETURN-7",
} as const;

describe("M06 lifecycle request hash", () => {
  it.each<LifecycleHashRequest>([
    cancelled,
    expired,
    failed,
    {
      ...failed,
      operation: "DELIVERY_RETURNING",
    },
    returned,
  ])("produces a valid deterministic hash for %j", (request) => {
    const first = buildLifecycleRequestHash(request);
    const second = buildLifecycleRequestHash(request);

    expect(first).toMatch(/^[a-f0-9]{64}$/);

    expect(first).toBe(second);
  });

  it("normalizes cancellation reason whitespace", () => {
    expect(
      buildLifecycleRequestHash({
        ...cancelled,
        reason: "  Verified cancellation  ",
      }),
    ).toBe(buildLifecycleRequestHash(cancelled));
  });

  it("detects a changed cancellation reason", () => {
    expect(
      buildLifecycleRequestHash({
        ...cancelled,
        reason: "Different reason",
      }),
    ).not.toBe(buildLifecycleRequestHash(cancelled));
  });

  it("detects a changed inventory disposition", () => {
    expect(
      buildLifecycleRequestHash({
        ...cancelled,
        disposition: "UNKNOWN",
      }),
    ).not.toBe(buildLifecycleRequestHash(cancelled));
  });

  it("detects a changed order ID", () => {
    expect(
      buildLifecycleRequestHash({
        ...cancelled,
        orderId: 2,
      }),
    ).not.toBe(buildLifecycleRequestHash(cancelled));
  });

  it("detects a changed source event ID", () => {
    expect(
      buildLifecycleRequestHash({
        ...cancelled,
        sourceEventId: "KV-EVENT-999",
      }),
    ).not.toBe(buildLifecycleRequestHash(cancelled));
  });

  it("detects an operation change for the same event", () => {
    expect(
      buildLifecycleRequestHash({
        ...failed,
        operation: "DELIVERY_RETURNING",
      }),
    ).not.toBe(buildLifecycleRequestHash(failed));
  });

  it("normalizes equivalent delivery timestamps", () => {
    expect(
      buildLifecycleRequestHash({
        ...failed,
        occurredAt: new Date("2026-12-01T16:00:00+07:00"),
      }),
    ).toBe(buildLifecycleRequestHash(failed));
  });

  it("detects a changed delivery timestamp", () => {
    expect(
      buildLifecycleRequestHash({
        ...failed,
        occurredAt: new Date("2026-12-01T09:01:00Z"),
      }),
    ).not.toBe(buildLifecycleRequestHash(failed));
  });

  it("detects a changed receipt ID", () => {
    expect(
      buildLifecycleRequestHash({
        ...returned,
        receiptId: 8,
      }),
    ).not.toBe(buildLifecycleRequestHash(returned));
  });

  it("detects a changed receipt source document", () => {
    expect(
      buildLifecycleRequestHash({
        ...returned,
        sourceDocumentId: "KV-RETURN-8",
      }),
    ).not.toBe(buildLifecycleRequestHash(returned));
  });

  it("is independent of object property ordering", () => {
    const reordered = {
      disposition: cancelled.disposition,
      reason: cancelled.reason,
      operation: cancelled.operation,
      sourceEventId: cancelled.sourceEventId,
      orderId: cancelled.orderId,
    };

    expect(buildLifecycleRequestHash(reordered)).toBe(
      buildLifecycleRequestHash(cancelled),
    );
  });

  it.each(["", " ", "a".repeat(256)])(
    "rejects invalid cancellation reason %p",
    (reason) => {
      expect(() =>
        buildLifecycleRequestHash({
          ...cancelled,
          reason,
        }),
      ).toThrow(BadRequestException);
    },
  );

  it.each([0, -1, 1.5, 2147483648])(
    "rejects invalid receipt ID %p",
    (receiptId) => {
      expect(() =>
        buildLifecycleRequestHash({
          ...returned,
          receiptId,
        }),
      ).toThrow(BadRequestException);
    },
  );

  it.each(["", " ", " KV-RETURN", "KV-RETURN ", "a".repeat(101)])(
    "rejects invalid document ID %p",
    (sourceDocumentId) => {
      expect(() =>
        buildLifecycleRequestHash({
          ...returned,
          sourceDocumentId,
        }),
      ).toThrow(BadRequestException);
    },
  );

  it("rejects an invalid delivery timestamp", () => {
    expect(() =>
      buildLifecycleRequestHash({
        ...failed,
        occurredAt: new Date(NaN),
      }),
    ).toThrow(BadRequestException);
  });

  it("rejects an unsupported payment outcome", () => {
    const request = {
      ...expired,
      paymentOutcome: "COLLECTED",
    } as unknown as LifecycleHashRequest;

    expect(() => buildLifecycleRequestHash(request)).toThrow(
      BadRequestException,
    );
  });

  it("rejects an unsupported inventory disposition", () => {
    const request = {
      ...cancelled,
      disposition: "UNVERIFIED",
    } as unknown as LifecycleHashRequest;

    expect(() => buildLifecycleRequestHash(request)).toThrow(
      BadRequestException,
    );
  });

  it("delegates source event identity validation", () => {
    expect(() =>
      buildLifecycleRequestHash({
        ...cancelled,
        sourceEventId: "",
      }),
    ).toThrow(BadRequestException);
  });

  it("does not mutate the original request", () => {
    const request = Object.freeze({
      ...cancelled,
    });

    buildLifecycleRequestHash(request);

    expect(request).toEqual(cancelled);
  });
});
