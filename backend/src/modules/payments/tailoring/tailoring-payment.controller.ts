import { Body, Controller, Get, Param, ParseIntPipe, Post, Req } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import type { Request } from "express";
import { CurrentUser, type AuthenticatedUser } from "../../../common/decorators/current-user.decorator";
import { IdempotencyKey } from "../../../common/decorators/idempotency-key.decorator";
import { Roles } from "../../../common/decorators/roles.decorator";
import { TailoringPaymentService, TailoringPaymentDto, TailoringPlanDto } from "./tailoring-payment.service";

@Controller("me/tailoring-requests")
@Roles(UserRole.CUSTOMER)
export class TailoringPaymentController {
  constructor(private readonly payments: TailoringPaymentService) {}

  @Get("payments/methods")
  methods() {
    return this.payments.methods();
  }

  @Post(":requestId/vnpay-mock-confirm")
  confirmDemo(
    @CurrentUser() user: AuthenticatedUser,
    @Param("requestId", ParseIntPipe) requestId: number,
    @IdempotencyKey() key: string,
    @Body() input: TailoringPlanDto,
  ) {
    return this.payments.confirmDemo(user.id, requestId, key, input);
  }

  @Post(":requestId/payment-attempts")
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param("requestId", ParseIntPipe) requestId: number,
    @IdempotencyKey() key: string,
    @Body() input: TailoringPaymentDto,
    @Req() req: Request,
  ) {
    return this.payments.create(user.id, requestId, key, input, req.ip ?? "");
  }
}
