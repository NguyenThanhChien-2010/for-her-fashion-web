import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";

import { Public } from "../../../common/decorators/public.decorator";
import { MomoIpnDto } from "./dto/momo-payment.dto";
import { MomoPaymentService } from "./momo-payment.service";
import { TailoringPaymentService } from "../tailoring/tailoring-payment.service";

@Controller("integrations/momo")
export class MomoIpnController {
  constructor(private readonly payments: MomoPaymentService, private readonly tailoring: TailoringPaymentService) {}

  @Public()
  @Post("ipn")
  @HttpCode(HttpStatus.NO_CONTENT)
  async receive(@Body() input: MomoIpnDto): Promise<void> {
    if (input.orderId.startsWith("TM")) return this.tailoring.momoIpn(input);
    await this.payments.processIpn(input);
  }
}
