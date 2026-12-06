import { ConflictException, Injectable } from "@nestjs/common";

import { apiErrorPayload, ErrorCode } from "../../../common/errors/api-error";
import type { OrderPlacementTransactionContext } from "./order-placement-application.service";

@Injectable()
export class OrderCartCheckoutService {
  async consume(
    context: Readonly<OrderPlacementTransactionContext>,
  ): Promise<void> {
    const { tx, placement } = context;
    if (placement.snapshot.promotion.source !== "CART") return;

    // Cart mutations also write the parent cart before changing its rows.
    const [cart] = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM carts WHERE userId = ${placement.userId} FOR UPDATE
    `;
    if (!cart) throw this.cartChanged();

    const purchased = new Map(
      placement.snapshot.items.map((item) => [Number(item.id), item]),
    );
    const cartItems = await tx.cartItem.findMany({
      where: {
        cartId: cart.id,
        id: { in: [...purchased.keys()] },
        selected: true,
      },
      select: { id: true, variantId: true, quantity: true },
    });
    if (cartItems.length !== purchased.size) throw this.cartChanged();

    const remaining = cartItems.map((item) => {
      const line = purchased.get(item.id);
      if (
        line?.variantId !== String(item.variantId) ||
        item.quantity < line.quantity
      ) {
        throw this.cartChanged();
      }
      return { id: item.id, quantity: item.quantity - line.quantity };
    });

    const purchasedIds = remaining
      .filter((item) => item.quantity === 0)
      .map((item) => item.id);
    if (purchasedIds.length > 0) {
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id, id: { in: purchasedIds } },
      });
    }

    await Promise.all(
      remaining
        .filter((item) => item.quantity > 0)
        .map((item) =>
          tx.cartItem.update({
            where: { id: item.id, cartId: cart.id },
            data: { quantity: item.quantity, version: { increment: 1 } },
          }),
        ),
    );

    // The order, cart and idempotent response become visible together at commit.
    await tx.cart.update({
      where: { id: cart.id },
      data: { version: { increment: 1 } },
    });
  }

  private cartChanged(): ConflictException {
    return new ConflictException(
      apiErrorPayload(
        ErrorCode.CONFLICT,
        "Giỏ hàng đã thay đổi. Vui lòng chọn lại sản phẩm và tạo báo giá mới.",
      ),
    );
  }
}
