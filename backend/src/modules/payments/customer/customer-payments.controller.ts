import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
} from "@nestjs/common";
import { UserRole } from "@prisma/client";
import type { Request } from "express";

import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../../../common/decorators/current-user.decorator";
import { IdempotencyKey } from "../../../common/decorators/idempotency-key.decorator";
import { Roles } from "../../../common/decorators/roles.decorator";
import {
  MomoAttemptRequestDto,
  OrderPaymentParamsDto,
  SwitchToCodDto,
} from "../momo/dto/momo-payment.dto";
import { MomoPaymentService } from "../momo/momo-payment.service";
import {
  VnpayAttemptRequestDto,
  VnpayMockConfirmRequestDto,
} from "../vnpay/dto/vnpay-payment.dto";
import { VnpayPaymentService } from "../vnpay/vnpay-payment.service";

@Controller("orders")
@Roles(UserRole.CUSTOMER)
export class CustomerPaymentsController {
  constructor(
    private readonly momoPayments: MomoPaymentService,
    private readonly vnpayPayments: VnpayPaymentService,
  ) {}

  @Post(":orderId/momo-attempts")
  @HttpCode(HttpStatus.ACCEPTED)
  createMomoAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param() params: OrderPaymentParamsDto,
    @IdempotencyKey() idempotencyKey: string,
    @Body() input: MomoAttemptRequestDto | undefined,
  ) {
    return this.momoPayments.createAttempt(
      user.id,
      params.orderId,
      idempotencyKey,
      input ?? new MomoAttemptRequestDto(),
    );
  }

  @Post(":orderId/vnpay-attempts")
  @HttpCode(HttpStatus.ACCEPTED)
  createVnpayAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param() params: OrderPaymentParamsDto,
    @IdempotencyKey() idempotencyKey: string,
    @Body() input: VnpayAttemptRequestDto | undefined,
    @Req() request: Request,
  ) {
    return this.vnpayPayments.createAttempt(
      user.id,
      params.orderId,
      idempotencyKey,
      input ?? new VnpayAttemptRequestDto(),
      request.ip ?? request.socket.remoteAddress ?? "127.0.0.1",
    );
  }

  @Post(":orderId/vnpay-test-confirm")
  confirmVnpayMockPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param() params: OrderPaymentParamsDto,
    @IdempotencyKey() idempotencyKey: string,
    @Body() input: VnpayMockConfirmRequestDto,
  ) {
    return this.vnpayPayments.confirmMockPayment(
      user.id,
      params.orderId,
      idempotencyKey,
      input,
    );
  }

  @Post(":orderId/switch-to-cod")
  switchToCod(
    @CurrentUser() user: AuthenticatedUser,
    @Param() params: OrderPaymentParamsDto,
    @IdempotencyKey() idempotencyKey: string,
    @Body() input: SwitchToCodDto,
  ) {
    return this.momoPayments.switchToCod(
      user.id,
      params.orderId,
      idempotencyKey,
      input,
    );
  }
}
