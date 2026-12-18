import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { Prisma, UserRole } from "@prisma/client";

import { PrismaService } from "../../prisma/prisma.service";
import {
  hashIdempotencyRequest,
  IdempotencyService,
} from "../../../common/services/idempotency.service";

import { apiErrorPayload, ErrorCode } from "../../../common/errors/api-error";
import { ColorCreateDto } from "./dto/color-create.dto";
import { SizeCreateDto } from "./dto/size-create.dto";
import { ColorPatchDto, SizePatchDto } from "./dto/option-patch.dto";
import type { ProductRequester } from "../catalog/products.service";

const DEFAULT_COLOR_GROUP_NAME = "Màu chuẩn";

// The color code belongs to the catalog and stays stable when variants change.
async function generateColorSuffix(tx: Prisma.TransactionClient, name: string) {
  const base = name.normalize("NFD").toUpperCase()
    .replace(/Đ/g, "D").replace(/[^A-Z0-9]/g, "").slice(0, 10) || "MAU";
  const existing = await tx.color.findMany({
    where: { skuSuffix: { startsWith: base.slice(0, 6) } },
    select: { skuSuffix: true },
  });
  const used = new Set(existing.map((color) => color.skuSuffix.toUpperCase()));
  if (!used.has(base)) return base;
  for (let n = 2; n <= 9999; n++) {
    const digits = String(n);
    const suffix = base.slice(0, 10 - digits.length) + digits;
    if (!used.has(suffix)) return suffix;
  }
  throw new ConflictException(apiErrorPayload(ErrorCode.CONFLICT, "Không còn mã màu khả dụng."));
}

@Injectable()
export class ProductOptionsService {
  private assertOptionRole(requester: ProductRequester, adminOnly: boolean) {
    if (
      requester.role !== UserRole.ADMIN &&
      (adminOnly || requester.role !== UserRole.STAFF)
    ) {
      throw new ForbiddenException(apiErrorPayload(ErrorCode.FORBIDDEN));
    }
  }

  private optionId(kind: "color" | "size", id: string): number | string {
    if (kind === "color") {
      if (!/^[1-9][0-9]*$/.test(id) || Number(id) > 2147483647)
        throw this.badRequest("ID màu không hợp lệ.");
      return Number(id);
    }
    if (!/^[A-Za-z0-9]{1,10}$/.test(id))
      throw this.badRequest("Mã size không hợp lệ.");
    return id.toUpperCase();
  }

  private handleOptionError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002")
        throw this.conflict("Tên, mã hoặc hậu tố SKU đã tồn tại.");
      if (error.code === "P2003" || error.code === "P2014")
        throw this.conflict("Dữ liệu đang được sử dụng, không thể xóa.");
      if (error.code === "P2034")
        throw this.conflict("Dữ liệu vừa thay đổi. Vui lòng thử lại.");
      if (error.code === "P2025")
        throw new NotFoundException(apiErrorPayload(ErrorCode.NOT_FOUND));
    }
    throw error;
  }

  async updateColor(
    id: string,
    dto: ColorPatchDto,
    requester: ProductRequester,
  ) {
    this.assertOptionRole(requester, true);
    const colorId = this.optionId("color", id) as number;
    if (!Object.values(dto).some((value) => value !== undefined))
      throw this.badRequest("Chưa có thông tin cần cập nhật.");
    if (
      dto.name !== undefined &&
      (typeof dto.name !== "string" || !dto.name.trim())
    )
      throw this.badRequest("Tên màu không được để trống.");
    if (
      dto.skuSuffix !== undefined &&
      (typeof dto.skuSuffix !== "string" ||
        !/^[A-Za-z0-9]{1,10}$/.test(dto.skuSuffix))
    )
      throw this.badRequest("Hậu tố SKU không hợp lệ.");
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const before = await tx.color.findUnique({
            where: { id: colorId },
            include: { _count: { select: { variants: true } } },
          });
          if (!before)
            throw new NotFoundException(
              apiErrorPayload(ErrorCode.NOT_FOUND, "Không tìm thấy màu."),
            );
          const suffix = dto.skuSuffix?.toUpperCase();
          if (
            suffix &&
            suffix !== before.skuSuffix &&
            before._count.variants > 0
          )
            throw this.conflict(
              "Màu đang có biến thể. Không thể thay đổi hậu tố SKU.",
            );
          const after = await tx.color.update({
            where: { id: colorId },
            data: {
              ...(dto.name !== undefined && { name: dto.name.trim() }),
              ...(suffix !== undefined && { skuSuffix: suffix }),
              ...(dto.hex !== undefined && {
                hex: dto.hex?.toUpperCase() ?? null,
              }),
              version: { increment: 1 },
            },
          });
          await tx.auditLog.create({
            data: {
              actorId: Number(requester.id),
              action: "COLOR_UPDATE",
              entityType: "Color",
              entityId: id,
              before,
              after,
            },
          });
          return {
            id: String(after.id),
            name: after.name,
            skuSuffix: after.skuSuffix,
            hex: after.hex,
            groupId: String(after.groupId),
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.handleOptionError(error);
    }
  }

  async updateSize(
    code: string,
    dto: SizePatchDto,
    requester: ProductRequester,
  ) {
    this.assertOptionRole(requester, false);
    const sizeCode = this.optionId("size", code) as string;
    if (dto.name === undefined && dto.skuSuffix === undefined)
      throw this.badRequest("Chưa có thông tin cần cập nhật.");
    if (
      dto.name !== undefined &&
      (typeof dto.name !== "string" || !dto.name.trim())
    )
      throw this.badRequest("Tên size không được để trống.");
    if (
      dto.skuSuffix !== undefined &&
      (typeof dto.skuSuffix !== "string" ||
        !/^[A-Za-z0-9]{1,10}$/.test(dto.skuSuffix))
    )
      throw this.badRequest("Hậu tố SKU không hợp lệ.");
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const before = await tx.size.findUnique({
            where: { code: sizeCode },
            include: { _count: { select: { variants: true } } },
          });
          if (!before)
            throw new NotFoundException(
              apiErrorPayload(ErrorCode.NOT_FOUND, "Không tìm thấy size."),
            );
          const suffix = dto.skuSuffix?.toUpperCase();
          if (
            suffix &&
            suffix !== before.skuSuffix &&
            before._count.variants > 0
          )
            throw this.conflict(
              "Size đang có biến thể. Không thể thay đổi hậu tố SKU.",
            );
          const after = await tx.size.update({
            where: { code: sizeCode },
            data: {
              ...(dto.name !== undefined && { name: dto.name.trim() }),
              ...(suffix !== undefined && { skuSuffix: suffix }),
            },
          });
          await tx.auditLog.create({
            data: {
              actorId: Number(requester.id),
              action: "SIZE_UPDATE",
              entityType: "Size",
              entityId: sizeCode,
              before,
              after,
            },
          });
          return {
            code: after.code,
            label: after.name,
            skuSuffix: after.skuSuffix,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.handleOptionError(error);
    }
  }

  async removeOption(
    kind: "color" | "size",
    id: string,
    requester: ProductRequester,
  ) {
    this.assertOptionRole(requester, true);
    const parsed = this.optionId(kind, id);
    try {
      await this.prisma.$transaction(
        async (tx) => {
          if (kind === "color") {
            const before = await tx.color.findUnique({
              where: { id: parsed as number },
              include: { _count: { select: { variants: true, images: true } } },
            });
            if (!before)
              throw new NotFoundException(
                apiErrorPayload(ErrorCode.NOT_FOUND, "Không tìm thấy màu."),
              );
            if (before._count.variants || before._count.images)
              throw this.conflict(
                "Không thể xóa màu đang được biến thể hoặc ảnh sản phẩm sử dụng.",
              );
            await tx.color.delete({ where: { id: parsed as number } });
            await tx.auditLog.create({
              data: {
                actorId: Number(requester.id),
                action: "COLOR_DELETE",
                entityType: "Color",
                entityId: id,
                before,
              },
            });
          } else {
            const before = await tx.size.findUnique({
              where: { code: parsed as string },
              include: {
                _count: { select: { variants: true, chartRows: true } },
              },
            });
            if (!before)
              throw new NotFoundException(
                apiErrorPayload(ErrorCode.NOT_FOUND, "Không tìm thấy size."),
              );
            if (before._count.variants || before._count.chartRows)
              throw this.conflict(
                "Không thể xóa size đang được biến thể hoặc bảng hướng dẫn size sử dụng.",
              );
            await tx.size.delete({ where: { code: parsed as string } });
            await tx.auditLog.create({
              data: {
                actorId: Number(requester.id),
                action: "SIZE_DELETE",
                entityType: "Size",
                entityId: parsed as string,
                before,
              },
            });
          }
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.handleOptionError(error);
    }
  }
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

  async createColor(
    dto: ColorCreateDto,
    idempotencyKey: string,
    requester: ProductRequester,
  ) {
    if (requester.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        apiErrorPayload(ErrorCode.FORBIDDEN, "Chỉ ADMIN được tạo màu chuẩn."),
      );
    }

    const name = dto.name.trim();
    const skuSuffix = dto.skuSuffix?.trim().toUpperCase();
    const hex = dto.hex?.trim().toUpperCase() ?? null;
    const actorId = Number(requester.id);

    if (!name || name.length > 60) {
      throw this.badRequest("Tên màu phải có từ 1 đến 60 ký tự.");
    }

    if (skuSuffix !== undefined && !/^[A-Z0-9]{1,10}$/.test(skuSuffix)) {
      throw this.badRequest(
        "Hậu tố SKU chỉ được chứa 1–10 chữ cái ASCII hoặc chữ số.",
      );
    }

    if (hex !== null && !/^#[0-9A-F]{6}$/.test(hex)) {
      throw this.badRequest("Mã màu phải có định dạng HEX #RRGGBB.");
    }

    if (!Number.isSafeInteger(actorId) || actorId < 1 || actorId > 2147483647) {
      throw this.badRequest("ID tài khoản không hợp lệ.");
    }

    try {
      return await this.idempotency.execute(
        String(actorId),
        idempotencyKey,
        "admin.colors.create",
        async (tx) => {
          const group = await tx.colorGroup.upsert({
            where: { name: DEFAULT_COLOR_GROUP_NAME },
            update: { name: DEFAULT_COLOR_GROUP_NAME },
            create: { name: DEFAULT_COLOR_GROUP_NAME },
            select: { id: true },
          });

          const color = await tx.color.create({
            data: {
              name,
              skuSuffix: skuSuffix ?? await generateColorSuffix(tx, name),
              hex,
              groupId: group.id,
            },
            select: {
              id: true,
              name: true,
              skuSuffix: true,
              hex: true,
              groupId: true,
            },
          });

          const response = {
            id: String(color.id),
            name: color.name,
            skuSuffix: color.skuSuffix,
            hex: color.hex,
            groupId: String(color.groupId),
          };

          await tx.auditLog.create({
            data: {
              actorId,
              action: "COLOR_CREATE",
              entityType: "Color",
              entityId: String(color.id),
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
          skuSuffix,
          hex,
          groupName: DEFAULT_COLOR_GROUP_NAME,
        }),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw this.conflict("Tên màu hoặc hậu tố SKU đã tồn tại.");
      }

      throw error;
    }
  }

  private parsePageLimit(rawPage?: string, rawLimit?: string) {
    const parse = (
      value: string | undefined,
      field: string,
      fallback: number,
    ): number => {
      if (value === undefined) {
        return fallback;
      }

      if (!/^[1-9][0-9]*$/.test(value)) {
        throw this.badRequest(`${field} phải là số nguyên dương.`);
      }

      const result = Number(value);

      if (!Number.isSafeInteger(result)) {
        throw this.badRequest(`${field} vượt quá phạm vi hỗ trợ.`);
      }

      return result;
    };

    const page = parse(rawPage, "page", 1);
    const limit = parse(rawLimit, "limit", 20);

    if (limit > 100) {
      throw this.badRequest("limit không được lớn hơn 100.");
    }

    const skip = (page - 1) * limit;

    if (!Number.isSafeInteger(skip)) {
      throw this.badRequest("page vượt quá phạm vi hỗ trợ.");
    }

    return { page, limit, skip };
  }

  // ==========================================
  // GET /api/v1/admin/colors
  // ==========================================

  async listColors(page?: string, limit?: string) {
    const pagination = this.parsePageLimit(page, limit);

    const where: Prisma.ColorWhereInput = {};

    const [items, total] = await Promise.all([
      this.prisma.color.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ name: Prisma.SortOrder.asc }, { id: Prisma.SortOrder.asc }],
        select: {
          id: true,
          name: true,
          skuSuffix: true,
          hex: true,
          groupId: true,
        },
      }),

      this.prisma.color.count({ where }),
    ]);

    return {
      items: items.map((color) => ({
        id: String(color.id),
        name: color.name,
        skuSuffix: color.skuSuffix,
        hex: color.hex,
        groupId: String(color.groupId),
      })),
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
      },
    };
  }

  // ==========================================
  // GET /api/v1/admin/sizes
  // ==========================================

  async listSizes(page?: string, limit?: string) {
    const pagination = this.parsePageLimit(page, limit);

    const where: Prisma.SizeWhereInput = {};

    const [items, total] = await Promise.all([
      this.prisma.size.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [
          { sortOrder: Prisma.SortOrder.asc },
          { code: Prisma.SortOrder.asc },
        ],
        select: {
          code: true,
          name: true,
          skuSuffix: true,
        },
      }),

      this.prisma.size.count({ where }),
    ]);

    return {
      items: items.map((size) => ({
        code: size.code,
        label: size.name,
        skuSuffix: size.skuSuffix,
      })),
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
      },
    };
  }

  async createSize(
    dto: SizeCreateDto,
    idempotencyKey: string,
    requester: ProductRequester,
  ) {
    if (
      requester.role !== UserRole.ADMIN &&
      requester.role !== UserRole.STAFF
    ) {
      throw new ForbiddenException(
        apiErrorPayload(
          ErrorCode.FORBIDDEN,
          "Chỉ ADMIN hoặc STAFF được tạo size.",
        ),
      );
    }

    const code = dto.code.trim().toUpperCase();
    const name = dto.name.trim();
    const skuSuffix = dto.skuSuffix?.trim().toUpperCase() ?? code;
    const actorId = Number(requester.id);

    if (!/^[A-Z0-9]{1,10}$/.test(code)) {
      throw this.badRequest(
        "Mã size chỉ được chứa 1–10 chữ cái ASCII hoặc chữ số.",
      );
    }
    if (!name || name.length > 60) {
      throw this.badRequest("Tên size phải có từ 1 đến 60 ký tự.");
    }
    if (!/^[A-Z0-9]{1,10}$/.test(skuSuffix)) {
      throw this.badRequest(
        "Hậu tố SKU chỉ được chứa 1–10 chữ cái ASCII hoặc chữ số.",
      );
    }
    if (!Number.isSafeInteger(actorId) || actorId < 1 || actorId > 2147483647) {
      throw this.badRequest("ID tài khoản không hợp lệ.");
    }

    try {
      return await this.idempotency.execute(
        String(actorId),
        idempotencyKey,
        "admin.sizes.create",
        async (tx) => {
          const maxSortOrder = await tx.size.aggregate({
            _max: { sortOrder: true },
          });
          const sortOrder = (maxSortOrder._max.sortOrder ?? -1) + 1;
          if (!Number.isSafeInteger(sortOrder) || sortOrder > 2147483647) {
            throw this.badRequest(
              "Không thể xác định thứ tự hiển thị cho size mới.",
            );
          }

          const size = await tx.size.create({
            data: { code, name, skuSuffix, sortOrder },
            select: { code: true, name: true, skuSuffix: true },
          });
          const response = {
            code: size.code,
            label: size.name,
            skuSuffix: size.skuSuffix,
          };

          await tx.auditLog.create({
            data: {
              actorId,
              action: "SIZE_CREATE",
              entityType: "Size",
              entityId: size.code,
              after: response as unknown as Prisma.JsonObject,
            },
          });

          return {
            statusCode: 201,
            data: response as unknown as Prisma.JsonObject,
          };
        },
        hashIdempotencyRequest({ code, name, skuSuffix }),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw this.conflict("Mã size hoặc hậu tố SKU đã tồn tại.");
      }
      throw error;
    }
  }
}
