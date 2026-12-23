import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../prisma/prisma.service";
import { KiotVietApiError } from "../client/kiotviet-api.error";
import { KiotVietOrderService } from "../orders/kiotviet-order.service";

const defaults = [
  ["Phiếu tạm", "AWAITING_CONFIRMATION"],
  ["Chờ xác nhận", "AWAITING_CONFIRMATION"],
  ["Đã xác nhận", "CONFIRMED"],
  ["Đang xử lý", "CONFIRMED"],
  ["Đang chuẩn bị hàng", "PREPARING"],
  ["Đang giao hàng", "SHIPPING"],
  ["Đã giao hàng", "DELIVERED"],
  ["Hoàn thành", "DELIVERED"],
  ["Đã hủy", "CANCELLED"],
].map(([kiotvietStatus, orderStatus]) => ({ kiotvietStatus, orderStatus }));

@Injectable()
export class KiotVietOrderPoller implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(KiotVietOrderPoller.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  private initialized = false;
  private after = 0;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly orders: KiotVietOrderService,
  ) {}

  onApplicationBootstrap() {
    if (!this.config.get<boolean>("KIOT_ENABLED", false)) return;
    this.timer = setInterval(() => void this.poll(), 60_000);
    this.timer.unref();
    void this.poll();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private async poll() {
    if (this.running) return;
    this.running = true;
    try {
      if (!this.initialized) {
        // Never overwrite custom mappings or reactivate disabled ones.
        await this.prisma.kiotvietStatusMapping.createMany({ data: defaults, skipDuplicates: true });
        this.initialized = true;
      }
      const batch = 50;
      while (this.timer) {
        const links = await this.prisma.kiotvietOrderLink.findMany({
          where: {
            orderId: { gt: this.after },
            kiotvietOrderId: { not: null },
            kiotvietCode: { not: null },
            order: { status: { in: ["AWAITING_CONFIRMATION", "CONFIRMED", "PREPARING", "SHIPPING"] } },
          },
          select: { orderId: true },
          orderBy: { orderId: "asc" },
          take: batch,
        });
        for (const { orderId } of links) {
          if (!this.timer) return;
          try {
            await this.orders.syncStatus(orderId);
          } catch (error) {
            const api = error instanceof KiotVietApiError;
            const reason = api ? `HTTP ${error.status ?? "unavailable"}` :
              error instanceof Error ? error.name : "unknown";
            this.logger.warn(`KiotViet order ${orderId}: ${reason}`);
            if (api && [401, 403, 429].includes(error.status ?? 0)) return;
          }
          this.after = orderId;
        }
        if (links.length < batch) {
          this.after = 0;
          break;
        }
      }
    } catch (error) {
      this.logger.error(`Order polling failed: ${error instanceof Error ? error.name : "unknown"}`);
    } finally {
      this.running = false;
    }
  }
}
