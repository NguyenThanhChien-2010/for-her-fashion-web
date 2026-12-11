import { UnprocessableEntityException } from "@nestjs/common";
import { Prisma, TailoringStatus } from "@prisma/client";

import type { AuthenticatedUser } from "../../../common/decorators/current-user.decorator";
import type { IdempotencyService } from "../../../common/services/idempotency.service";
import type { KiotVietClient } from "../../kiotviet/client/kiotviet-client.service";
import type { PrismaService } from "../../prisma/prisma.service";
import { toTailoringDetailsJson } from "../mappers/tailoring.mapper";
import { TailoringService } from "./tailoring.service";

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
    file: { findMany: jest.fn().mockResolvedValue([]) },
    tailoringRequest: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    tailoringHistory: { create: jest.fn().mockResolvedValue({}) },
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
  it("creates an idempotent request, history and admin notification", async () => {
    const { service, tx, idempotency } = setup();
    tx.tailoringRequest.create.mockResolvedValue(request());

    const result = await service.create(
      {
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

  it("verifies KiotViet before completing and linking the request", async () => {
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
      status: TailoringStatus.QUOTED,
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
      .mockResolvedValueOnce(quoted)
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
