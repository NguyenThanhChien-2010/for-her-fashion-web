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
  AuthenticatedUser,
  CurrentUser,
} from "../../../common/decorators/current-user.decorator";
import { IdempotencyKey } from "../../../common/decorators/idempotency-key.decorator";
import { Roles } from "../../../common/decorators/roles.decorator";
import {
  TailoringCreateDto,
  TailoringListQueryDto,
  TailoringRequestParamsDto,
} from "../shared/dto/tailoring.dto";
import { TailoringService } from "../services/tailoring.service";

@ApiTags("M12")
@ApiBearerAuth()
@Controller("me/tailoring-requests")
@Roles(UserRole.CUSTOMER)
export class CustomerTailoringController {
  constructor(private readonly tailoring: TailoringService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Gửi yêu cầu tư vấn đặt may" })
  create(
    @Body() dto: TailoringCreateDto,
    @IdempotencyKey() key: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tailoring.create(dto, key, user);
  }

  @Get()
  @ApiOperation({ summary: "Yêu cầu đặt may của tôi" })
  list(
    @Query() query: TailoringListQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tailoring.listMine(user.id, query);
  }

  @Get(":requestId")
  @ApiOperation({ summary: "Chi tiết yêu cầu của tôi" })
  get(
    @Param() params: TailoringRequestParamsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tailoring.getMine(params.requestId, user.id);
  }
}
