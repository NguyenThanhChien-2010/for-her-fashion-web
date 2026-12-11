import { Module } from "@nestjs/common";

import { KiotVietClientModule } from "../kiotviet/client/kiotviet-client.module";
import { AdminTailoringController } from "./admin/admin-tailoring.controller";
import { CustomerTailoringController } from "./customer/customer-tailoring.controller";
import { TailoringService } from "./services/tailoring.service";

@Module({
  imports: [KiotVietClientModule],
  controllers: [CustomerTailoringController, AdminTailoringController],
  providers: [TailoringService],
  exports: [TailoringService],
})
export class TailoringModule {}
