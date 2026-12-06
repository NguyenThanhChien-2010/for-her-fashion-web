import { Module } from '@nestjs/common';

import { EmailNotificationHistoryService } from './email/email-notification-history.service';
import { EmailNotificationsController } from './email/email-notifications.controller';
import { AdminNotificationListener } from './in-app/admin-notification.listener';
import { AdminNotificationsController } from './in-app/admin-notifications.controller';
import { AdminNotificationsService } from './in-app/admin-notifications.service';
import { NotificationTemplatesController } from './templates/notification-templates.controller';
import { NotificationTemplatesService } from './templates/notification-templates.service';

@Module({
  controllers: [
    AdminNotificationsController,
    EmailNotificationsController,
    NotificationTemplatesController,
  ],
  providers: [
    AdminNotificationsService,
    AdminNotificationListener,
    EmailNotificationHistoryService,
    NotificationTemplatesService,
  ],
  exports: [AdminNotificationsService, NotificationTemplatesService],
})
export class NotificationsModule {}
