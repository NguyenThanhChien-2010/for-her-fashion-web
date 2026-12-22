import { Module } from '@nestjs/common';

import { AdminNotificationListener } from './in-app/admin-notification.listener';
import { AdminNotificationsController } from './in-app/admin-notifications.controller';
import { AdminNotificationsService } from './in-app/admin-notifications.service';

@Module({
  controllers: [AdminNotificationsController],
  providers: [AdminNotificationsService, AdminNotificationListener],
  exports: [AdminNotificationsService],
})
export class NotificationsModule {}
