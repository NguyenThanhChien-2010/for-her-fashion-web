import type { Prisma } from "@prisma/client";
import { saveImageVariants } from "../../../../../src/modules/products/catalog/services/image-variant";

describe("SKU on product images", () => {
  const variant = { findUnique: jest.fn(), create: jest.fn(), updateMany: jest.fn() };
  const tx = {
    productVariant: variant, size: { findUnique: jest.fn() }, auditLog: { create: jest.fn() },
  };
  const image = { fileId: 2, colorId: 4, sortOrder: 0, sizeCode: "M", sku: "AD05219M" };
  const save = (images: Parameters<typeof saveImageVariants>[2]) =>
    saveImageVariants(tx as unknown as Prisma.TransactionClient, 1, images, 9);
  beforeEach(() => {
    jest.resetAllMocks();
    tx.size.findUnique.mockResolvedValue({ isActive: true });
    variant.create.mockResolvedValue({ id: 8 });
  });

  it("uses one variant and default pending inventory for repeated images", async () => {
    await save([image, { ...image, fileId: 3 }]);
    expect(variant.create).toHaveBeenCalledTimes(1);
    expect(variant.create.mock.calls[0][0].data).toEqual({
      productId: 1, colorId: 4, sizeCode: "M", sku: "AD05219M",
      manualSku: true, inventory: { create: {} },
    });
  });
  it("allows selecting a linked SKU without changing it or its stock", async () => {
    variant.findUnique.mockResolvedValue({ id: 8, sku: image.sku, kiotvietVariantId: "51" });
    await save([image]);
    expect(variant.create).not.toHaveBeenCalled();
    expect(variant.updateMany).not.toHaveBeenCalled();
  });
  it("updates a pending variant with a version and transaction guard", async () => {
    variant.findUnique.mockResolvedValueOnce({ id: 8, sku: "TEMP", version: 2,
      inventory: { syncStatus: "PENDING", sourceQuantity: null } });
    variant.updateMany.mockResolvedValue({ count: 1 });
    await save([image]);
    expect(variant.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 8, version: 2, kiotvietVariantId: null, orderItems: { none: {} } },
      data: { sku: image.sku, manualSku: true },
    });
  });
  it("rejects replacing an existing KiotViet link", async () => {
    variant.findUnique.mockResolvedValue({ id: 8, sku: "OTHER", kiotvietVariantId: "51" });
    await expect(save([image])).rejects.toMatchObject({ status: 409 });
  });
  it("rejects an SKU owned by another variant", async () => {
    variant.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 10 });
    await expect(save([image])).rejects.toMatchObject({ status: 409 });
  });
  it.each([{ colorId: 5 }, { sizeCode: "S" }, { sku: "OTHER" }, { sizeCode: undefined }])(
    "rejects conflicting or incomplete combinations %j", async change => {
      await expect(save([image, { ...image, fileId: 3, ...change }])).rejects.toMatchObject({ status: 400 });
    },
  );
});
