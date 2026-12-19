import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { OrderKiotVietStatusModule } from "../orders/lifecycle/order-kiotviet-status.module";

import { AdminSyncJobsController } from "./admin/admin-sync-jobs.controller";
import { KiotVietSyncJobsService } from "./admin/kiotviet-sync-jobs.service";
import { KiotVietCatalogModule } from "./catalog/kiotviet-catalog.module";
import { KiotVietClientModule } from "./client/kiotviet-client.module";
import { KiotVietOrderService } from "./orders/kiotviet-order.service";
import { KiotVietOutboxService } from "./sync/kiotviet-outbox.service";
import { KiotVietSyncLogService } from "./sync/kiotviet-sync-log.service";
import { KiotVietWorkerService } from "./sync/kiotviet-worker.service";
import { KiotVietInventorySyncService } from "./sync/kiotviet-inventory-sync.service";

@Module({
  imports: [
    ConfigModule,
    KiotVietClientModule,
    KiotVietCatalogModule,
    OrderKiotVietStatusModule,
  ],
  controllers: [AdminSyncJobsController],
  providers: [
    KiotVietOrderService,
    KiotVietSyncLogService,
    KiotVietOutboxService,
    KiotVietWorkerService,
    KiotVietInventorySyncService,
    KiotVietSyncJobsService,
  ],
  exports: [KiotVietCatalogModule, KiotVietOrderService, KiotVietOutboxService],
})
export class KiotVietModule {}
