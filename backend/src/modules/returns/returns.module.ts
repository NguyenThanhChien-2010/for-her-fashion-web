import { Module } from "@nestjs/common";

import { KiotVietModule } from "../kiotviet/kiotviet.module";
import { AdminReturnsController } from "./admin/admin-returns.controller";
import { CustomerReturnsController } from "./customer/customer-returns.controller";
import { ReturnsService } from "./services/returns.service";

@Module({
  imports: [KiotVietModule],
  controllers: [CustomerReturnsController, AdminReturnsController],
  providers: [ReturnsService],
  exports: [ReturnsService],
})
export class ReturnsModule {}
