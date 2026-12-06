import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { NotificationStatus, Prisma } from "@prisma/client";

import { apiErrorPayload, ErrorCode } from "../../../common/errors/api-error";
import { PrismaService } from "../../prisma/prisma.service";
import {
  EmailNotificationLogResponseDto,
  EmailNotificationQueryDto,
  EmailNotificationQueryStatus,
  NotificationSort,
} from "./dto/email-notification.dto";

const logInclude = { template: true } satisfies Prisma.NotificationLogInclude;
type LogWithTemplate = Prisma.NotificationLogGetPayload<{
  include: typeof logInclude;
}>;

@Injectable()
export class EmailNotificationHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: EmailNotificationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = this.buildWhere(query);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.notificationLog.findMany({
        where,
        include: logInclude,
        orderBy: [
          { queuedAt: query.sort === NotificationSort.OLDEST ? "asc" : "desc" },
          { id: query.sort === NotificationSort.OLDEST ? "asc" : "desc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notificationLog.count({ where }),
    ]);
    return {
      items: rows.map((row) => this.toResponse(row)),
      pagination: { page, limit, total },
    };
  }

  async get(notificationId: string): Promise<EmailNotificationLogResponseDto> {
    const row = await this.prisma.notificationLog.findUnique({
      where: { id: this.parseId(notificationId, "notificationId") },
      include: logInclude,
    });
    if (!row) {
      throw new NotFoundException(
        apiErrorPayload(ErrorCode.NOT_FOUND, "Lịch sử email không tồn tại."),
      );
    }
    return this.toResponse(row);
  }

  private buildWhere(
    query: EmailNotificationQueryDto,
  ): Prisma.NotificationLogWhereInput {
    const from = query.fromDate ? this.startOfDay(query.fromDate) : undefined;
    const to = query.toDate ? this.startOfNextDay(query.toDate) : undefined;
    if (from && to && from >= to) {
      throw new BadRequestException(
        apiErrorPayload(
          ErrorCode.VALIDATION_ERROR,
          "fromDate phải nhỏ hơn hoặc bằng toDate.",
        ),
      );
    }
    const q = query.q?.trim();
    const status = this.statusFilter(query.status);
    return {
      ...(q
        ? {
            OR: [
              { toEmail: { contains: q } },
              { subjectSnapshot: { contains: q } },
              { bodySnapshot: { contains: q } },
            ],
          }
        : {}),
      ...(query.templateCode?.trim()
        ? { template: { is: { code: query.templateCode.trim() } } }
        : {}),
      ...status,
      ...(from || to
        ? {
            queuedAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lt: to } : {}),
            },
          }
        : {}),
    };
  }

  private statusFilter(
    status?: EmailNotificationQueryStatus,
  ): Prisma.NotificationLogWhereInput {
    if (status === EmailNotificationQueryStatus.PENDING) {
      return { attemptedAt: null, sentAt: null };
    }
    if (status === EmailNotificationQueryStatus.SUCCEEDED) {
      return { status: NotificationStatus.SENT, sentAt: { not: null } };
    }
    if (status === EmailNotificationQueryStatus.FAILED) {
      return { status: NotificationStatus.FAILED };
    }
    return {};
  }

  private toResponse(row: LogWithTemplate): EmailNotificationLogResponseDto {
    const failed = row.status === NotificationStatus.FAILED;
    const status = this.resolveStatus(row);
    return {
      id: String(row.id),
      recipient: row.toEmail,
      channel: "EMAIL",
      templateCode: row.template?.code ?? row.event,
      templateName: row.template?.name || this.humanize(row.event),
      templateVersion: row.templateVersion ?? row.template?.version ?? 1,
      subjectSnapshot: row.subjectSnapshot,
      bodySnapshot: row.bodySnapshot,
      status,
      createdAt: row.queuedAt.toISOString(),
      sentAt: row.sentAt?.toISOString() ?? null,
      errorCode: failed ? "MAIL_DELIVERY_FAILED" : null,
      errorMessage: failed ? row.error : null,
    };
  }

  private resolveStatus(row: LogWithTemplate): EmailNotificationQueryStatus {
    if (row.status === NotificationStatus.FAILED) {
      return EmailNotificationQueryStatus.FAILED;
    }
    if (row.sentAt) return EmailNotificationQueryStatus.SUCCEEDED;
    return EmailNotificationQueryStatus.PENDING;
  }

  private startOfDay(value: string): Date {
    return new Date(`${value}T00:00:00+07:00`);
  }

  private startOfNextDay(value: string): Date {
    const result = this.startOfDay(value);
    result.setUTCDate(result.getUTCDate() + 1);
    return result;
  }

  private humanize(value: string): string {
    return value
      .toLowerCase()
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }

  private parseId(value: string, field: string): number {
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(
        apiErrorPayload(ErrorCode.VALIDATION_ERROR, `${field} không hợp lệ.`),
      );
    }
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id > 2147483647) {
      throw new BadRequestException(
        apiErrorPayload(
          ErrorCode.VALIDATION_ERROR,
          `${field} vượt phạm vi cho phép.`,
        ),
      );
    }
    return id;
  }
}
