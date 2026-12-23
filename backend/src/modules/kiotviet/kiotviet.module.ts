import { InventoryModule } from "../inventory/inventory.module";
import { MembershipModule } from "../membership/membership.module";
import { CustomerRemovalService } from "./sync/customer-removal.service";
import { CustomerSyncService } from "./sync/customer-sync.service";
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
import { KiotVietOrderPoller } from "./sync/kiotviet-order-poller";
import { KiotVietInventorySyncService } from "./sync/kiotviet-inventory-sync.service";

@Module({
  imports: [
    InventoryModule,
    MembershipModule,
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
    CustomerRemovalService,
    CustomerSyncService,
    KiotVietWorkerService,
    KiotVietOrderPoller,
    KiotVietInventorySyncService,
    KiotVietSyncJobsService,
  ],
  exports: [KiotVietCatalogModule, KiotVietOrderService, KiotVietOutboxService],
})
export class KiotVietModule {}
