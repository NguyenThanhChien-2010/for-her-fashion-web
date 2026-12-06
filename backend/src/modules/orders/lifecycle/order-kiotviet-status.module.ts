import { Module } from "@nestjs/common";

import { OrderDeliveryReceiptService } from "./order-delivery-receipt.service";
import { OrderDeliveryReturnService } from "./order-delivery-return.service";
import { OrderKiotVietStatusService } from "./order-kiotviet-status.service";
import { OrderLifecycleHistoryService } from "./order-lifecycle-history.service";
import { OrderLifecycleKiotVietSourceService } from "./order-lifecycle-kiotviet-source.service";
import { OrderLifecycleOutboxService } from "./order-lifecycle-outbox.service";
import { OrderLifecyclePersistenceService } from "./order-lifecycle-persistence.service";

@Module({
  providers: [
    OrderKiotVietStatusService,
    OrderDeliveryReceiptService,
    OrderDeliveryReturnService,
    OrderLifecycleHistoryService,
    OrderLifecycleKiotVietSourceService,
    OrderLifecycleOutboxService,
    OrderLifecyclePersistenceService,
  ],
  exports: [OrderKiotVietStatusService],
})
export class OrderKiotVietStatusModule {}
