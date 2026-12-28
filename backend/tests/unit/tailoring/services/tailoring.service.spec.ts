import { ConflictException, UnprocessableEntityException } from "@nestjs/common";
import { Prisma, TailoringStatus } from "@prisma/client";

import type { AuthenticatedUser } from "../../../../src/common/decorators/current-user.decorator";
import type { IdempotencyService } from "../../../../src/common/services/idempotency.service";
import type { KiotVietClient } from "../../../../src/modules/kiotviet/client/kiotviet-client.service";
import type { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import { toTailoringDetailsJson } from "../../../../src/modules/tailoring/shared/mappers/tailoring.mapper";
import { TailoringService } from "../../../../src/modules/tailoring/services/tailoring.service";

const actor = {
  id: 12,
  fullName: "Nguyễn An",
} as unknown as AuthenticatedUser;

const baseDetails = toTailoringDetailsJson({
  fitType: "FITTED",
  size: null,
  fabricSource: "SHOP",
  measurements: {
    bustCm: 84,
    waistCm: 66,
    hipCm: 90,
    underBustCm: 27,
    chestWidthCm: 34,
    armholeCm: 38,
    bicepCm: 26,
    sleeveLengthCm: 55,
    waistLengthCm: 40,
    garmentLengthCm: 130,
    pantsLengthCm: 95,
    heightCm: 160,
    weightKg: 50,
  },
  referenceImageFileIds: [],
  consultationContent: null,
  quoteResult: null,
});

const request = (overrides: Record<string, unknown> = {}) => ({
  id: 5,
  code: "TM20261210ABC",
  userId: 12,
  fullName: "Nguyễn An",
  phone: "0901234567",
  email: "an@example.com",
  garmentType: "Áo dài",
  quantity: 1,
  description: "",
  details: baseDetails as Prisma.JsonObject,
  status: TailoringStatus.NEW,
  createdAt: new Date("2026-12-10T01:00:00.000Z"),
  kiotOrderCode: null,
  kiotLinkVerifiedAt: null,
  version: 1,
  ...overrides,
});

function setup() {
  const tx = {
    $queryRaw: jest.fn(),
    tailoringPayment: { findFirst: jest.fn() },
    file: { findMany: jest.fn().mockImplementation(({ where }) =>
      where.id.in.map((id: number) => ({ id, url: "/image/" + id, mimeType: "image/png" }))) },
    tailoringRequest: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    tailoringHistory: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    adminNotification: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(
      async (callback: (database: typeof tx) => Promise<unknown>) =>
        callback(tx),
    ),
  };
  const idempotency = {
    execute: jest.fn(
      async (
        _subject: string,
        _key: string,
        _scope: string,
        callback: (database: typeof tx) => Promise<{ data: unknown }>,
      ) => (await callback(tx)).data,
    ),
  };
  const kiotViet = { get: jest.fn() };
  const service = new TailoringService(
    prisma as unknown as PrismaService,
    idempotency as unknown as IdempotencyService,
    kiotViet as unknown as KiotVietClient,
  );
  return { service, tx, prisma, idempotency, kiotViet };
}

describe("TailoringService", () => {
  function photos(samples = 1, fabrics = 1) {
    return {
      referenceImageFileIds: Array.from({ length: samples + fabrics }, (_, i) => String(i + 1)),
      referenceImageKinds: Array.from({ length: samples + fabrics }, (_, i): "SAMPLE" | "FABRIC" =>
        i < samples ? "SAMPLE" : "FABRIC"),
    };
  }
  const pants = {
    address: "12 Đường A, TP.HCM",
    fullName: "Nguyễn An", phone: "0901234567", email: "an@example.com",
    garmentType: "Quần", quantity: 1, fitType: "PANTS", fabricSource: "SHOP",
    measurements: { waistCm: 70, legOpeningWidthCm: 22.5, pantsLengthCm: 98 },
  } as const;

  it("keeps the address separate from the tailoring note", async () => {
    const { service, tx } = setup();
    tx.tailoringRequest.create.mockImplementation(({ data }) => request(data));
    const extra = { address: "12 Đường A, TP.HCM", note: "Vải xanh" };
    const result = await service.create({ ...pants, ...photos(), ...extra }, "tailoring-address-0001", actor);
    expect(result).toMatchObject(extra);
    tx.tailoringRequest.findUnique.mockResolvedValue(request(tx.tailoringRequest.create.mock.calls[0][0].data));
    expect(await service.getAdmin("5")).toMatchObject(extra);
  });

  it("accepts five sample and five fabric images together", async () => {
    const { service, tx } = setup();
    tx.tailoringRequest.create.mockImplementation(({ data }) => request(data));
    const result = await service.create({ ...pants, ...photos(5, 5) }, "tailoring-photos-0001", actor);
    expect(result.referenceImages).toMatchObject(photos(5, 5).referenceImageKinds.map(kind => ({ kind })));
  });

  it.each([[6, 1], [1, 6], [0, 2], [2, 0]])("rejects %i sample and %i fabric images", (samples, fabrics) => {
    const { service } = setup();
    expect(() => service.create({ ...pants, ...photos(samples, fabrics) }, "tailoring-photos-0002", actor))
      .toThrow(UnprocessableEntityException);
  });

  it("round-trips pants with only waist, leg opening and length", async () => {
    const { service, tx } = setup();
    tx.tailoringRequest.create.mockImplementation(({ data }) => request(data));
    const result = await service.create({ ...pants, ...photos() }, "tailoring-pants-0001", actor);
    expect(result).toMatchObject({ ...pants, size: null });
  });

  it.each(["waistCm", "legOpeningWidthCm", "pantsLengthCm"])("rejects pants missing %s", key => {
    const { service } = setup();
    const measurements = { ...pants.measurements, [key]: undefined };
    expect(() => service.create({ ...pants, ...photos(), measurements }, "tailoring-pants-0002", actor))
      .toThrow(UnprocessableEntityException);
  });

  it.each([
    { size: "M" as const, measurements: {} },
    { size: null, measurements: { bustCm: 88, waistCm: 70, weightKg: 52, heightCm: 160 } },
  ])("accepts straight cuts by size or measurements", async choice => {
    const { service, tx } = setup();
    tx.tailoringRequest.create.mockImplementation(({ data }) => request(data));
    const result = await service.create({
      ...pants, ...photos(), garmentType: "Áo dài", fitType: "STRAIGHT", ...choice,
    }, "tailoring-straight-0003", actor);
    expect(result).toMatchObject({ fitType: "STRAIGHT", ...choice });
  });

  it("rejects straight cuts without a size or measurements", () => {
    const { service } = setup();
    expect(() => service.create({
      ...pants, ...photos(), fitType: "STRAIGHT", measurements: {},
    }, "tailoring-straight-0004", actor)).toThrow(UnprocessableEntityException);
  });

  it("rejects incomplete measurements for straight cuts", () => {
    const { service } = setup();
    expect(() => service.create({
      ...pants, ...photos(), fitType: "STRAIGHT", size: "M", measurements: { bustCm: 88, waistCm: 70, weightKg: 52 },
    }, "tailoring-straight-0002", actor)).toThrow(UnprocessableEntityException);
  });

  it("filters admin requests before paging and uses the same filter for the total", async () => {
    const { service, tx } = setup();
    const result = await service.listAdmin({ page: 2, limit: 20, search: "  TM01 ", status: "NEW" });
    const where = { status: "NEW", OR: ["code", "fullName", "phone", "kiotOrderCode"]
      .map(field => ({ [field]: { contains: "TM01" } })) };
    expect(tx.tailoringRequest.findMany).toHaveBeenCalledWith(expect.objectContaining({ where, skip: 20, take: 20 }));
    expect(tx.tailoringRequest.count).toHaveBeenCalledWith({ where });
    expect(result.pagination).toEqual({ page: 2, limit: 20, total: 0 });
  });
  it("creates an idempotent request, history and admin notification", async () => {
    const { service, tx, idempotency } = setup();
    tx.tailoringRequest.create.mockResolvedValue(request());

    const result = await service.create(
      {
        ...photos(),
        address: pants.address,
        fullName: "Nguyễn An",
        phone: "0901234567",
        email: "an@example.com",
        garmentType: "Áo dài",
        quantity: 1,
        fitType: "FITTED",
        fabricSource: "SHOP",
        measurements: {
          bustCm: 84,
          waistCm: 66,
          hipCm: 90,
          underBustCm: 27,
          chestWidthCm: 34,
          armholeCm: 38,
          bicepCm: 26,
          sleeveLengthCm: 55,
          waistLengthCm: 40,
          garmentLengthCm: 130,
          pantsLengthCm: 95,
          heightCm: 160,
          weightKg: 50,
        },
      },
      "tailoring-create-0001",
      actor,
    );

    expect(result).toMatchObject({ id: "5", status: "NEW" });
    expect(idempotency.execute).toHaveBeenCalledWith(
      "12",
      "tailoring-create-0001",
      "tailoring.create",
      expect.any(Function),
      expect.any(String),
    );
    expect(tx.adminNotification.create).toHaveBeenCalledTimes(1);
  });

  it("creates a straight-form request with size, V1, V2 and customer fabric", async () => {
    const { service, tx } = setup();
    tx.tailoringRequest.create.mockResolvedValue(
      request({
        details: toTailoringDetailsJson({
          fitType: "STRAIGHT",
          size: "L",
          fabricSource: "CUSTOMER",
          measurements: {
            bustCm: 88,
            waistCm: 70,
            hipCm: null,
            underBustCm: null,
            chestWidthCm: null,
            armholeCm: null,
            bicepCm: null,
            sleeveLengthCm: null,
            waistLengthCm: null,
            garmentLengthCm: null,
            pantsLengthCm: null,
            heightCm: 162,
            weightKg: 52,
          },
          referenceImageFileIds: [],
          consultationContent: null,
          quoteResult: null,
        }) as Prisma.JsonObject,
      }),
    );

    const result = await service.create(
      {
        ...photos(),
        address: pants.address,
        fullName: "Nguyễn An",
        phone: "0901234567",
        email: "an@example.com",
        garmentType: "Áo dài",
        quantity: 1,
        fitType: "STRAIGHT",
        size: "L",
        fabricSource: "CUSTOMER",
        measurements: {
          bustCm: 88,
          waistCm: 70,
          heightCm: 162,
          weightKg: 52,
        },
      },
      "tailoring-straight-0001",
      actor,
    );

    expect(result).toMatchObject({
      fitType: "STRAIGHT",
      size: "L",
      fabricSource: "CUSTOMER",
      measurements: { bustCm: 88, waistCm: 70 },
    });
  });

  it("rejects a fitted-form request with incomplete measurements", () => {
    const { service } = setup();

    expect(() =>
      service.create(
        {
          ...photos(),
          address: pants.address,
          fullName: "Nguyễn An",
          phone: "0901234567",
          email: "an@example.com",
          garmentType: "Áo dài",
          quantity: 1,
          fitType: "FITTED",
          fabricSource: "SHOP",
          measurements: { heightCm: 160, weightKg: 50 },
        },
        "tailoring-fitted-0001",
        actor,
      ),
    ).toThrow(UnprocessableEntityException);
  });

  it("updates consultation using optimistic versioning and records history", async () => {
    const { service, tx } = setup();
    const current = request({ status: TailoringStatus.CONTACTED });
    const updated = request({
      status: TailoringStatus.QUOTED,
      version: 2,
      details: toTailoringDetailsJson({
        fitType: "FITTED",
        size: null,
        fabricSource: "SHOP",
        measurements: {
          bustCm: 84,
          waistCm: 66,
          hipCm: 90,
          underBustCm: 27,
          chestWidthCm: 34,
          armholeCm: 38,
          bicepCm: 26,
          sleeveLengthCm: 55,
          waistLengthCm: 40,
          garmentLengthCm: 130,
          pantsLengthCm: 95,
          heightCm: 160,
          weightKg: 50,
        },
        referenceImageFileIds: [],
        consultationContent: "Khách đã chọn mẫu.",
        quoteResult: "2.500.000đ",
      }) as Prisma.JsonObject,
    });
    tx.tailoringRequest.findUnique
      .mockResolvedValueOnce(current)
      .mockResolvedValueOnce(updated);

    const result = await service.update(
      "5",
      {
        version: 1,
        status: TailoringStatus.QUOTED,
        consultationContent: "Khách đã chọn mẫu.",
        quoteResult: "2.500.000đ",
      },
      actor,
    );

    expect(result).toMatchObject({ status: "QUOTED", version: 2 });
    expect(tx.tailoringRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 5, version: 1 } }),
    );
    expect(tx.tailoringHistory.create).toHaveBeenCalledTimes(1);
  });

  it("sets, preserves and clears a date without changing its calendar day", async () => {
    const { service, tx } = setup();
    let current = request();
    tx.tailoringRequest.findUnique.mockImplementation(async () => current);
    tx.tailoringRequest.updateMany.mockImplementation(async ({ data }) => {
      current = { ...current, details: data.details, version: current.version + 1 };
      return { count: 1 };
    });
    const expectedCompletionDate = "2027-01-03";
    expect((await service.update("5", { version: 1, expectedCompletionDate }, actor)).expectedCompletionDate).toBe(expectedCompletionDate);
    expect((await service.update("5", { version: 2, consultationContent: "OK" }, actor)).expectedCompletionDate).toBe(expectedCompletionDate);
    expect((await service.update("5", { version: 3, expectedCompletionDate: null }, actor)).expectedCompletionDate).toBeNull();
  });

  it("accepts a numeric quote without consultation or quote text", async () => {
    const { service, tx } = setup();
    tx.tailoringRequest.findUnique.mockResolvedValueOnce(request())
      .mockResolvedValueOnce(request({ status: TailoringStatus.QUOTED, version: 2, quoteAmount: new Prisma.Decimal(500000) }));
    const result = await service.update("5", {
      version: 1, status: TailoringStatus.QUOTED, quoteAmount: 500000,
    }, actor);
    expect(result.quoteAmount).toBe(500000);
    expect(tx.tailoringRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: "QUOTED", quoteAmount: 500000 }),
    }));
  });

  it.each([TailoringStatus.DEPOSITED, TailoringStatus.PAID])("does not repeat an unchanged quote after %s", async status => {
    const { service, tx } = setup();
    tx.tailoringRequest.findUnique.mockResolvedValue(request({
      status, paidAmount: new Prisma.Decimal(status === "PAID" ? 500000 : 250000),
      quoteAmount: new Prisma.Decimal(500000),
    }));
    await service.update("5", { version: 1, quoteAmount: 500000 }, actor);
    expect(tx.tailoringRequest.updateMany).not.toHaveBeenCalled();
    expect(tx.tailoringHistory.create).not.toHaveBeenCalled();
  });

  it.each([TailoringStatus.PAID, TailoringStatus.DEPOSITED])("locks the quote after %s", async status => {
    const { service, tx } = setup();
    tx.tailoringRequest.findUnique.mockResolvedValue(request({
      status, paidAmount: new Prisma.Decimal(status === "PAID" ? 500000 : 250000),
      quoteAmount: new Prisma.Decimal(500000),
    }));
    for (const change of [{ quoteAmount: 600000 }, { quoteAmount: 400000 }, { quoteResult: "600.000 đ" }]) {
      await expect(service.update("5", { version: 1, ...change }, actor)).rejects.toBeInstanceOf(ConflictException);
    }
    expect(tx.tailoringRequest.updateMany).not.toHaveBeenCalled();
    expect(tx.tailoringHistory.create).not.toHaveBeenCalled();
  });

  it("excludes repeated post-payment quotes from both history pages and totals", async () => {
    const { service, tx } = setup();
    tx.tailoringRequest.findUnique.mockResolvedValue(request());
    await service.history("5", { page: 2, limit: 5 });
    const where = {
      requestId: 5,
      NOT: {
        note: { contains: '"action":"QUOTE_RECORDED"' },
        OR: [
          { fromStatus: "DEPOSITED", toStatus: "DEPOSITED" },
          { fromStatus: "PAID", toStatus: "PAID" },
        ],
      },
    };
    expect(tx.tailoringHistory.findMany).toHaveBeenCalledWith(expect.objectContaining({ where, skip: 5, take: 5 }));
    expect(tx.tailoringHistory.count).toHaveBeenCalledWith({ where });
  });

  it.each([TailoringStatus.NEW, TailoringStatus.QUOTED, TailoringStatus.DEPOSITED])("confirms full payment from %s without changing gateway receipts", async status => {
    const { service, tx } = setup();
    const initial = request({ status, quoteAmount: new Prisma.Decimal(500000),
      paidAmount: new Prisma.Decimal(status === "DEPOSITED" ? 250000 : 0) });
    tx.tailoringRequest.findUnique.mockResolvedValueOnce(initial)
      .mockResolvedValueOnce({ ...initial, status: "PAID", version: 2 });
    await service.update("5", { version: 1, status: TailoringStatus.PAID, quoteAmount: 500000 }, actor);
    const data = tx.tailoringRequest.updateMany.mock.calls[0][0].data;
    expect(data.status).toBe("PAID");
    expect(data).not.toHaveProperty("paidAmount");
    expect(JSON.parse(tx.tailoringHistory.create.mock.calls[0][0].data.note).action).toBe("PAYMENT_RECEIVED");
  });

  it("records a deposit in the request and its history", async () => {
    const { service, tx } = setup();
    tx.tailoringRequest.findUnique.mockResolvedValueOnce(request())
      .mockResolvedValueOnce(request({ status: TailoringStatus.DEPOSITED, version: 2 }));
    await service.update("5", {
      version: 1, status: TailoringStatus.DEPOSITED, consultationContent: "Đã cọc", quoteResult: "500.000đ",
    }, actor);
    expect(tx.tailoringRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: "DEPOSITED" }),
    }));
    expect(tx.tailoringHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ fromStatus: "NEW", toStatus: "DEPOSITED" }),
    });
  });

  it.each([TailoringStatus.COMPLETED, TailoringStatus.CANCELLED])("rejects linking a closed request (%s)", async status => {
    const { service, tx, kiotViet } = setup();
    tx.tailoringRequest.findUnique.mockResolvedValue(request({ status }));
    await expect(service.linkKiotOrder("5", { version: 1, kiotOrderCode: "DH00099" },
      "tailoring-kiot-closed", actor)).rejects.toBeInstanceOf(ConflictException);
    expect(kiotViet.get).not.toHaveBeenCalled();
  });

  it.each([TailoringStatus.NEW, TailoringStatus.CONTACTED, TailoringStatus.QUOTED, TailoringStatus.DEPOSITED])("verifies KiotViet before completing %s", async status => {
    const { service, tx, kiotViet } = setup();
    kiotViet.get.mockResolvedValue({
      id: 99,
      code: "DH00099",
      branchId: 1,
      purchaseDate: "2026-12-10T01:00:00.000Z",
      status: 1,
      statusValue: "Phiếu tạm",
      total: 2_500_000,
      totalPayment: 0,
    });
    const quoted = request({
      status,
      details: toTailoringDetailsJson({
        fitType: "FITTED",
        size: null,
        fabricSource: "SHOP",
        measurements: {
          bustCm: 84,
          waistCm: 66,
          hipCm: 90,
          underBustCm: 27,
          chestWidthCm: 34,
          armholeCm: 38,
          bicepCm: 26,
          sleeveLengthCm: 55,
          waistLengthCm: 40,
          garmentLengthCm: 130,
          pantsLengthCm: 95,
          heightCm: 160,
          weightKg: 50,
        },
        referenceImageFileIds: [],
        consultationContent: "Đã chốt mẫu.",
        quoteResult: "2.500.000đ",
      }) as Prisma.JsonObject,
    });
    tx.tailoringRequest.findUnique
      .mockResolvedValueOnce(status === TailoringStatus.NEW ? request() : quoted)
      .mockResolvedValueOnce(
        request({
          status: TailoringStatus.COMPLETED,
          version: 2,
          kiotOrderCode: "DH00099",
          kiotLinkVerifiedAt: new Date("2026-12-10T02:00:00.000Z"),
        }),
      );

    const result = await service.linkKiotOrder(
      "5",
      { version: 1, kiotOrderCode: "DH00099" },
      "tailoring-kiot-link-0001",
      actor,
    );

    expect(result).toMatchObject({
      status: "COMPLETED",
      kiotOrderCode: "DH00099",
      kiotLinkStatus: "LINKED",
    });
    expect(tx.tailoringRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: TailoringStatus.COMPLETED,
          kiotOrderId: "99",
        }),
      }),
    );
  });

  it("rejects a cancelled KiotViet order", async () => {
    const { service, tx, kiotViet } = setup();
    tx.tailoringRequest.findUnique.mockResolvedValue(
      request({ status: TailoringStatus.QUOTED }),
    );
    kiotViet.get.mockResolvedValue({
      id: 99,
      code: "DH00099",
      status: 4,
      statusValue: "Đã hủy",
    });

    await expect(
      service.linkKiotOrder(
        "5",
        { version: 1, kiotOrderCode: "DH00099" },
        "tailoring-kiot-link-0001",
        actor,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});
