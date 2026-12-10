import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  AdminNotificationSeverity,
  AdminNotificationType,
  OutboxStatus,
  Prisma,
  SyncDirection,
  SyncType,
} from "@prisma/client";

import { ADMIN_NOTIFICATION_EVENT } from "../../notifications/in-app/admin-notification.event";
import { PrismaService } from "../../prisma/prisma.service";
import { KiotVietApiError } from "../client/kiotviet-api.error";
import { KiotVietOrderService } from "../orders/kiotviet-order.service";
import { KiotVietSyncLogService } from "./kiotviet-sync-log.service";

@Injectable()
export class KiotVietOutboxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: KiotVietOrderService,
    private readonly logs: KiotVietSyncLogService,
    private readonly config: ConfigService,
    private readonly events: EventEmitter2,
  ) {}

  enqueue(
    tx: Prisma.TransactionClient,
    input: {
      orderId: number;
      type: SyncType;
      payload?: Prisma.InputJsonValue;
      idempotencyKey: string;
    },
  ) {
    return tx.syncOutbox.upsert({
      where: { idempotencyKey: input.idempotencyKey },
      create: {
        orderId: input.orderId,
        type: input.type,
        payload: input.payload ?? {},
        idempotencyKey: input.idempotencyKey,
      },
      update: {},
    });
  }

  async processDue(limit?: number): Promise<{ processed: number }> {
    const now = new Date();
    const batchSize =
      limit ?? this.config.get<number>("KIOT_SYNC_BATCH_SIZE", 20);
    const rows = await this.prisma.syncOutbox.findMany({
      where: {
        OR: [
          { status: OutboxStatus.PENDING },
          {
            status: OutboxStatus.FAILED,
            nextRetryAt: { not: null, lte: now },
          },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: batchSize,
    });
    for (const row of rows) {
      const claimed = await this.prisma.syncOutbox.updateMany({
        where: { id: row.id, status: row.status },
        data: { status: OutboxStatus.PROCESSING },
      });
      if (claimed.count !== 1) continue;
      await this.processOne(row);
    }
    return { processed: rows.length };
  }

  private async processOne(row: {
    id: number;
    orderId: number;
    type: SyncType;
    attempts: number;
  }): Promise<void> {
    try {
      if (row.type === SyncType.PUSH_ORDER) {
        await this.pushOrder(row.orderId, row.attempts);
      } else if (row.type === SyncType.SYNC_STATUS) {
        await this.orders.syncStatus(row.orderId);
      } else {
        throw new KiotVietApiError(
          `Loại đồng bộ ${row.type} cần service nghiệp vụ xác nhận trước khi xử lý.`,
        );
      }
      await this.prisma.syncOutbox.update({
        where: { id: row.id },
        data: {
          status: OutboxStatus.DONE,
          attempts: { increment: 1 },
          nextRetryAt: null,
          lastError: null,
        },
      });
    } catch (error) {
      await this.fail(row, error);
    }
  }

  private async pushOrder(orderId: number, attempts: number): Promise<void> {
    const order = await this.orders.getLocalOrder(orderId);
    if (order.kiotvietLink?.kiotvietOrderId) return;
    if (order.paymentMethod !== "COD" && order.paymentStatus !== "PAID") {
      throw new KiotVietApiError(
        "Đơn thanh toán trực tuyến chưa được xác minh thanh toán.",
        undefined,
        true,
      );
    }
    const request = await this.orders.buildCreateRequest(order);
    let snapshot =
      attempts > 0 ? await this.orders.reconcileUnknownCreation(request) : null;
    if (!snapshot) {
      try {
        snapshot = await this.orders.create(request);
      } catch (error) {
        await this.logs.record({
          orderId,
          direction: SyncDirection.OUTBOUND,
          endpoint: "/orders",
          request,
          response: this.errorForLog(error),
          success: false,
          httpStatus:
            error instanceof KiotVietApiError ? error.status : undefined,
        });
        throw error;
      }
    }
    await this.orders.persistLink(orderId, snapshot);
    await this.logs.record({
      orderId,
      direction: SyncDirection.OUTBOUND,
      endpoint: "/orders",
      request,
      response: snapshot,
      success: true,
      httpStatus: 200,
    });
  }

  private async fail(
    row: {
      id: number;
      orderId: number;
      type: SyncType;
      attempts: number;
    },
    error: unknown,
  ): Promise<void> {
    const attempts = row.attempts + 1;
    const maxRetries = this.config.get<number>("KIOT_MAX_RETRIES", 8);
    const retryable =
      error instanceof KiotVietApiError ? error.retryable : false;
    const shouldRetry = retryable && attempts < maxRetries;
    const delay = Math.min(60 * 60_000, 2 ** Math.min(attempts, 10) * 1000);
    await this.prisma.syncOutbox.update({
      where: { id: row.id },
      data: {
        status: OutboxStatus.FAILED,
        attempts,
        nextRetryAt: shouldRetry ? new Date(Date.now() + delay) : null,
        lastError: this.errorMessage(error).slice(0, 500),
      },
    });

    if (!shouldRetry) {
      this.events.emit(ADMIN_NOTIFICATION_EVENT, {
        type: AdminNotificationType.KIOTVIET_SYNC_FAILED,
        severity: AdminNotificationSeverity.ERROR,
        title: "Đồng bộ KiotViet cần xử lý",
        message: `Tác vụ ${row.type} của đơn hàng ${row.orderId} đã dừng sau ${attempts} lần xử lý.`,
        refType: "SYNC_JOB",
        refId: String(row.id),
        actionUrl: "/admin/sync-jobs",
        metadata: {
          orderId: String(row.orderId),
          syncType: row.type,
          attempts,
          error: this.errorMessage(error).slice(0, 300),
        },
        dedupeKey: `KIOT_SYNC_FAILED:${row.id}:${attempts}`,
      });
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error
      ? error.message
      : "Lỗi đồng bộ không xác định.";
  }

  private errorForLog(error: unknown): Record<string, unknown> {
    return {
      name: error instanceof Error ? error.name : "UnknownError",
      message: this.errorMessage(error),
      outcomeUnknown:
        error instanceof KiotVietApiError ? error.outcomeUnknown : false,
    };
  }
}
