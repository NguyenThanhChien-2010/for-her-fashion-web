import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, UserRole } from "@prisma/client";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { PrismaService } from "../../../../../src/modules/prisma/prisma.service";
import { IdempotencyService } from "../../../../../src/common/services/idempotency.service";
import { ProductOptionsService } from "../../../../../src/modules/products/options/services/product-options.service";
import { ColorPatchDto, SizePatchDto } from "../../../../../src/modules/products/options/dto/option-patch.dto";

describe("Color and size management", () => {
  const admin = { id: "1", role: UserRole.ADMIN };
  const staff = { id: "2", role: UserRole.STAFF };
  function setup() {
    const color = {
      id: 3,
      name: "Đỏ",
      skuSuffix: "DO",
      hex: "#FF0000",
      groupId: 1,
      version: 1,
      _count: { variants: 0, images: 0 },
    };
    const size = {
      code: "M",
      name: "Medium",
      skuSuffix: "M",
      _count: { variants: 0, chartRows: 0 },
    };
    const tx = {
      color: {
        findUnique: jest.fn().mockResolvedValue(color),
        update: jest.fn().mockResolvedValue(color),
        delete: jest.fn().mockResolvedValue(color),
      },
      size: {
        findUnique: jest.fn().mockResolvedValue(size),
        update: jest.fn().mockResolvedValue(size),
        delete: jest.fn().mockResolvedValue(size),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest.fn().mockImplementation(async (fn) => fn(tx)),
    };
    return {
      tx,
      prisma,
      color,
      size,
      service: new ProductOptionsService(
        prisma as unknown as PrismaService,
        {} as IdempotencyService,
      ),
    };
  }
  it("rejects staff deleting or editing colors, permits staff editing size names", async () => {
    const d = setup();
    await expect(
      d.service.updateColor("3", { name: "Đỏ mới" }, staff),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      d.service.removeOption("size", "M", staff),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await d.service.updateSize("M", { name: "Vừa" }, staff);
    expect(d.tx.size.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { name: "Vừa" } }),
    );
  });
  it.each(["variants", "images"] as const)(
    "blocks color deletion linked by %s",
    async (relation) => {
      const d = setup();
      d.color._count[relation] = 1;
      await expect(
        d.service.removeOption("color", "3", admin),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(d.tx.color.delete).not.toHaveBeenCalled();
    },
  );
  it.each(["variants", "chartRows"] as const)(
    "blocks size deletion linked by %s",
    async (relation) => {
      const d = setup();
      d.size._count[relation] = 1;
      await expect(
        d.service.removeOption("size", "M", admin),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(d.tx.size.delete).not.toHaveBeenCalled();
    },
  );
  it("deletes unused records and writes audit logs inside serializable transactions", async () => {
    const d = setup();
    await d.service.removeOption("color", "3", admin);
    await d.service.removeOption("size", "M", admin);
    expect(d.tx.color.delete).toHaveBeenCalledWith({ where: { id: 3 } });
    expect(d.tx.size.delete).toHaveBeenCalledWith({ where: { code: "M" } });
    expect(d.tx.auditLog.create).toHaveBeenCalledTimes(2);
    expect(d.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });
  it("keeps variant SKUs stable by blocking suffix changes on linked records", async () => {
    const d = setup();
    d.color._count.variants = 1;
    d.size._count.variants = 1;
    await expect(
      d.service.updateColor("3", { skuSuffix: "NEW" }, admin),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      d.service.updateSize("M", { skuSuffix: "NEW" }, admin),
    ).rejects.toBeInstanceOf(ConflictException);
    await d.service.updateColor("3", { name: "Đỏ đậm", hex: null }, admin);
    expect(d.tx.color.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { name: "Đỏ đậm", hex: null, version: { increment: 1 } },
      }),
    );
  });
  it("allows unused suffix changes, normalizes names and suffixes", async () => {
    const d = setup();
    await d.service.updateSize("m", { name: " Vừa ", skuSuffix: "md" }, admin);
    expect(d.tx.size.update).toHaveBeenCalledWith({
      where: { code: "M" },
      data: { name: "Vừa", skuSuffix: "MD" },
    });
  });
  it("returns not found and rejects invalid identifiers without deleting data", async () => {
    const d = setup();
    d.tx.color.findUnique.mockResolvedValue(null);
    await expect(
      d.service.removeOption("color", "3", admin),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      d.service.removeOption("color", "3invalid", admin),
    ).rejects.toThrow();
    expect(d.tx.color.delete).not.toHaveBeenCalled();
  });
  it("validates HEX and rejects attempts to rename the size primary key", () => {
    expect(
      validateSync(plainToInstance(ColorPatchDto, { hex: "invalid" })).length,
    ).toBeGreaterThan(0);
    expect(
      validateSync(plainToInstance(ColorPatchDto, { hex: null })),
    ).toHaveLength(0);
    expect(
      validateSync(plainToInstance(SizePatchDto, { code: "L" }), {
        whitelist: true,
        forbidNonWhitelisted: true,
      }).length,
    ).toBeGreaterThan(0);
  });
});
