import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AdminNotificationSeverity, AdminNotificationType } from '@prisma/client';

import { ADMIN_NOTIFICATION_EVENT } from '../../notifications/in-app/admin-notification.event';
import { CustomerRemovalService } from './customer-removal.service';
import { CustomerSyncService } from './customer-sync.service';
import { KiotVietOutboxService } from './kiotviet-outbox.service';

@Injectable()
export class KiotVietWorkerService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(KiotVietWorkerService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly config: ConfigService,
    private readonly removals: CustomerRemovalService,
    private readonly customers: CustomerSyncService,
    private readonly outbox: KiotVietOutboxService,
    private readonly events: EventEmitter2,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.get<boolean>('KIOT_ENABLED', false)) return;
    const interval = this.config.get<number>('KIOT_SYNC_INTERVAL_MS', 15_000);
    this.timer = setInterval(() => void this.tick(), interval);
    this.timer.unref();
    void this.tick();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    void this.removals.checkRemoved();
    void this.customers.processDue();
    if (this.running) return;
    this.running = true;
    try {
      await this.outbox.processDue();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'KiotViet worker failed';
      this.logger.error(
        message,
      );
      this.events.emit(ADMIN_NOTIFICATION_EVENT, {
        type: AdminNotificationType.KIOTVIET_SYNC_FAILED,
        severity: AdminNotificationSeverity.ERROR,
        title: 'Đồng bộ KiotViet thất bại',
        message: 'Tiến trình đồng bộ KiotViet gặp lỗi và cần được kiểm tra.',
        refType: 'SYNC_JOB',
        actionUrl: '/admin/sync-jobs',
        metadata: { error: message.slice(0, 300) },
      });
    } finally {
      this.running = false;
    }
  }
}
