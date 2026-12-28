import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ProductStatus } from "@prisma/client";

import { apiErrorPayload, ErrorCode } from "../../../../../common/errors/api-error";
import { KiotVietCatalogService } from "../../../../kiotviet/catalog/kiotviet-catalog.service";
import type { KiotVietProductUpsertRequest } from "../../../../kiotviet/kiotviet.types";
import { PrismaService } from "../../../../prisma/prisma.service";
import { parsePositiveInt32 } from "../../../variants/utils/variant.utils";

import type {
  ProductKiotVietSyncResponseDto,
  ProductKiotVietSyncVariantDto,
} from "../dto/product-kiotviet-sync-response.dto";
import type { ProductKiotVietSyncRequestDto } from "../dto/product-kiotviet-sync-request.dto";

@Injectable()
export class ProductKiotVietSyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kiotVietCatalog: KiotVietCatalogService,
  ) {}

  async sync(
    productIdValue: string,
    input: ProductKiotVietSyncRequestDto = {},
  ): Promise<ProductKiotVietSyncResponseDto> {
    const productId = parsePositiveInt32(productIdValue, "productId");
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: {
        category: { select: { name: true } },
        variants: {
          orderBy: { id: "asc" },
          include: {
            color: { select: { name: true } },
            size: { select: { code: true, name: true } },
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(
        apiErrorPayload(ErrorCode.NOT_FOUND, "Không tìm thấy sản phẩm."),
      );
    }
    if (product.variants.length === 0) {
      throw this.unprocessable(
        "Sản phẩm phải có ít nhất một biến thể trước khi đồng bộ KiotViet.",
      );
    }

    const kiotCategory = input.kiotCategoryId
      ? await this.kiotVietCatalog.findCategoryById(
          parsePositiveInt32(input.kiotCategoryId, "kiotCategoryId"),
        )
      : await this.kiotVietCatalog.findCategoryByName(product.category.name);
    if (!kiotCategory) {
      throw this.unprocessable(
        input.kiotCategoryId
          ? `Không tìm thấy nhóm hàng KiotViet ID ${input.kiotCategoryId}.`
          : `KiotViet chưa có nhóm hàng trùng tên "${product.category.name}"; hãy truyền kiotCategoryId.`,
      );
    }

    const variants = await Promise.all(
      product.variants.map(async (variant) => {
        const input = this.buildProductInput(
          product,
          variant,
          kiotCategory.categoryId,
        );
        const existing = variant.kiotvietVariantId
          ? await this.kiotVietCatalog.getInventoryProduct(variant.sku, variant.kiotvietVariantId)
          : await this.kiotVietCatalog.findProductByCode(variant.sku);
        if (variant.kiotvietVariantId && String(existing?.id) !== variant.kiotvietVariantId) {
          throw this.unprocessable(`Không tìm thấy liên kết KiotViet của SKU ${variant.sku}.`);
        }

        if (existing) {
          await this.kiotVietCatalog.updateProduct(existing.id, { ...input, code: existing.code });
          await this.saveKiotVietId(variant.id, existing.id);
          return this.toVariantResult(
            variant.id,
            variant.sku,
            existing.id,
            "UPDATED",
          );
        }

        const created = await this.kiotVietCatalog.createProduct(input);
        if (!Number.isSafeInteger(created.id) || created.id <= 0) {
          throw this.unprocessable(
            `KiotViet không trả về ID hợp lệ cho SKU ${variant.sku}.`,
          );
        }
        await this.saveKiotVietId(variant.id, created.id);
        return this.toVariantResult(
          variant.id,
          variant.sku,
          created.id,
          "CREATED",
        );
      }),
    );

    const created = variants.filter((item) => item.action === "CREATED").length;
    return {
      productId: String(product.id),
      synced: variants.length,
      created,
      updated: variants.length - created,
      variants,
    };
  }

  private buildProductInput(
    product: {
      name: string;
      description: string | null;
      price: { toString(): string };
      status: ProductStatus;
    },
    variant: {
      sku: string;
      price: { toString(): string } | null;
      isActive: boolean;
      color: { name: string };
      size: { code: string; name: string };
    },
    categoryId: number,
  ): KiotVietProductUpsertRequest {
    return {
      name: product.name,
      code: variant.sku,
      fullName: `${product.name} - ${variant.color.name} - ${variant.size.name}`,
      categoryId,
      allowsSale: product.status === ProductStatus.ACTIVE && variant.isActive,
      ...(product.description ? { description: product.description } : {}),
      hasVariants: false,
      unit: "Cái",
      basePrice: Number(variant.price ?? product.price),
      attributes: [
        { attributeName: "Màu sắc", attributeValue: variant.color.name },
        { attributeName: "Kích thước", attributeValue: variant.size.name },
      ],
    };
  }

  private async saveKiotVietId(
    variantId: number,
    kiotVietId: number,
  ): Promise<void> {
    await this.prisma.productVariant.update({
      where: { id: variantId },
      data: { kiotvietVariantId: String(kiotVietId) },
    });
  }

  private toVariantResult(
    variantId: number,
    sku: string,
    kiotVietId: number,
    action: "CREATED" | "UPDATED",
  ): ProductKiotVietSyncVariantDto {
    return {
      variantId: String(variantId),
      sku,
      kiotvietVariantId: String(kiotVietId),
      action,
    };
  }

  private unprocessable(message: string): UnprocessableEntityException {
    return new UnprocessableEntityException(
      apiErrorPayload(ErrorCode.BUSINESS_RULE_VIOLATION, message),
    );
  }
}
