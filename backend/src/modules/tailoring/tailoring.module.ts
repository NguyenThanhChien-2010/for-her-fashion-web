import { Module } from "@nestjs/common";

import { KiotVietClientModule } from "../kiotviet/client/kiotviet-client.module";
import { AdminTailoringController } from "./admin/admin-tailoring.controller";
import { CustomerTailoringController } from "./customer/customer-tailoring.controller";
import { TailoringService } from "./services/tailoring.service";
import { TailoringPriceController } from "./pricing/tailoring-price.controller";
import { TailoringVideoController } from "./video/tailoring-video.controller";

@Module({
  imports: [KiotVietClientModule],
  controllers: [CustomerTailoringController, AdminTailoringController, TailoringPriceController, TailoringVideoController],
  providers: [TailoringService],
  exports: [TailoringService],
})
export class TailoringModule {}
