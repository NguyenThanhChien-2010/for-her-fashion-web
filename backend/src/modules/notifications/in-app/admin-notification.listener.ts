import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

import {
  ADMIN_NOTIFICATION_EVENT,
  AdminNotificationEvent,
} from './admin-notification.event';
import { AdminNotificationsService } from './admin-notifications.service';

@Injectable()
export class AdminNotificationListener {
  constructor(private readonly notifications: AdminNotificationsService) {}

  @OnEvent(ADMIN_NOTIFICATION_EVENT)
  async handle(event: AdminNotificationEvent): Promise<void> {
    await this.notifications.publish(event);
  }
}
