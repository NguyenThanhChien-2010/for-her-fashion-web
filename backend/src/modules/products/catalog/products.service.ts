import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, ProductStatus, UserRole } from "@prisma/client";

import { PrismaService } from "../../prisma/prisma.service";
import {
  hashIdempotencyRequest,
  IdempotencyService,
} from "../../../common/services/idempotency.service";
import { apiErrorPayload, ErrorCode } from "../../../common/errors/api-error";

import { ProductCreateDto } from "./dto/product-create.dto";
import { ProductPatchDto } from "./dto/product-patch.dto";
import { ProductImageDto } from "./dto/product-image.dto";
import { saveImageVariants, type ProductImageInput } from "./image-variant";
import { toPublicProductResponse } from "./public-product.mapper";
import { buildPublicProductInclude } from "./public-product.query";

export interface ProductRequester {
  id: number | string;
  role: UserRole;
}

export interface ProductResponse {
  additionalSkus?: string[];
  id: string;
  name: string;
  slug: string;
  baseCode: string;
  categoryId: string;
  sizeChartId: string | null;
  price: number;
  salePrice: number;
  discountPercent: number;
  isNew: boolean;
  isBestSeller: boolean;
  isWishlisted: boolean;
  description?: string;
  productDetails?: string;
  status: ProductStatus;
  imageFileIds: string[];
  images: ProductImageResponse[];
  colors: ProductColorResponse[];
  availability: "AVAILABLE" | "OUT_OF_STOCK" | "UNAVAILABLE";
  version: number;
}

export interface AdminProductVariantResponse {
  manualSku: boolean;
  id: string;
  version: number;
  colorId: string;
  colorName: string;
  colorHex: string | null;
  sizeCode: string;
  sizeName: string;
  sku: string;
  price: number | null;
  isActive: boolean;
  quantity: number;
  sourceQuantity: number | null;
  syncStatus: string;
}

export interface AdminProductDetailResponse extends ProductResponse {
  variants: AdminProductVariantResponse[];
}

export interface ProductImageResponse {
  sku?: string;
  sizeCode?: string;
  fileId: string;
  colorId: string | null;
  sortOrder: number;
  url: string;
}

export interface ProductColorResponse {
  id: string;
  name: string;
  hex: string | null;
  available: boolean;
}

export interface PaginatedProducts {
  items: AdminProductListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface AdminProductListItem extends ProductResponse {
  categoryName: string;
  inventoryTotal: number;
  sizes: string[];
}

export interface AdminProductListFilters {
  search?: string;
  categoryId?: string;
  status?: string;
  stock?: string;
}

type ProductWithRelations = Prisma.ProductGetPayload<{
  include: ReturnType<typeof buildPublicProductInclude>;
}>;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
  ) {}

  private badRequest(message: string): BadRequestException {
    return new BadRequestException(
      apiErrorPayload(ErrorCode.VALIDATION_ERROR, message),
    );
  }

  private conflict(message: string): ConflictException {
    return new ConflictException(apiErrorPayload(ErrorCode.CONFLICT, message));
  }

  private notFound(message: string): NotFoundException {
    return new NotFoundException(apiErrorPayload(ErrorCode.NOT_FOUND, message));
  }

  private forbidden(message: string): ForbiddenException {
    return new ForbiddenException(
      apiErrorPayload(ErrorCode.FORBIDDEN, message),
    );
  }

  private parseId(value: string): number {
    if (!/^[1-9][0-9]*$/.test(value)) {
      throw this.badRequest("ID không hợp lệ.");
    }

    const id = Number(value);

    if (!Number.isSafeInteger(id) || id > 2147483647) {
      throw this.badRequest("ID vượt quá phạm vi hỗ trợ.");
    }

    return id;
  }

  private parseIfMatch(ifMatch: string | undefined): number {
    if (typeof ifMatch !== "string") {
      throw this.badRequest("Thiếu header If-Match.");
    }

    const match = /^"([1-9][0-9]*)"$/.exec(ifMatch.trim());

    if (!match) {
      throw this.badRequest('If-Match phải ở dạng "1", "2", ...');
    }

    return this.parseId(match[1]);
  }

  private toResponse(
    product: ProductWithRelations,
    imageVariants: Array<{ colorId: number; sizeCode: string; sku: string }> = product.variants,
  ): ProductResponse {
    const response = toPublicProductResponse(product);
    return {
      ...response,
      images: response.images.map((image, index) => {
        const { colorId, sizeCode, imageCode } = product.images[index];
        if (!sizeCode && imageCode) return { ...image, sku: imageCode };
        const variant = sizeCode && imageVariants.find(
          (v) => v.colorId === colorId && v.sizeCode === sizeCode,
        );
        return variant ? { ...image, sizeCode: variant.sizeCode, sku: variant.sku } : image;
      }),
    };
  }

  private assertAdmin(requester: ProductRequester): void {
    if (requester.role !== UserRole.ADMIN) {
      throw this.forbidden("Chỉ ADMIN được thực hiện thao tác này.");
    }
  }

  private normalizeSkus(values: string[]) {
    return [...new Set(values.map(value => value.trim().toUpperCase()).filter(Boolean))];
  }

  private assertManagementRole(requester: ProductRequester): void {
    if (
      requester.role !== UserRole.ADMIN &&
      requester.role !== UserRole.STAFF
    ) {
      throw this.forbidden("Bạn không có quyền quản lý sản phẩm.");
    }
  }

  private assertPatchPermission(
    dto: ProductPatchDto,
    requester: ProductRequester,
  ): void {
    this.assertManagementRole(requester);

    if (requester.role === UserRole.ADMIN) {
      return;
    }

    const allowed = new Set([
      "version",
      "name",
      "categoryId",
      "sizeChartId",
      "discountPercent",
      "description",
      "productDetails",
      "imageFileIds",
      "images",
      "isNew",
      "isBestSeller",
      "status",
    ]);

    if (dto.status === "ACTIVE") {
      throw this.forbidden("STAFF không được kích hoạt sản phẩm.");
    }

    // Chỉ kiểm tra trường có giá trị thực sự.
    for (const [key, value] of Object.entries(dto)) {
      if (value === undefined) {
        continue;
      }

      if (!allowed.has(key)) {
        throw this.forbidden(`STAFF không có quyền cập nhật trường ${key}.`);
      }
    }
  }

  private async validateFiles(
    tx: Prisma.TransactionClient,
    fileIds: number[],
  ): Promise<void> {
    if (fileIds.length === 0) {
      return;
    }

    if (new Set(fileIds).size !== fileIds.length) {
      throw this.badRequest("Danh sách ảnh bị trùng.");
    }

    const count = await tx.file.count({
      where: {
        id: { in: fileIds },
        purpose: "PRODUCT",
      },
    });

    if (count !== fileIds.length) {
      throw this.badRequest("Một hoặc nhiều file ảnh không tồn tại.");
    }
  }

  private parseFileIds(values: string[]): number[] {
    return values.map((value) => this.parseId(value));
  }

  private parseProductImages(
    images: ProductImageDto[] | undefined,
    imageFileIds: string[] | undefined,
  ): ProductImageInput[] | undefined {
    if (images !== undefined && imageFileIds !== undefined) {
      throw this.badRequest(
        "Chỉ gửi images hoặc imageFileIds, không gửi đồng thời cả hai.",
      );
    }

    const parsedImages =
      images?.map((image, sortOrder) => {
        const sku = image.sku?.trim().toUpperCase();
        const sizeCode = image.sizeCode?.trim().toUpperCase();
        if (sku && (sku.length > 80 || /\p{Cc}/u.test(sku))) {
          throw this.badRequest("Mã ảnh không hợp lệ.");
        }
        return {
          fileId: this.parseId(image.fileId),
          colorId: this.parseId(image.colorId),
          ...(sizeCode ? { sku, sizeCode } : { imageCode: sku }),
          sortOrder,
        };
      }) ??
      (imageFileIds === undefined
        ? undefined
        : this.parseFileIds(imageFileIds).map((fileId, sortOrder) => ({
            fileId,
            colorId: null,
            sortOrder,
          })));

    if (parsedImages !== undefined) {
      const imagesPerColor = new Map<number, number>();

      for (const image of parsedImages) {
        if (image.colorId === null) {
          continue;
        }

        const count = (imagesPerColor.get(image.colorId) ?? 0) + 1;
        imagesPerColor.set(image.colorId, count);

        if (count > 5) {
          throw this.badRequest("Mỗi màu chỉ được gắn tối đa 5 ảnh.");
        }
      }
    }

    return parsedImages;
  }

  private async validateProductImages(
    tx: Prisma.TransactionClient,
    images: ProductImageInput[],
  ): Promise<void> {
    await this.validateFiles(
      tx,
      images.map((image) => image.fileId),
    );

    const colorIds = [
      ...new Set(
        images.flatMap((image) =>
          image.colorId === null ? [] : [image.colorId],
        ),
      ),
    ];

    if (colorIds.length === 0) {
      return;
    }

    const count = await tx.color.count({
      where: { id: { in: colorIds } },
    });

    if (count !== colorIds.length) {
      throw this.notFound("Một hoặc nhiều màu ảnh không tồn tại.");
    }
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        throw this.conflict(
          "Slug, mã sản phẩm hoặc dữ liệu duy nhất đã tồn tại.",
        );
      }

      if (error.code === "P2003") {
        throw this.conflict("Dữ liệu đang được tham chiếu bởi bảng khác.");
      }

      if (error.code === "P2034") {
        throw this.conflict("Giao dịch xung đột, vui lòng tải lại và thử lại.");
      }
    }

    throw error;
  }

  // ==========================================
  // GET /api/v1/admin/products
  // ==========================================

  async listAdmin(
    page = 1,
    limit = 20,
    filters: AdminProductListFilters = {},
  ): Promise<PaginatedProducts> {
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      throw this.badRequest("Phân trang không hợp lệ.");
    }

    const search = filters.search?.trim();
    const categoryId =
      filters.categoryId === undefined
        ? undefined
        : this.parseId(filters.categoryId);
    const status = filters.status?.trim();
    if (
      status !== undefined &&
      !Object.values(ProductStatus).includes(status as ProductStatus)
    ) {
      throw this.badRequest("Trạng thái sản phẩm không hợp lệ.");
    }
    const stock = filters.stock?.trim();
    if (
      stock !== undefined &&
      stock !== "IN_STOCK" &&
      stock !== "OUT_OF_STOCK"
    ) {
      throw this.badRequest("Bộ lọc tồn kho không hợp lệ.");
    }

    const where: Prisma.ProductWhereInput = {
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { baseCode: { contains: search } },
              { variants: { some: { sku: { contains: search } } } },
            ],
          }
        : {}),
      ...(categoryId === undefined ? {} : { categoryId }),
      ...(status === undefined ? {} : { status: status as ProductStatus }),
      ...(stock === "IN_STOCK"
        ? {
            variants: {
              some: {
                isActive: true,
                inventory: { is: { quantity: { gt: 0 }, syncStatus: "CONFIRMED" } },
              },
            },
          }
        : stock === "OUT_OF_STOCK"
          ? {
              NOT: {
                variants: {
                  some: {
                    isActive: true,
                    inventory: { is: { quantity: { gt: 0 }, syncStatus: "CONFIRMED" } },
                  },
                },
              },
            }
          : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          ...buildPublicProductInclude(),
          category: { select: { name: true } },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items: items.map((item) => ({
        ...this.toResponse(item),
        categoryName: item.category.name,
        inventoryTotal: item.variants.reduce(
          (totalQuantity, variant) =>
            totalQuantity + (variant.inventory?.syncStatus === "CONFIRMED" ? Math.max(0, variant.inventory.quantity) : 0),
          0,
        ),
        sizes: [...new Set(item.variants.map((variant) => variant.sizeCode))],
      })),
      pagination: {
        page,
        limit,
        total,
      },
    };
  }

  async findAdminOne(productId: string): Promise<AdminProductDetailResponse> {
    const id = this.parseId(productId);

    const [product, variants] = await this.prisma.$transaction([
      this.prisma.product.findUnique({
        where: { id },
        include: buildPublicProductInclude(),
      }),
      this.prisma.productVariant.findMany({
        where: { productId: id },
        orderBy: [
          { colorId: "asc" },
          { size: { sortOrder: "asc" } },
          { id: "asc" },
        ],
        select: {
          id: true,
          version: true,
          colorId: true,
          sizeCode: true,
          sku: true,
          manualSku: true,
          price: true,
          isActive: true,
          color: { select: { name: true, hex: true } },
          size: { select: { name: true } },
          inventory: { select: { quantity: true, sourceQuantity: true, syncStatus: true } },
        },
      }),
    ]);

    if (!product) {
      throw this.notFound("Sản phẩm không tồn tại.");
    }

    return {
      ...this.toResponse(product, variants),
      variants: variants.map((variant) => ({
        id: String(variant.id),
        version: variant.version,
        colorId: String(variant.colorId),
        colorName: variant.color.name,
        colorHex: variant.color.hex,
        sizeCode: variant.sizeCode,
        sizeName: variant.size.name,
        sku: variant.sku,
        manualSku: variant.manualSku,
        price: variant.price === null ? null : Number(variant.price),
        isActive: variant.isActive,
        quantity: variant.inventory?.quantity ?? 0,
        sourceQuantity: variant.inventory?.sourceQuantity ?? null,
        syncStatus: variant.inventory?.syncStatus ?? "PENDING",
      })),
    };
  }


  // ==========================================
  // POST /api/v1/admin/products
  // ==========================================

  async create(
    dto: ProductCreateDto,
    idempotencyKey: string,
    requester: ProductRequester,
  ): Promise<ProductResponse> {
    this.assertManagementRole(requester);

    const name = dto.name.trim();
    const slug = dto.slug.trim();
    const baseCode = dto.baseCode.trim();
    const additionalSkus = dto.additionalSkus && this.normalizeSkus(dto.additionalSkus);

    if (!name || !slug || !baseCode) {
      throw this.badRequest("Tên, slug và mã sản phẩm không được để trống.");
    }

    const categoryId = this.parseId(dto.categoryId);
    const sizeChartId =
      dto.sizeChartId === undefined ? null : this.parseId(dto.sizeChartId);
    const actorId = this.parseId(String(requester.id));
    const productImages =
      this.parseProductImages(dto.images, dto.imageFileIds) ?? [];

    try {
      const result = await this.idempotency.execute(
        String(requester.id),
        idempotencyKey,
        "admin.products.create",
        async (tx) => {
          const category = await tx.category.findUnique({
            where: { id: categoryId },
            select: { id: true },
          });

          if (!category) {
            throw this.notFound("Danh mục không tồn tại.");
          }

          if (sizeChartId !== null) {
            const sizeChart = await tx.sizeChart.findUnique({
              where: { id: sizeChartId },
              select: { id: true },
            });
            if (!sizeChart) throw this.notFound("Bảng size không tồn tại.");
          }

          await this.validateProductImages(tx, productImages);

          const existing = await tx.product.findFirst({
            where: {
              OR: [{ slug }, { baseCode }],
            },
            select: { id: true, name: true, slug: true, baseCode: true },
          });

          if (existing) {
            const sameCode = existing.baseCode.toUpperCase() === baseCode.toUpperCase();
            const sameSlug = existing.slug.toLowerCase() === slug.toLowerCase();
            const field = sameCode && sameSlug ? `Mã ${baseCode} và đường dẫn`
              : sameCode ? `Mã ${baseCode}` : `Đường dẫn /products/${slug}`;
            throw new ConflictException(apiErrorPayload(
              ErrorCode.CONFLICT,
              `${field} đã được dùng cho “${existing.name}”.`,
              [{ field: "existingProductId", message: String(existing.id) }],
            ));
          }

          const created = await tx.product.create({
            data: {
              name,
              slug,
              baseCode,
              ...(additionalSkus && { additionalSkus }),
              categoryId,
              sizeChartId,
              price: new Prisma.Decimal(dto.price),
              discountPercent: dto.discountPercent ?? 0,
              isNew: dto.isNew ?? false,
              isBestSeller: dto.isBestSeller ?? false,
              description: dto.description ?? null,
              productDetails: dto.productDetails ?? null,
              status: ProductStatus[dto.status],
              images: {
                create: productImages.map((image) => ({
                  fileId: image.fileId,
                  colorId: image.colorId,
                  sizeCode: image.sizeCode,
                  imageCode: image.imageCode,
                  sortOrder: image.sortOrder,
                })),
              },
            },
            include: buildPublicProductInclude(),
          });

          await saveImageVariants(tx, created.id, productImages, actorId);
          const response = this.toResponse(productImages.some(image => image.sku)
            ? await tx.product.findUniqueOrThrow({ where: { id: created.id }, include: buildPublicProductInclude() })
            : created);

          await tx.auditLog.create({
            data: {
              actorId,
              action: "PRODUCT_CREATE",
              entityType: "Product",
              entityId: String(created.id),
              after: response as unknown as Prisma.JsonObject,
            },
          });

          return {
            statusCode: 201,
            data: response as unknown as Prisma.JsonObject,
          };
        },
        hashIdempotencyRequest({
          name,
          slug,
          baseCode,
          ...(additionalSkus && { additionalSkus }),
          categoryId,
          sizeChartId,
          price: dto.price,
          discountPercent: dto.discountPercent ?? 0,
          isNew: dto.isNew ?? false,
          isBestSeller: dto.isBestSeller ?? false,
          description: dto.description ?? null,
          productDetails: dto.productDetails ?? null,
          ...(dto.images === undefined
            ? {
                imageFileIds: productImages.map((image) => image.fileId),
              }
            : { images: productImages }),
          status: dto.status,
        }),
      );

      return result as unknown as ProductResponse;
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  // ==========================================
  // PATCH /api/v1/admin/products/:productId
  // ==========================================

  async update(
    productId: string,
    dto: ProductPatchDto,
    requester: ProductRequester,
  ): Promise<ProductResponse> {
    this.assertPatchPermission(dto, requester);

    if (
      !Number.isSafeInteger(dto.version) ||
      dto.version < 1 ||
      dto.version > 2147483647
    ) {
      throw this.badRequest("Version không hợp lệ.");
    }

    const changes = Object.entries(dto).filter(
      ([key, value]) => key !== "version" && value !== undefined,
    );

    if (changes.length === 0) {
      throw this.badRequest("Phải có ít nhất một trường cần cập nhật.");
    }

    const id = this.parseId(productId);
    const actorId = this.parseId(String(requester.id));

    const data: Prisma.ProductUncheckedUpdateManyInput = {
      version: { increment: 1 },
    };

    if (dto.name !== undefined) {
      if (!dto.name.trim()) {
        throw this.badRequest("Tên sản phẩm không được để trống.");
      }

      data.name = dto.name.trim();
    }

    if (dto.slug !== undefined) {
      if (!dto.slug.trim()) {
        throw this.badRequest("Slug không được để trống.");
      }

      data.slug = dto.slug.trim();
    }

    if (dto.baseCode !== undefined) {
      if (!dto.baseCode.trim()) {
        throw this.badRequest("Mã sản phẩm không được để trống.");
      }

      data.baseCode = dto.baseCode.trim();
    }
    if (dto.additionalSkus !== undefined) {
      data.additionalSkus = this.normalizeSkus(dto.additionalSkus);
    }

    if (dto.categoryId !== undefined) {
      data.categoryId = this.parseId(dto.categoryId);
    }

    if (dto.sizeChartId !== undefined) {
      data.sizeChartId =
        dto.sizeChartId === null ? null : this.parseId(dto.sizeChartId);
    }

    if (dto.price !== undefined) {
      data.price = new Prisma.Decimal(dto.price);
    }

    if (dto.discountPercent !== undefined) {
      data.discountPercent = dto.discountPercent;
    }

    if (dto.isNew !== undefined) {
      data.isNew = dto.isNew;
    }

    if (dto.isBestSeller !== undefined) {
      data.isBestSeller = dto.isBestSeller;
    }

    if (dto.description !== undefined) {
      data.description = dto.description;
    }

    if (dto.productDetails !== undefined) {
      data.productDetails = dto.productDetails;
    }

    if (dto.status !== undefined) {
      data.status = ProductStatus[dto.status];
    }

    const productImages = this.parseProductImages(dto.images, dto.imageFileIds);

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Serialize baseCode changes with variant creation.
        if (dto.baseCode !== undefined || productImages?.some(image => image.sku)) {
          await tx.$queryRaw`
            SELECT id
            FROM products
            WHERE id = ${id}
            FOR UPDATE
          `;
        }

        const current = await tx.product.findUnique({
          where: { id },
          include: buildPublicProductInclude(),
        });

        if (!current) {
          throw this.notFound("Sản phẩm không tồn tại.");
        }

        if (current.version !== dto.version) {
          throw this.conflict("Sản phẩm đã được cập nhật bởi yêu cầu khác.");
        }

        // Không đổi baseCode nếu đã tồn tại SKU.
        if (
          dto.baseCode !== undefined &&
          dto.baseCode.trim() !== current.baseCode
        ) {
          const variantCount = await tx.productVariant.count({
            where: { productId: id },
          });

          if (variantCount > 0) {
            throw this.conflict(
              "Không thể đổi mã gốc khi sản phẩm đã có biến thể.",
            );
          }
        }

        if (dto.categoryId !== undefined) {
          const category = await tx.category.findUnique({
            where: {
              id: this.parseId(dto.categoryId),
            },
            select: { id: true },
          });

          if (!category) {
            throw this.notFound("Danh mục không tồn tại.");
          }
        }

        if (dto.sizeChartId !== undefined && dto.sizeChartId !== null) {
          const sizeChart = await tx.sizeChart.findUnique({
            where: { id: this.parseId(dto.sizeChartId) },
            select: { id: true },
          });
          if (!sizeChart) throw this.notFound("Bảng size không tồn tại.");
        }

        if (productImages !== undefined) {
          await this.validateProductImages(tx, productImages);
        }

        const updatedCount = await tx.product.updateMany({
          where: {
            id,
            version: dto.version,
          },
          data,
        });

        if (updatedCount.count !== 1) {
          throw this.conflict(
            "Version đã thay đổi. Vui lòng tải lại sản phẩm.",
          );
        }

        if (productImages !== undefined) {
          await saveImageVariants(tx, id, productImages, actorId);
          await tx.productImage.deleteMany({
            where: { productId: id },
          });

          if (productImages.length > 0) {
            await tx.productImage.createMany({
              data: productImages.map((image) => ({
                productId: id,
                fileId: image.fileId,
                colorId: image.colorId,
                sizeCode: image.sizeCode,
                imageCode: image.imageCode,
                sortOrder: image.sortOrder,
              })),
            });
          }
        }

        const updated = await tx.product.findUniqueOrThrow({
          where: { id },
          include: buildPublicProductInclude(),
        });

        const before = this.toResponse(current);
        const after = this.toResponse(updated);

        await tx.auditLog.create({
          data: {
            actorId,
            action: "PRODUCT_UPDATE",
            entityType: "Product",
            entityId: String(id),
            before: before as unknown as Prisma.JsonObject,
            after: after as unknown as Prisma.JsonObject,
          },
        });

        return after;
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  // ==========================================
  // DELETE /api/v1/admin/products/:productId
  // ==========================================

  async remove(
    productId: string,
    ifMatch: string | undefined,
    requester: ProductRequester,
  ): Promise<void> {
    // Chỉ ADMIN được xóa.
    this.assertAdmin(requester);

    const id = this.parseId(productId);
    const expectedVersion = this.parseIfMatch(ifMatch);
    const actorId = this.parseId(String(requester.id));

    try {
      await this.prisma.$transaction(
        async (tx) => {
          const product = await tx.product.findUnique({
            where: { id },
            include: {
              _count: {
                select: {
                  variants: true,
                  images: true,
                  wishlist: true,
                  reviews: true,
                },
              },
              ratingStats: true,
            },
          });

          if (!product) {
            throw this.notFound("Sản phẩm không tồn tại.");
          }

          // Kiểm tra version trước khi xóa.
          if (product.version !== expectedVersion) {
            throw this.conflict("Phiên bản sản phẩm không khớp.");
          }

          // Historical order lines must remain valid after catalog maintenance.
          const variantWhere = { variant: { productId: id } };
          const orderCount = await tx.orderItem.count({ where: variantWhere });
          if (orderCount > 0) {
            throw this.conflict("Sản phẩm đã có trong đơn hàng nên không thể xóa vĩnh viễn. Có thể chuyển sang Ngừng kinh doanh.");
          }

          await tx.cartItem.deleteMany({ where: variantWhere });
          await tx.buyNowSession.deleteMany({ where: variantWhere });
          await tx.pendingInventoryEffect.deleteMany({ where: variantWhere });
          await tx.inventoryAdjustment.deleteMany({ where: variantWhere });
          await tx.inventoryMovement.deleteMany({ where: variantWhere });
          await tx.inventory.deleteMany({ where: variantWhere });
          await tx.review.deleteMany({ where: { productId: id } });
          // Product-owned variants, image links, wishlist, recently viewed and ratings
          // are removed by the schema's cascade. Shared files and size charts stay intact.

          // Xóa có điều kiện version.
          const deleted = await tx.product.deleteMany({
            where: {
              id,
              version: expectedVersion,
            },
          });

          if (deleted.count !== 1) {
            throw this.conflict("Sản phẩm đã bị thay đổi hoặc xóa.");
          }

          // Ghi nhật ký xóa trong cùng transaction.
          await tx.auditLog.create({
            data: {
              actorId,
              action: "PRODUCT_DELETE",
              entityType: "Product",
              entityId: String(id),
              before: {
                name: product.name,
                slug: product.slug,
                baseCode: product.baseCode,
                categoryId: String(product.categoryId),
                price: product.price.toString(),
                status: product.status,
                version: product.version,
              },
              after: {
                deleted: true,
                permanent: true,
              },
            },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error) {
      this.handlePrismaError(error);
    }
  }
}
