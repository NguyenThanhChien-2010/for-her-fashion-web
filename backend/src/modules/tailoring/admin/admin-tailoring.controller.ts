import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { UserRole } from "@prisma/client";

import {
  AuthenticatedUser,
  CurrentUser,
} from "../../../common/decorators/current-user.decorator";
import { IdempotencyKey } from "../../../common/decorators/idempotency-key.decorator";
import { Roles } from "../../../common/decorators/roles.decorator";
import {
  TailoringLinkDto,
  AdminTailoringListQueryDto,
  TailoringListQueryDto,
  TailoringRequestParamsDto,
  TailoringUpdateDto,
} from "../shared/dto/tailoring.dto";
import { TailoringService } from "../services/tailoring.service";

@ApiTags("M12")
@ApiBearerAuth()
@Controller("admin/tailoring-requests")
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class AdminTailoringController {
  constructor(private readonly tailoring: TailoringService) {}

  @Get()
  @ApiOperation({ summary: "Danh sách yêu cầu đặt may" })
  list(@Query() query: AdminTailoringListQueryDto) {
    return this.tailoring.listAdmin(query);
  }

  @Get(":requestId")
  @ApiOperation({ summary: "Chi tiết tư vấn đặt may" })
  get(@Param() params: TailoringRequestParamsDto) {
    return this.tailoring.getAdmin(params.requestId);
  }

  @Patch(":requestId")
  @ApiOperation({ summary: "Cập nhật kết quả tư vấn đặt may" })
  update(
    @Param() params: TailoringRequestParamsDto,
    @Body() dto: TailoringUpdateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tailoring.update(params.requestId, dto, user);
  }

  @Get(":requestId/history")
  @ApiOperation({ summary: "Lịch sử xử lý tư vấn đặt may" })
  history(
    @Param() params: TailoringRequestParamsDto,
    @Query() query: TailoringListQueryDto,
  ) {
    return this.tailoring.history(params.requestId, query);
  }

  @Post(":requestId/kiot-order-links")
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: "Liên kết đơn chính thức đã xác minh" })
  linkKiotOrder(
    @Param() params: TailoringRequestParamsDto,
    @Body() dto: TailoringLinkDto,
    @IdempotencyKey() key: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tailoring.linkKiotOrder(params.requestId, dto, key, user);
  }
}
