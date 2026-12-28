import { BadRequestException } from "@nestjs/common";

import {
  buildLifecycleEventIdentity,
  type LifecycleEventIdentityInput,
} from "../../../../src/modules/orders/lifecycle/order-lifecycle-event.identity";

function input(
  overrides: Partial<LifecycleEventIdentityInput> = {},
): LifecycleEventIdentityInput {
  return {
    orderId: 1,
    source: "KIOTVIET",
    sourceEventId: "KV-EVENT-001",
    operation: "CANCEL",
    ...overrides,
  };
}

describe("M06 lifecycle event identity", () => {
  it("builds a valid lifecycle event identity", () => {
    const result = buildLifecycleEventIdentity(input());

    expect(result.subjectKey).toBe("1");
    expect(result.scope).toBe("orders.lifecycle");
    expect(result.key).toMatch(/^[a-f0-9]{64}$/);
  });

  it("produces deterministic identity for repeated events", () => {
    expect(buildLifecycleEventIdentity(input())).toEqual(
      buildLifecycleEventIdentity(input()),
    );
  });

  it("produces different keys for distinct source events", () => {
    const first = buildLifecycleEventIdentity(input());

    const second = buildLifecycleEventIdentity(
      input({
        sourceEventId: "KV-EVENT-002",
      }),
    );

    expect(first.key).not.toBe(second.key);
  });

  it("separates event sources", () => {
    const first = buildLifecycleEventIdentity(input());

    const second = buildLifecycleEventIdentity(
      input({
        source: "PAYMENT",
        operation: "PAYMENT_EXPIRED",
      }),
    );

    expect(first.key).not.toBe(second.key);
  });

  it("separates order subjects", () => {
    const first = buildLifecycleEventIdentity(input());

    const second = buildLifecycleEventIdentity(
      input({
        orderId: 2,
      }),
    );

    expect(first.subjectKey).not.toBe(second.subjectKey);
  });

  it("preserves source identity across operation changes", () => {
    const first = buildLifecycleEventIdentity(input());

    const second = buildLifecycleEventIdentity(
      input({
        operation: "DELIVERY_FAILED",
      }),
    );

    expect(first.key).toBe(second.key);
  });

  it.each([
    "CANCEL",
    "DELIVERY_FAILED",
    "DELIVERY_RETURNING",
    "DELIVERY_RETURN_RECEIVED",
  ] as const)("accepts KiotViet operation %s", (operation) => {
    expect(buildLifecycleEventIdentity(input({ operation })).key).toHaveLength(
      64,
    );
  });

  it("accepts payment expiry events", () => {
    expect(
      buildLifecycleEventIdentity(
        input({
          source: "PAYMENT",
          operation: "PAYMENT_EXPIRED",
        }),
      ).key,
    ).toHaveLength(64);
  });

  it.each([0, -1, 1.5, NaN, Infinity, 2147483648])(
    "rejects invalid order ID %p",
    (orderId) => {
      expect(() => buildLifecycleEventIdentity(input({ orderId }))).toThrow(
        BadRequestException,
      );
    },
  );

  it.each([
    "",
    " ",
    " KV-EVENT",
    "KV-EVENT ",
    "KV\nEVENT",
    "KV\tEVENT",
    "a".repeat(129),
  ])("rejects invalid source identity %p", (sourceEventId) => {
    expect(() => buildLifecycleEventIdentity(input({ sourceEventId }))).toThrow(
      BadRequestException,
    );
  });

  it("rejects unsupported source", () => {
    expect(() =>
      buildLifecycleEventIdentity(
        input({
          source: "UNKNOWN" as LifecycleEventIdentityInput["source"],
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it("rejects payment expiry from KiotViet", () => {
    expect(() =>
      buildLifecycleEventIdentity(
        input({
          operation: "PAYMENT_EXPIRED",
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it("rejects cancellation from payment source", () => {
    expect(() =>
      buildLifecycleEventIdentity(
        input({
          source: "PAYMENT",
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it("rejects unsupported operations", () => {
    expect(() =>
      buildLifecycleEventIdentity(
        input({
          operation: "DELIVERED" as LifecycleEventIdentityInput["operation"],
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it("accepts maximum supported order ID", () => {
    expect(
      buildLifecycleEventIdentity(
        input({
          orderId: 2147483647,
        }),
      ).subjectKey,
    ).toBe("2147483647");
  });

  it("accepts a 128-character source event ID", () => {
    expect(
      buildLifecycleEventIdentity(
        input({
          sourceEventId: "a".repeat(128),
        }),
      ).key,
    ).toHaveLength(64);
  });

  it("does not mutate the input", () => {
    const original = Object.freeze(input());

    buildLifecycleEventIdentity(original);

    expect(original).toEqual(input());
  });
});
