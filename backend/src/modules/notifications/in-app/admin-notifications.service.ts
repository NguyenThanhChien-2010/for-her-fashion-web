import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AdminNotification,
  AdminNotificationRead,
  AdminNotificationSeverity,
  Prisma,
} from '@prisma/client';

import { apiErrorPayload, ErrorCode } from '../../../common/errors/api-error';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminNotificationEvent } from './admin-notification.event';
import {
  AdminNotificationQueryDto,
  NotificationReadStatus,
} from './dto/admin-notification-query.dto';
import { AdminNotificationResponseDto } from './dto/admin-notification-response.dto';

type NotificationWithReads = AdminNotification & { reads: AdminNotificationRead[] };

@Injectable()
export class AdminNotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userIdValue: string | number, query: AdminNotificationQueryDto) {
    const userId = this.parseId(String(userIdValue), 'userId');
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const readFilter = this.readFilter(userId, query.readStatus);
    const where: Prisma.AdminNotificationWhereInput = {
      ...(query.type ? { type: query.type } : {}),
      ...(query.severity ? { severity: query.severity } : {}),
      ...readFilter,
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.adminNotification.findMany({
        where,
        include: { reads: { where: { userId } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.adminNotification.count({ where }),
    ]);

    return {
      items: items.map((item) => this.toResponse(item)),
      pagination: { page, limit, total },
    };
  }

  async unreadCount(userIdValue: string | number): Promise<{ count: number }> {
    const userId = this.parseId(String(userIdValue), 'userId');
    const count = await this.prisma.adminNotification.count({
      where: { reads: { none: { userId } } },
    });
    return { count };
  }

  async markRead(
    userIdValue: string | number,
    notificationIdValue: string,
  ): Promise<AdminNotificationResponseDto> {
    const userId = this.parseId(String(userIdValue), 'userId');
    const notificationId = this.parseId(notificationIdValue, 'notificationId');

    const notification = await this.prisma.adminNotification.findUnique({
      where: { id: notificationId },
    });
    if (!notification) {
      throw new NotFoundException(
        apiErrorPayload(ErrorCode.NOT_FOUND, 'Thông báo không tồn tại.'),
      );
    }

    const read = await this.prisma.adminNotificationRead.upsert({
      where: { notificationId_userId: { notificationId, userId } },
      create: { notificationId, userId },
      update: {},
    });
    return this.toResponse({ ...notification, reads: [read] });
  }

  async markAllRead(userIdValue: string | number): Promise<{ markedCount: number }> {
    const userId = this.parseId(String(userIdValue), 'userId');
    return this.prisma.$transaction(async (tx) => {
      const unread = await tx.adminNotification.findMany({
        where: { reads: { none: { userId } } },
        select: { id: true },
      });
      if (!unread.length) return { markedCount: 0 };
      const result = await tx.adminNotificationRead.createMany({
        data: unread.map(({ id }) => ({ notificationId: id, userId })),
        skipDuplicates: true,
      });
      return { markedCount: result.count };
    });
  }

  async publish(event: AdminNotificationEvent): Promise<AdminNotification> {
    const data: Prisma.AdminNotificationCreateInput = {
      type: event.type,
      severity: event.severity ?? AdminNotificationSeverity.INFO,
      title: event.title.trim(),
      message: event.message.trim(),
      refType: event.refType?.trim() || null,
      refId: event.refId?.trim() || null,
      actionUrl: event.actionUrl?.trim() || null,
      metadata: event.metadata,
      dedupeKey: event.dedupeKey?.trim() || null,
    };
    try {
      return await this.prisma.adminNotification.create({ data });
    } catch (error) {
      if (
        event.dedupeKey &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.adminNotification.findUnique({
          where: { dedupeKey: event.dedupeKey },
        });
        if (existing) return existing;
      }
      throw error;
    }
  }

  private readFilter(
    userId: number,
    status: NotificationReadStatus,
  ): Prisma.AdminNotificationWhereInput {
    if (status === NotificationReadStatus.READ) {
      return { reads: { some: { userId } } };
    }
    if (status === NotificationReadStatus.UNREAD) {
      return { reads: { none: { userId } } };
    }
    return {};
  }

  private toResponse(item: NotificationWithReads): AdminNotificationResponseDto {
    const read = item.reads[0];
    return {
      id: String(item.id),
      type: item.type,
      severity: item.severity,
      title: item.title,
      message: item.message,
      refType: item.refType,
      refId: item.refId,
      actionUrl: item.actionUrl,
      isRead: Boolean(read),
      readAt: read?.readAt.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    };
  }

  private parseId(value: string, field: string): number {
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(
        apiErrorPayload(ErrorCode.VALIDATION_ERROR, `${field} không hợp lệ.`),
      );
    }
    const result = Number(value);
    if (!Number.isSafeInteger(result) || result > 2147483647) {
      throw new BadRequestException(
        apiErrorPayload(ErrorCode.VALIDATION_ERROR, `${field} vượt phạm vi cho phép.`),
      );
    }
    return result;
  }
}
