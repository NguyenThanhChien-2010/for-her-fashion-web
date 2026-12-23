import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { hashIdempotencyRequest, IdempotencyService } from "../../../common/services/idempotency.service";
import { cartItemSelect, cartVariantSelect, toCartItem } from "../../shopping/cart/cart-item.mapper";
import { CheckoutContextService } from "../../shopping/checkout/checkout-context.service";
import { OrderInventoryService } from "../../inventory/orders/order-inventory.service";
import { PendingInventoryEffectService } from "../../inventory/reconciliation/pending-inventory-effect.service";
import { MembershipBenefitsService } from "../../membership/benefits/membership-benefits.service";
import { RESTART_REASON } from "./restart-reason";

@Injectable()
export class RestartCheckoutService {
  constructor(
    private readonly requests: IdempotencyService,
    private readonly stock: OrderInventoryService,
    private readonly effects: PendingInventoryEffectService,
    private readonly membership: MembershipBenefitsService,
    private readonly contexts: CheckoutContextService,
  ) {}

  execute(userId: number, orderId: number) {
    return this.requests.execute(String(userId), `restart-checkout-${orderId}`, "POST /me/orders/:orderId/restart-checkout",
      async tx => ({ statusCode: 201, data: await this.restore(tx, userId, orderId) }),
      hashIdempotencyRequest({ orderId }), { isolationLevel: "ReadCommitted" });
  }

  private async restore(tx: Prisma.TransactionClient, userId: number, orderId: number) {
    const locked = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM orders WHERE id = ${orderId} AND userId = ${userId} FOR UPDATE`;
    if (!locked.length) throw new NotFoundException("Không tìm thấy đơn hàng.");
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        checkoutQuote: { select: { context: { select: { source: true, userId: true } } } },
        items: { orderBy: { id: "asc" } }, paymentSummary: true, birthdayUsage: true,
        payments: { select: { status: true, paidAt: true } },
      },
    });
    const context = order.checkoutQuote?.context;
    if (order.userId !== userId || context?.userId !== userId || !order.items.length ||
        !(context.source === "CART" || (context.source === "BUY_NOW" && order.items.length === 1)) ||
        order.status !== "AWAITING_PAYMENT" || order.paymentStatus !== "UNPAID" ||
        order.paymentMethod === "COD" || order.deliveryStatus !== "NOT_SHIPPED" || order.deliveredAt ||
        (order.paymentSummary && (order.paymentSummary.status !== "UNPAID" || !order.paymentSummary.paidAmount.isZero())) ||
        order.payments.some(p => p.paidAt || (p.status !== "FAILED" && p.status !== "EXPIRED"))) {
      throw new ConflictException("Vui lòng kiểm tra trạng thái giao dịch trước khi quay lại thanh toán.");
    }
    await tx.order.update({
      where: { id: orderId, userId, version: order.version },
      data: { status: "CANCELLED", cancelReason: RESTART_REASON, version: { increment: 1 } },
    });
    await tx.orderStatusHistory.create({ data: {
      orderId, fromStatus: order.status, toStatus: "CANCELLED", source: "CUSTOMER", actorId: userId, note: RESTART_REASON,
    } });
    if (order.promotionType === "BIRTHDAY" || order.birthdayUsage) {
      if (order.promotionType !== "BIRTHDAY" || order.birthdayUsage?.status !== "HELD" ||
          order.birthdayUsage.sourceInvoiceId !== null || !await this.membership.releaseBirthday(tx, orderId)) {
        throw new ConflictException("Không thể hoàn ưu đãi sinh nhật.");
      }
    }
    const releases = await this.stock.releaseForOrder(tx, orderId, "ORDER_CANCELLED", "VERIFIED_LOCAL_ONLY");
    for (const release of releases) {
      if (release.replayed) throw new ConflictException("Đơn đã hoàn tồn.");
      await this.settlePair(tx, orderId, release.variantId, release.delta);
    }
    const cart = context.source === "CART" ? await tx.cart.update({
      where: { userId }, data: { version: { increment: 1 } },
    }) : null;
    const items = [];
    for (const { variantId, quantity } of order.items) {
      const line = cart ? await tx.cartItem.upsert({
        where: { cartId_variantId: { cartId: cart.id, variantId } },
        create: { cartId: cart.id, variantId, quantity, selected: true },
        update: { quantity: { increment: quantity }, selected: true, version: { increment: 1 } },
        select: cartItemSelect,
      }) : {
        id: variantId, selected: true,
        variant: await tx.productVariant.findUniqueOrThrow({ where: { id: variantId }, select: cartVariantSelect }),
      };
      items.push(toCartItem({ ...line, quantity }));
    }
    return this.contexts.createContext(tx, userId, context.source, items);
  }

  // A local-only deduction and its inverse cancel out without a KiotViet change.
  private async settlePair(tx: Prisma.TransactionClient, orderId: number, variantId: number, quantity: number) {
    const { pendingEffects, adjustments } = await tx.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      select: {
        pendingEffects: { where: { OR: [{ releasedAt: null }, { status: { not: "CONFIRMED" } }] } },
        adjustments: { where: { status: { not: "CONFIRMED" } }, take: 1 },
      },
    });
    const prefix = `M03-ORDER-${orderId}-SKU-${variantId}-`;
    if (adjustments.length || pendingEffects.length !== 2 || pendingEffects.some(e =>
      e.orderId !== orderId || e.status !== "PENDING" || e.releasedAt ||
      Math.abs(e.delta) !== quantity || e.operationKey !== prefix + (e.delta < 0 ? "DEDUCT" : "RELEASE"))) {
      throw new ConflictException("Tồn kho đang cần đối soát.");
    }
    for (const effect of pendingEffects) {
      await this.effects.releaseConfirmed(tx, {
        variantId, operationKey: effect.operationKey, expectedVersion: effect.version,
        sourceDocumentId: `local:restart:${orderId}`, acknowledgedAt: new Date(),
      });
    }
    await tx.inventory.update({ where: { variantId }, data: { syncStatus: "CONFIRMED" } });
  }
}
