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
import { ReturnCreateDto, ReturnListQueryDto } from "../dto/return.dto";
import { ReturnsService } from "../services/returns.service";

@ApiTags("M11")
@ApiBearerAuth()
@Controller("me/returns")
@Roles(UserRole.CUSTOMER)
export class CustomerReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Tạo yêu cầu đổi trả" })
  create(
    @Body() dto: ReturnCreateDto,
    @IdempotencyKey() key: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.returns.create(dto, key, user);
  }

  @Get()
  @ApiOperation({ summary: "Yêu cầu đổi trả của tôi" })
  list(
    @Query() query: ReturnListQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.returns.listMine(user.id, query);
  }

  @Get(":returnId")
  @ApiOperation({ summary: "Chi tiết đổi trả và hoàn liên quan" })
  get(
    @Param("returnId") returnId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.returns.getMine(returnId, user.id);
  }
}
