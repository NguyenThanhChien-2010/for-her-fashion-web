import { Module } from "@nestjs/common";

import { OrdersModule } from "../orders/orders.module";
import { CustomerPaymentsController } from "./customer-payments.controller";
import { MomoIpnController } from "./momo-ipn.controller";
import { MomoGatewayClient } from "./momo/momo-gateway.client";
import { MomoPaymentService } from "./momo/momo-payment.service";
import { MomoSignatureService } from "./momo/momo-signature.service";
import { VnpayCallbackController } from "./vnpay-callback.controller";
import { VnpayGatewayClient } from "./vnpay/vnpay-gateway.client";
import { VnpayPaymentService } from "./vnpay/vnpay-payment.service";
import { VnpaySignatureService } from "./vnpay/vnpay-signature.service";

@Module({
  imports: [OrdersModule],
  controllers: [
    CustomerPaymentsController,
    MomoIpnController,
    VnpayCallbackController,
  ],
  providers: [
    MomoSignatureService,
    MomoGatewayClient,
    MomoPaymentService,
    VnpaySignatureService,
    VnpayGatewayClient,
    VnpayPaymentService,
  ],
})
export class PaymentsModule {}
