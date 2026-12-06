import {
  AdminNotificationSeverity,
  AdminNotificationType,
} from '@prisma/client';

import { AdminNotificationsService } from './admin-notifications.service';
import { NotificationReadStatus } from './dto/admin-notification-query.dto';

describe('AdminNotificationsService', () => {
  const now = new Date('2026-12-05T08:00:00.000Z');
  const row = {
    id: 1,
    type: AdminNotificationType.ORDER_CREATED,
    severity: AdminNotificationSeverity.INFO,
    title: 'Có đơn hàng mới',
    message: 'Đơn mới vừa được tạo.',
    refType: 'ORDER',
    refId: 'FH001',
    actionUrl: '/admin/orders/1',
    metadata: null,
    dedupeKey: null,
    createdAt: now,
  };

  function fixture() {
    const tx = {
      adminNotification: {
        findMany: jest.fn(),
      },
      adminNotificationRead: {
        createMany: jest.fn(),
      },
    };
    const prisma = {
      adminNotification: {
        findMany: jest.fn().mockResolvedValue([{ ...row, reads: [] }]),
        findUnique: jest.fn().mockResolvedValue(row),
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn().mockResolvedValue(row),
      },
      adminNotificationRead: {
        upsert: jest.fn().mockResolvedValue({ notificationId: 1, userId: 9, readAt: now }),
      },
      $transaction: jest.fn((input: unknown) => {
        if (Array.isArray(input)) return Promise.all(input);
        return (input as (client: typeof tx) => unknown)(tx);
      }),
    };
    return { service: new AdminNotificationsService(prisma as never), prisma, tx };
  }

  it('returns notifications with a read state scoped to the current admin', async () => {
    const { service, prisma } = fixture();
    const result = await service.list(9, {
      page: 1,
      limit: 20,
      readStatus: NotificationReadStatus.UNREAD,
    });

    expect(result.items[0]).toMatchObject({ id: '1', isRead: false, readAt: null });
    expect(prisma.adminNotification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { reads: { none: { userId: 9 } } } }),
    );
  });

  it('returns the unread badge count for the current admin', async () => {
    const { service, prisma } = fixture();
    await expect(service.unreadCount(9)).resolves.toEqual({ count: 1 });
    expect(prisma.adminNotification.count).toHaveBeenCalledWith({
      where: { reads: { none: { userId: 9 } } },
    });
  });

  it('marks one notification as read idempotently', async () => {
    const { service, prisma } = fixture();
    const result = await service.markRead(9, '1');
    expect(result).toMatchObject({ id: '1', isRead: true, readAt: now.toISOString() });
    expect(prisma.adminNotificationRead.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { notificationId_userId: { notificationId: 1, userId: 9 } },
      }),
    );
  });

  it('marks all currently unread notifications as read', async () => {
    const { service, tx } = fixture();
    tx.adminNotification.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    tx.adminNotificationRead.createMany.mockResolvedValue({ count: 2 });
    await expect(service.markAllRead(9)).resolves.toEqual({ markedCount: 2 });
  });

  it('publishes a typed notification', async () => {
    const { service, prisma } = fixture();
    await service.publish({
      type: AdminNotificationType.ORDER_CREATED,
      title: ' Có đơn hàng mới ',
      message: ' Đơn mới vừa được tạo. ',
    });
    expect(prisma.adminNotification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: AdminNotificationType.ORDER_CREATED,
        severity: AdminNotificationSeverity.INFO,
        title: 'Có đơn hàng mới',
        message: 'Đơn mới vừa được tạo.',
      }),
    });
  });
});
