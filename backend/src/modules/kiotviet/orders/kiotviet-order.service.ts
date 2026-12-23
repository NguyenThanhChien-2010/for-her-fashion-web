import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { OrderKiotVietStatusService } from "../../orders/lifecycle/order-kiotviet-status.service";

import { PrismaService } from "../../prisma/prisma.service";
import { KiotVietClient } from "../client/kiotviet-client.service";
import { KiotVietApiError } from "../client/kiotviet-api.error";
import { KIOT_ENDPOINTS } from "../kiotviet.constants";
import type {
  KiotVietOrderRequest,
  KiotVietOrderSnapshot,
  KiotVietPage,
  KiotVietProduct,
} from "../kiotviet.types";
import {
  mapOrderToKiotViet,
  type OrderForKiotViet,
} from "./kiotviet-order.mapper";

const orderInclude = {
  items: { include: { variant: true } },
  kiotvietLink: true,
  user: { select: { memberProfile: { select: { sourceSyncStatus: true, sourceCustomerCode: true, sourceCustomerId: true, customerSyncDueAt: true } } } },
} as const;

@Injectable()
export class KiotVietOrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly client: KiotVietClient,
    private readonly config: ConfigService,
    private readonly orderStatus: OrderKiotVietStatusService,
  ) {}

  async getLocalOrder(orderId: number) {
    return this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: orderInclude,
    });
  }

  async buildCreateRequest(
    order: OrderForKiotViet,
  ): Promise<KiotVietOrderRequest> {
    const branchId = this.config.get<number>("KIOT_BRANCH_ID");
    if (!branchId || !Number.isInteger(branchId) || branchId <= 0) {
      throw new KiotVietApiError("Thiếu hoặc sai cấu hình KIOT_BRANCH_ID.");
    }
    const profile = order.user?.memberProfile;
    if (profile?.customerSyncDueAt || profile?.sourceSyncStatus === "NEEDS_RECONCILIATION") {
      throw new KiotVietApiError(
        "Vui lòng kiểm tra liên kết khách hàng KiotViet trước khi gửi đơn.",
        undefined,
        !!profile.customerSyncDueAt,
      );
    }
    const request = mapOrderToKiotViet(
      order,
      branchId,
      this.config.get<boolean>("KIOT_TEST_MODE", false),
    );
    const orderDetails = await Promise.all(
      request.orderDetails.map(async (detail) => {
        const product = await this.client.get<KiotVietProduct>(
          `${KIOT_ENDPOINTS.products}/${detail.productId}`,
        );
        if (product.id !== detail.productId || !product.code?.trim()) {
          throw new KiotVietApiError("Mã hàng KiotViet không khớp với liên kết tồn kho.");
        }
        const taxId = product.saleTax?.taxId;
        if (!Number.isSafeInteger(taxId) || Number(taxId) <= 0) {
          throw new KiotVietApiError(
            `SKU ${detail.productCode} chưa có mức thuế bán hàng hợp lệ trên KiotViet.`,
          );
        }
        return {
          ...detail,
          productCode: product.code,
          OrderDetailTaxs: [{ TaxId: Number(taxId) }],
        };
      }),
    );
    return { ...request, orderDetails };
  }

  create(request: KiotVietOrderRequest): Promise<KiotVietOrderSnapshot> {
    return this.client.post(KIOT_ENDPOINTS.orders, request);
  }

  getById(id: string): Promise<KiotVietOrderSnapshot> {
    return this.client.get(
      `${KIOT_ENDPOINTS.orders}/${encodeURIComponent(id)}`,
    );
  }

  getByCode(code: string): Promise<KiotVietOrderSnapshot> {
    return this.client.get(
      `${KIOT_ENDPOINTS.orders}/code/${encodeURIComponent(code)}`,
    );
  }

  async reconcileUnknownCreation(
    request: KiotVietOrderRequest,
  ): Promise<KiotVietOrderSnapshot | null> {
    const from = new Date(
      new Date(request.purchaseDate).getTime() - 5 * 60_000,
    );
    const to = new Date(
      new Date(request.purchaseDate).getTime() + 24 * 60 * 60_000,
    );
    return this.findMatchingOrder(request, from, to, 0);
  }

  async persistLink(
    orderId: number,
    snapshot: KiotVietOrderSnapshot,
  ): Promise<void> {
    // Creating a source link does not acknowledge a processed order status.
    await this.prisma.kiotvietOrderLink.upsert({
      where: { orderId },
      create: {
        orderId,
        kiotvietOrderId: String(snapshot.id),
        kiotvietCode: snapshot.code,
        lastSyncedAt: new Date(),
      },
      update: {
        kiotvietOrderId: String(snapshot.id),
        kiotvietCode: snapshot.code,
        lastSyncedAt: new Date(),
      },
    });
  }

  async syncStatus(orderId: number): Promise<"UPDATED" | "STALE"> {
    const link = await this.prisma.kiotvietOrderLink.findUnique({
      where: { orderId },
    });
    if (!link?.kiotvietOrderId && !link?.kiotvietCode) {
      throw new KiotVietApiError("Đơn chưa có liên kết KiotViet.");
    }

    const branchId = this.config.get<number>("KIOT_BRANCH_ID");
    if (!branchId || !Number.isSafeInteger(branchId) || branchId < 1) {
      throw new KiotVietApiError("Thiếu hoặc sai cấu hình KIOT_BRANCH_ID.");
    }

    // The current status is fetched directly from the configured source.
    const snapshot = link.kiotvietOrderId
      ? await this.getById(link.kiotvietOrderId)
      : await this.getByCode(link.kiotvietCode!);
    // KiotViet retail returns Vietnam wall time with up to seven fractional digits.
    // Preserve explicit offsets and never substitute the current time for a missing date.
    const modifiedDate = snapshot.modifiedDate
      ?.replace(/(\.\d{3})\d{1,4}(?=Z$|[+-]\d{2}:\d{2}$|$)/, "$1")
      .replace(/^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?)$/, "$1+07:00");
    const cancellation = snapshot.status === 4 && snapshot.statusValue === "Đã hủy";
    return this.prisma.$transaction((tx) =>
      this.orderStatus.apply(
        tx, orderId, branchId, { ...snapshot, modifiedDate },
        cancellation ? { kind: "CANCELLED", reason: "Đơn hàng đã được hủy trên KiotViet." } : undefined,
      ),
    );
  }

  private sameOrder(
    candidate: KiotVietOrderSnapshot,
    request: KiotVietOrderRequest,
  ): boolean {
    if (
      candidate.branchId !== request.branchId ||
      candidate.description !== request.description ||
      Number(candidate.total) !== this.requestTotal(request)
    ) {
      return false;
    }
    const expected = new Map(
      request.orderDetails.map((line) => [
        `${line.productId}:${line.productCode}`,
        line.quantity,
      ]),
    );
    const actual = candidate.orderDetails ?? [];
    return (
      actual.length === expected.size &&
      actual.every(
        (line) =>
          expected.get(`${line.productId}:${line.productCode}`) ===
          line.quantity,
      )
    );
  }

  private async findMatchingOrder(
    request: KiotVietOrderRequest,
    from: Date,
    to: Date,
    currentItem: number,
  ): Promise<KiotVietOrderSnapshot | null> {
    const pageSize = 100;
    const page = await this.client.get<KiotVietPage<KiotVietOrderSnapshot>>(
      KIOT_ENDPOINTS.orders,
      {
        branchIds: request.branchId,
        fromPurchaseDate: from.toISOString(),
        toPurchaseDate: to.toISOString(),
        includePayment: true,
        pageSize,
        currentItem,
      },
    );
    const candidate = page.data.find((item) => this.sameOrder(item, request));
    if (candidate) return candidate;
    const nextItem = currentItem + page.data.length;
    if (page.data.length === 0 || nextItem >= page.total) return null;
    return this.findMatchingOrder(request, from, to, nextItem);
  }

  private requestTotal(request: KiotVietOrderRequest): number {
    const goods = request.orderDetails.reduce(
      (sum, line) => sum + line.price * line.quantity - (line.discount ?? 0),
      0,
    );
    return goods - request.discount;
  }
}
