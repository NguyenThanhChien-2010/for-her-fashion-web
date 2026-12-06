import { AdminNotificationSeverity, AdminNotificationType, Prisma } from '@prisma/client';

export const ADMIN_NOTIFICATION_EVENT = 'admin.notification';

export interface AdminNotificationEvent {
  type: AdminNotificationType;
  severity?: AdminNotificationSeverity;
  title: string;
  message: string;
  refType?: string;
  refId?: string;
  actionUrl?: string;
  metadata?: Prisma.InputJsonValue;
  dedupeKey?: string;
}
