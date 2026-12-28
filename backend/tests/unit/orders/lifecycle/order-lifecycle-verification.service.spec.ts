import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from "@nestjs/common";

import {
  OrderLifecycleEvidenceProvider,
  OrderLifecycleVerificationService,
  type TrustedLifecycleEvidence,
} from "../../../../src/modules/orders/lifecycle/order-lifecycle-verification.service";

describe("M06 trusted lifecycle verification boundary", () => {
  const query = {
    orderId: 10,
    expectedVersion: 3,
    sourceEventId: "event-001",
  };

  const cancelled = {
    source: "KIOTVIET",
    expectedVersion: 3,
    request: {
      orderId: 10,
      sourceEventId: "event-001",
      operation: "CANCEL",
      reason: "Verified operational cancellation",
      disposition: "VERIFIED_KIOTVIET",
    },
  } as const;

  const expired = {
    source: "PAYMENT",
    expectedVersion: 3,
    evaluatedAt: new Date("2026-12-01T12:00:00Z"),
    request: {
      orderId: 10,
      sourceEventId: "event-001",
      operation: "PAYMENT_EXPIRED",
      paymentOutcome: "NOT_COLLECTED",
      disposition: "VERIFIED_LOCAL_ONLY",
    },
  } as const;

  const returned = {
    source: "KIOTVIET",
    expectedVersion: 3,
    deliveryTerminated: true,
    receiptVerified: true,
    request: {
      orderId: 10,
      sourceEventId: "event-001",
      operation: "DELIVERY_RETURN_RECEIVED",
      receiptId: 20,
      sourceDocumentId: "RETURN-20",
    },
  } as const;

  function fixture(evidence: unknown = cancelled) {
    const provider = {
      verify: jest.fn().mockResolvedValue(evidence),
    };

    const service = new OrderLifecycleVerificationService(
      provider as unknown as OrderLifecycleEvidenceProvider,
    );

    return { provider, service };
  }

  it("fails closed using the default evidence provider", async () => {
    const service = new OrderLifecycleVerificationService(
      new OrderLifecycleEvidenceProvider(),
    );

    await expect(service.prepare(query)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("rejects invalid order identity before provider lookup", async () => {
    const { service, provider } = fixture();

    await expect(
      service.prepare({ ...query, orderId: 0 }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(provider.verify).not.toHaveBeenCalled();
  });

  it("rejects an invalid expected version", async () => {
    const { service, provider } = fixture();

    await expect(
      service.prepare({ ...query, expectedVersion: 0 }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(provider.verify).not.toHaveBeenCalled();
  });

  it("rejects malformed event identity", async () => {
    const { service, provider } = fixture();

    await expect(
      service.prepare({ ...query, sourceEventId: "bad event" }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(provider.verify).not.toHaveBeenCalled();
  });

  it("prepares cancellation from the trusted provider only", async () => {
    const { service, provider } = fixture();

    await expect(service.prepare(query)).resolves.toEqual({
      request: cancelled.request,
      expectedVersion: 3,
      sourceVerified: true,
    });

    expect(provider.verify).toHaveBeenCalledWith(query);
  });

  it("does not forward extra caller verification flags", async () => {
    const { service, provider } = fixture();

    const incoming = {
      ...query,
      sourceVerified: true,
      paymentVerified: true,
    };

    await service.prepare(incoming);

    expect(provider.verify).toHaveBeenCalledWith(query);
  });

  it("rejects missing provider evidence", async () => {
    const { service } = fixture(null);

    await expect(service.prepare(query)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects evidence belonging to another order", async () => {
    const { service } = fixture({
      ...cancelled,
      request: { ...cancelled.request, orderId: 11 },
    });

    await expect(service.prepare(query)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects a mismatched source event identity", async () => {
    const { service } = fixture({
      ...cancelled,
      request: {
        ...cancelled.request,
        sourceEventId: "event-002",
      },
    });

    await expect(service.prepare(query)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects evidence for a different order version", async () => {
    const { service } = fixture({
      ...cancelled,
      expectedVersion: 4,
    });

    await expect(service.prepare(query)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects local-only disposition for KiotViet cancellation", async () => {
    const { service } = fixture({
      ...cancelled,
      request: {
        ...cancelled.request,
        disposition: "VERIFIED_LOCAL_ONLY",
      },
    });

    await expect(service.prepare(query)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects cancellation without a reason", async () => {
    const { service } = fixture({
      ...cancelled,
      request: { ...cancelled.request, reason: "" },
    });

    await expect(service.prepare(query)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("prepares trusted payment expiry without executing cancellation", async () => {
    const { service } = fixture(expired);

    const result = await service.prepare(query);

    expect(result).toEqual({
      request: expired.request,
      expectedVersion: 3,
      sourceVerified: true,
      paymentVerified: true,
      evaluatedAt: expired.evaluatedAt,
    });

    expect(result.evaluatedAt).not.toBe(expired.evaluatedAt);
  });

  it("rejects future payment verification timestamps", async () => {
    const { service } = fixture({
      ...expired,
      evaluatedAt: new Date(Date.now() + 60000),
    });

    await expect(service.prepare(query)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects payment expiry issued by KiotViet", async () => {
    const { service } = fixture({
      ...expired,
      source: "KIOTVIET",
    });

    await expect(service.prepare(query)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it.each(["DELIVERY_FAILED", "DELIVERY_RETURNING"] as const)(
    "prepares verified %s evidence",
    async (operation) => {
      const occurredAt = new Date("2026-12-01T12:00:00Z");

      const evidence: TrustedLifecycleEvidence = {
        source: "KIOTVIET",
        expectedVersion: 3,
        request: {
          orderId: 10,
          sourceEventId: "event-001",
          operation,
          occurredAt,
        },
      };

      const { service } = fixture(evidence);

      const result = await service.prepare(query);

      expect(result.request).toEqual(evidence.request);
      expect(result.sourceVerified).toBe(true);
    },
  );

  it("prepares return only with both required evidence flags", async () => {
    const { service } = fixture(returned);

    await expect(service.prepare(query)).resolves.toEqual({
      request: returned.request,
      expectedVersion: 3,
      sourceVerified: true,
      deliveryTerminated: true,
      receiptVerified: true,
    });
  });

  it.each(["deliveryTerminated", "receiptVerified"] as const)(
    "rejects missing return evidence: %s",
    async (flag) => {
      const { service } = fixture({
        ...returned,
        [flag]: false,
      });

      await expect(service.prepare(query)).rejects.toBeInstanceOf(
        ConflictException,
      );
    },
  );

  it("propagates trusted provider failures", async () => {
    const { service, provider } = fixture();
    const error = new Error("Evidence unavailable");

    provider.verify.mockRejectedValue(error);

    await expect(service.prepare(query)).rejects.toBe(error);
  });
});
