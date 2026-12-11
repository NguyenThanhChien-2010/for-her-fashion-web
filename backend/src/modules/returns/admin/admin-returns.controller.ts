import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { UserRole } from "@prisma/client";

import {
  CurrentUser,
  AuthenticatedUser,
} from "../../../common/decorators/current-user.decorator";
import { IdempotencyKey } from "../../../common/decorators/idempotency-key.decorator";
import { Roles } from "../../../common/decorators/roles.decorator";
import {
  AdminReturnQueryDto,
  ExchangeLinkDto,
  ReturnApproveDto,
  ReturnListQueryDto,
  ReturnReceiptDto,
  VersionActionDto,
} from "../dto/return.dto";
import { ReturnsService } from "../services/returns.service";

@ApiTags("M11")
@ApiBearerAuth()
@Controller("admin/returns")
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class AdminReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get()
  @ApiOperation({ summary: "Danh sách yêu cầu đổi trả" })
  list(@Query() query: AdminReturnQueryDto) {
    return this.returns.listAdmin(query);
  }

  @Get(":returnId")
  @ApiOperation({ summary: "Chi tiết yêu cầu đổi trả" })
  get(@Param("returnId") returnId: string) {
    return this.returns.getAdmin(returnId);
  }

  @Get(":returnId/history")
  @ApiOperation({ summary: "Lịch sử xử lý yêu cầu đổi trả" })
  history(
    @Param("returnId") returnId: string,
    @Query() query: ReturnListQueryDto,
  ) {
    return this.returns.history(returnId, query);
  }

  @Post(":returnId/approve")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Duyệt số lượng từng dòng" })
  approve(
    @Param("returnId") returnId: string,
    @Body() dto: ReturnApproveDto,
    @IdempotencyKey() key: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.returns.approve(returnId, dto, key, user);
  }

  @Post(":returnId/reject")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Từ chối và giải phóng lượng giữ" })
  reject(
    @Param("returnId") returnId: string,
    @Body() dto: VersionActionDto,
    @IdempotencyKey() key: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.returns.reject(returnId, dto, key, user);
  }

  @Post(":returnId/receipts")
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: "Ghi thực nhận và phân loại theo SKU" })
  receipt(
    @Param("returnId") returnId: string,
    @Body() dto: ReturnReceiptDto,
    @IdempotencyKey() key: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.returns.recordReceipt(returnId, dto, key, user);
  }

  @Post(":returnId/exchange-order-links")
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: "Liên kết đơn đổi tại KiotViet" })
  exchangeLink(
    @Param("returnId") returnId: string,
    @Body() dto: ExchangeLinkDto,
    @IdempotencyKey() key: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.returns.linkExchange(returnId, dto, key, user);
  }
}
