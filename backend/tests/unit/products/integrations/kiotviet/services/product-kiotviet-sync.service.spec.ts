import {
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Prisma, ProductStatus } from "@prisma/client";

import { KiotVietCatalogService } from "../../../../../../src/modules/kiotviet/catalog/kiotviet-catalog.service";
import { PrismaService } from "../../../../../../src/modules/prisma/prisma.service";
import { ProductKiotVietSyncService } from "../../../../../../src/modules/products/integrations/kiotviet/services/product-kiotviet-sync.service";

describe("ProductKiotVietSyncService", () => {
  const prisma = {
    product: { findUnique: jest.fn() },
    productVariant: { update: jest.fn() },
  };
  const catalog = {
    findCategoryByName: jest.fn(),
    findCategoryById: jest.fn(),
    findProductByCode: jest.fn(),
    createProduct: jest.fn(),
    updateProduct: jest.fn(),
  };
  const service = new ProductKiotVietSyncService(
    prisma as unknown as PrismaService,
    catalog as unknown as KiotVietCatalogService,
  );

  const product = {
    id: 3,
    name: "Áo dài Mộc Tâm",
    description: "Áo dài thanh lịch",
    price: new Prisma.Decimal(350000),
    status: ProductStatus.ACTIVE,
    category: { name: "Áo dài" },
    variants: [
      {
        id: 10,
        sku: "AD10005-DO-M",
        price: null,
        isActive: true,
        color: { name: "Đỏ" },
        size: { code: "M", name: "M" },
      },
    ],
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.product.findUnique.mockResolvedValue(product);
    prisma.productVariant.update.mockResolvedValue({});
    catalog.findCategoryByName.mockResolvedValue({
      categoryId: 20,
      categoryName: "Áo dài",
    });
    catalog.findCategoryById.mockResolvedValue({
      categoryId: 20,
      categoryName: "Áo dài",
    });
    catalog.findProductByCode.mockResolvedValue(null);
    catalog.createProduct.mockResolvedValue({
      id: 123456,
      code: "AD10005-DO-M",
      name: "Áo dài Mộc Tâm",
    });
  });

  it("creates a missing KiotViet SKU and stores its mapping", async () => {
    await expect(service.sync("3")).resolves.toEqual({
      productId: "3",
      synced: 1,
      created: 1,
      updated: 0,
      variants: [
        {
          variantId: "10",
          sku: "AD10005-DO-M",
          kiotvietVariantId: "123456",
          action: "CREATED",
        },
      ],
    });

    expect(catalog.createProduct).toHaveBeenCalledWith({
      name: "Áo dài Mộc Tâm",
      code: "AD10005-DO-M",
      fullName: "Áo dài Mộc Tâm - Đỏ - M",
      categoryId: 20,
      allowsSale: true,
      description: "Áo dài thanh lịch",
      hasVariants: false,
      unit: "Cái",
      basePrice: 350000,
      attributes: [
        { attributeName: "Màu sắc", attributeValue: "Đỏ" },
        { attributeName: "Kích thước", attributeValue: "M" },
      ],
    });
    expect(prisma.productVariant.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { kiotvietVariantId: "123456" },
    });
  });

  it("updates an existing SKU instead of creating a duplicate", async () => {
    catalog.findProductByCode.mockResolvedValue({
      id: 987,
      code: "AD10005-DO-M",
      name: "Tên cũ",
    });

    const result = await service.sync("3");

    expect(result).toMatchObject({ created: 0, updated: 1 });
    expect(catalog.updateProduct).toHaveBeenCalledWith(
      987,
      expect.objectContaining({ code: "AD10005-DO-M" }),
    );
    expect(catalog.createProduct).not.toHaveBeenCalled();
    expect(prisma.productVariant.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { kiotvietVariantId: "987" },
    });
  });

  it("rejects a missing local product", async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    await expect(service.sync("3")).rejects.toBeInstanceOf(NotFoundException);
    expect(catalog.findCategoryByName).not.toHaveBeenCalled();
  });

  it("rejects a product without variants", async () => {
    prisma.product.findUnique.mockResolvedValue({ ...product, variants: [] });

    await expect(service.sync("3")).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(catalog.findCategoryByName).not.toHaveBeenCalled();
  });

  it("rejects when the KiotViet category does not exist", async () => {
    catalog.findCategoryByName.mockResolvedValue(null);

    await expect(service.sync("3")).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(catalog.createProduct).not.toHaveBeenCalled();
  });

  it("uses the explicitly selected KiotViet category", async () => {
    await service.sync("3", { kiotCategoryId: "20" });

    expect(catalog.findCategoryById).toHaveBeenCalledWith(20);
    expect(catalog.findCategoryByName).not.toHaveBeenCalled();
    expect(catalog.createProduct).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: 20 }),
    );
  });
});
