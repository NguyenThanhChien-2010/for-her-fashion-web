import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { UserRole } from "@prisma/client";

import { CurrentUser } from "../../../../common/decorators/current-user.decorator";
import { IdempotencyKey } from "../../../../common/decorators/idempotency-key.decorator";
import { Roles } from "../../../../common/decorators/roles.decorator";

import { ProductsService } from "../services/products.service";
import type { ProductRequester } from "../../shared/types/product.types";
import { ProductCreateDto } from "../dto/product-create.dto";
import { ProductPatchDto } from "../dto/product-patch.dto";
import { ProductKiotVietSyncRequestDto } from "../../integrations/kiotviet/dto/product-kiotviet-sync-request.dto";
import { ProductKiotVietSyncEnvelopeDto } from "../../integrations/kiotviet/dto/product-kiotviet-sync-response.dto";
import { ProductKiotVietSyncService } from "../../integrations/kiotviet/services/product-kiotviet-sync.service";

@ApiTags("M02")
@ApiBearerAuth()
@Controller("admin/products")
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class AdminProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly productKiotVietSync: ProductKiotVietSyncService,
  ) {}

  // ==========================================
  // GET /api/v1/admin/products
  // ==========================================

  @Get()
  @ApiOperation({
    summary: "Danh sách sản phẩm quản trị",
  })
  @ApiOkResponse({
    description: "Danh sách sản phẩm có phân trang.",
  })
  list(
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("search") search?: string,
    @Query("categoryId") categoryId?: string,
    @Query("status") status?: string,
    @Query("stock") stock?: string,
  ) {
    return this.productsService.listAdmin(
      page === undefined ? 1 : Number(page),
      limit === undefined ? 20 : Number(limit),
      { search, categoryId, status, stock },
    );
  }

  @Get(":productId")
  @ApiOperation({ summary: "Chi tiết sản phẩm quản trị" })
  @ApiOkResponse({ description: "Chi tiết sản phẩm và toàn bộ biến thể." })
  findOne(@Param("productId") productId: string) {
    return this.productsService.findAdminOne(productId);
  }

  // ==========================================
  // POST /api/v1/admin/products
  // ==========================================

  @Post()
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Tạo sản phẩm",
  })
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
  })
  @ApiBody({
    type: ProductCreateDto,
  })
  @ApiCreatedResponse({
    description: "Tạo sản phẩm thành công.",
  })
  create(
    @Body() dto: ProductCreateDto,
    @IdempotencyKey() idempotencyKey: string,
    @CurrentUser() requester: ProductRequester,
  ) {
    return this.productsService.create(dto, idempotencyKey, requester);
  }

  @Post(":productId/kiotviet-sync")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Đồng bộ các biến thể sản phẩm lên KiotViet",
    description:
      "Tạo SKU chưa có và cập nhật SKU đã tồn tại trên KiotViet; không đồng bộ tồn kho từ website.",
  })
  @ApiOkResponse({
    description: "Đồng bộ sản phẩm với KiotViet thành công.",
    type: ProductKiotVietSyncEnvelopeDto,
  })
  @ApiBody({
    type: ProductKiotVietSyncRequestDto,
    required: false,
  })
  @ApiParam({
    name: "productId",
    description: "ID sản phẩm nội bộ.",
    example: "123",
  })
  syncKiotViet(
    @Param("productId") productId: string,
    @Body() dto: ProductKiotVietSyncRequestDto,
  ) {
    return this.productKiotVietSync.sync(productId, dto);
  }

  // ==========================================
  // PATCH /api/v1/admin/products/:productId
  // ==========================================

  @Patch(":productId")
  @ApiOperation({
    summary: "Cập nhật sản phẩm theo quyền",
  })
  @ApiBody({
    type: ProductPatchDto,
  })
  @ApiOkResponse({
    description: "Cập nhật sản phẩm thành công.",
  })
  update(
    @Param("productId") productId: string,
    @Body() dto: ProductPatchDto,
    @CurrentUser() requester: ProductRequester,
  ) {
    return this.productsService.update(productId, dto, requester);
  }

  // ==========================================
  // DELETE /api/v1/admin/products/:productId
  // ==========================================

  @Delete(":productId")
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Xóa sản phẩm chưa có tham chiếu",
  })
  @ApiHeader({
    name: "If-Match",
    required: true,
    description: 'Version sản phẩm dạng chuỗi có dấu ngoặc kép, ví dụ: "1"',
    example: '"1"',
  })
  @ApiNoContentResponse({
    description: "Xóa thành công, không có response body.",
  })
  async remove(
    @Param("productId") productId: string,
    @Headers("if-match") ifMatch: string | undefined,
    @CurrentUser() requester: ProductRequester,
  ): Promise<void> {
    await this.productsService.remove(productId, ifMatch, requester);
  }
}
