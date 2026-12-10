import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";

import { Public } from "../../common/decorators/public.decorator";
import { MomoIpnDto } from "./dto/momo-payment.dto";
import { MomoPaymentService } from "./momo/momo-payment.service";

@Controller("integrations/momo")
export class MomoIpnController {
  constructor(private readonly payments: MomoPaymentService) {}

  @Public()
  @Post("ipn")
  @HttpCode(HttpStatus.NO_CONTENT)
  async receive(@Body() input: MomoIpnDto): Promise<void> {
    await this.payments.processIpn(input);
  }
}
