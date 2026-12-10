import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { KiotVietClient } from "./kiotviet-client.service";
import { KiotVietTokenService } from "./kiotviet-token.service";

@Module({
  imports: [ConfigModule],
  providers: [KiotVietTokenService, KiotVietClient],
  exports: [KiotVietClient],
})
export class KiotVietClientModule {}
