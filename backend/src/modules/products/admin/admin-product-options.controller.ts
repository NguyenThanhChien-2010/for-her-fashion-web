import {
  applyDecorators,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Patch,
  Delete,
  Param,
} from "@nestjs/common";

import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from "@nestjs/swagger";

import { UserRole } from "@prisma/client";

import { Roles } from "../../../common/decorators/roles.decorator";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { IdempotencyKey } from "../../../common/decorators/idempotency-key.decorator";

import { ProductOptionsService } from "../options/product-options.service";
import { ColorCreateDto } from "../options/dto/color-create.dto";
import { SizeCreateDto } from "../options/dto/size-create.dto";
import { ColorPatchDto, SizePatchDto } from "../options/dto/option-patch.dto";
import type { ProductRequester } from "../catalog/products.service";

// Shared method metadata; preserve the original decorator application order.
function ApiProductOptionList(
  summary: string,
  operationId: string,
  description: string,
) {
  return applyDecorators(
    ApiOkResponse({ description }),
    ApiQuery({ name: "limit", required: false, type: Number, example: 20 }),
    ApiQuery({ name: "page", required: false, type: Number, example: 1 }),
    ApiOperation({ summary, operationId }),
    Get(),
  );
}

// ==========================================
// ADMIN COLORS
// ==========================================

@ApiTags("M02")
@ApiBearerAuth()
@Roles(UserRole.ADMIN, UserRole.STAFF)
@Controller("admin/colors")
export class AdminColorsController {
  @Patch(":colorId")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Cập nhật màu" })
  update(
    @Param("colorId") id: string,
    @Body() dto: ColorPatchDto,
    @CurrentUser() requester: ProductRequester,
  ) {
    return this.optionsService.updateColor(id, dto, requester);
  }

  @Delete(":colorId")
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Xóa màu chưa được sử dụng" })
  remove(
    @Param("colorId") id: string,
    @CurrentUser() requester: ProductRequester,
  ) {
    return this.optionsService.removeOption("color", id, requester);
  }
  constructor(private readonly optionsService: ProductOptionsService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Tạo màu chuẩn",
    operationId: "m02_post_admin_colors",
  })
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    description: "Khóa nghiệp vụ duy nhất, dài 16–128 ký tự.",
  })
  @ApiBody({ type: ColorCreateDto })
  @ApiCreatedResponse({ description: "Tạo màu thành công." })
  create(
    @Body() dto: ColorCreateDto,
    @IdempotencyKey() idempotencyKey: string,
    @CurrentUser() requester: ProductRequester,
  ) {
    return this.optionsService.createColor(dto, idempotencyKey, requester);
  }

  @ApiProductOptionList(
    "Danh mục màu và mã SKU màu",
    "m02_get_admin_colors",
    "Danh sách màu chuẩn kèm thông tin phân trang.",
  )
  list(@Query("page") page?: string, @Query("limit") limit?: string) {
    return this.optionsService.listColors(page, limit);
  }
}

// ==========================================
// ADMIN SIZES
// ==========================================

@ApiTags("M02")
@ApiBearerAuth()
@Roles(UserRole.ADMIN, UserRole.STAFF)
@Controller("admin/sizes")
export class AdminSizesController {
  @Patch(":code")
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: "Cập nhật tên size và hậu tố SKU" })
  update(
    @Param("code") code: string,
    @Body() dto: SizePatchDto,
    @CurrentUser() requester: ProductRequester,
  ) {
    return this.optionsService.updateSize(code, dto, requester);
  }

  @Delete(":code")
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Xóa size chưa được sử dụng" })
  remove(
    @Param("code") code: string,
    @CurrentUser() requester: ProductRequester,
  ) {
    return this.optionsService.removeOption("size", code, requester);
  }
  constructor(private readonly optionsService: ProductOptionsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Tạo size chuẩn",
    operationId: "m02_post_admin_sizes",
    description:
      "ADMIN và STAFF tạo mã size mới để dùng cho biến thể SKU và bảng số đo.",
  })
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    description: "Khóa nghiệp vụ duy nhất, dài 16–128 ký tự.",
  })
  @ApiBody({ type: SizeCreateDto })
  @ApiCreatedResponse({ description: "Tạo size thành công." })
  create(
    @Body() dto: SizeCreateDto,
    @IdempotencyKey() idempotencyKey: string,
    @CurrentUser() requester: ProductRequester,
  ) {
    return this.optionsService.createSize(dto, idempotencyKey, requester);
  }

  @ApiProductOptionList(
    "Danh mục size",
    "m02_get_admin_sizes",
    "Danh sách size chuẩn kèm thông tin phân trang.",
  )
  list(@Query("page") page?: string, @Query("limit") limit?: string) {
    return this.optionsService.listSizes(page, limit);
  }
}
