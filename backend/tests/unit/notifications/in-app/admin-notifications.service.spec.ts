import {
  AdminNotificationSeverity,
  AdminNotificationType,
} from '@prisma/client';

import { AdminNotificationsService } from '../../../../src/modules/notifications/in-app/admin-notifications.service';

describe('AdminNotificationsService', () => {
  const unread = {
    type: { in: ['ORDER_CREATED', 'TAILORING_REQUESTED'] },
    reads: { none: { userId: 9 } },
  };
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
        upsert: jest
          .fn()
          .mockResolvedValue({ notificationId: 1, userId: 9, readAt: now }),
      },
      $transaction: jest.fn((input: unknown) => {
        if (Array.isArray(input)) return Promise.all(input);
        return (input as (client: typeof tx) => unknown)(tx);
      }),
    };
    return {
      service: new AdminNotificationsService(prisma as never),
      prisma,
      tx,
    };
  }

  it('returns notifications with a read state scoped to the current admin', async () => {
    const { service, prisma } = fixture();
    const result = await service.bell(9);
    expect(result.pagination.total).toBe(1);

    expect(result.items[0]).toMatchObject({
      id: '1',
      isRead: false,
      readAt: null,
    });
    expect(prisma.adminNotification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: unread, take: 10 }),
    );
  });

  it.each(['TAILORING_REQUESTED', 'ORDER_CREATED'] as const)(
    'isolates the %s bell',
    async (type) => {
      const { service, prisma, tx } = fixture();
      await service.bell(9, { type, readStatus: 'UNREAD', limit: 10 });
      const where = { ...unread, type: { in: [type] } };
      expect(prisma.adminNotification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
      await service.unreadCount(9, type);
      expect(prisma.adminNotification.count).toHaveBeenLastCalledWith({
        where,
      });
      tx.adminNotification.findMany.mockResolvedValue([]);
      await service.markAllRead(9, type);
      expect(tx.adminNotification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
    },
  );

  it('returns the unread badge count for the current admin', async () => {
    const { service, prisma } = fixture();
    await expect(service.unreadCount(9)).resolves.toEqual({ count: 1 });
    expect(prisma.adminNotification.count).toHaveBeenCalledWith({
      where: unread,
    });
  });

  it('marks one notification as read idempotently', async () => {
    const { service, prisma } = fixture();
    const result = await service.markRead(9, '1');
    expect(result).toMatchObject({
      id: '1',
      isRead: true,
      readAt: now.toISOString(),
    });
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
    expect(tx.adminNotification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: unread }),
    );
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
