import { Module } from "@nestjs/common";
import { TailoringPaymentController } from "./tailoring-payment.controller";
import { TailoringPaymentService } from "./tailoring-payment.service";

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
    TailoringPaymentController,
    CustomerPaymentsController,
    MomoIpnController,
    VnpayCallbackController,
  ],
  providers: [
    TailoringPaymentService,
    MomoSignatureService,
    MomoGatewayClient,
    MomoPaymentService,
    VnpaySignatureService,
    VnpayGatewayClient,
    VnpayPaymentService,
  ],
})
export class PaymentsModule {}
