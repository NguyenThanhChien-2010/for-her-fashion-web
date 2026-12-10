import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { Public } from "../../common/decorators/public.decorator";
import { RawResponse } from "../../common/decorators/raw-response.decorator";
import { VnpayPaymentService } from "./vnpay/vnpay-payment.service";

@ApiTags("M07")
@Public()
@Controller("integrations/vnpay")
export class VnpayCallbackController {
  constructor(private readonly payments: VnpayPaymentService) {}

  @Get("ipn")
  @RawResponse()
  @ApiOperation({ summary: "Nhận IPN thanh toán VNPay" })
  ipn(@Query() query: Record<string, unknown>) {
    return this.payments.processCallback(query);
  }

  @Get("return")
  @RawResponse()
  @ApiOperation({ summary: "Xử lý URL quay lại từ VNPay" })
  paymentReturn(@Query() query: Record<string, unknown>) {
    return this.payments.processCallback(query);
  }
}
