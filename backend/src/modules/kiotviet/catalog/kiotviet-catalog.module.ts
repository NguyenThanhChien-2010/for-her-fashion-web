import { Module } from "@nestjs/common";

import { KiotVietClientModule } from "../client/kiotviet-client.module";
import { KiotVietCatalogService } from "./kiotviet-catalog.service";

@Module({
  imports: [KiotVietClientModule],
  providers: [KiotVietCatalogService],
  exports: [KiotVietCatalogService],
})
export class KiotVietCatalogModule {}
