import { ConflictException } from "@nestjs/common";

import { OrderCartCheckoutService } from "../../../../src/modules/orders/placement/order-cart-checkout.service";
import type { OrderPlacementTransactionContext } from "../../../../src/modules/orders/placement/order-placement-application.service";

describe("OrderCartCheckoutService", () => {
  const service = new OrderCartCheckoutService();

  function setup(source: "CART" | "BUY_NOW" = "CART") {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 42 }]),
      cart: { update: jest.fn().mockResolvedValue({}) },
      cartItem: {
        findMany: jest.fn().mockResolvedValue([
          { id: 10, variantId: 100, quantity: 2 },
          { id: 11, variantId: 101, quantity: 5 },
        ]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const context = {
      tx,
      placement: {
        userId: 9,
        snapshot: {
          promotion: { source },
          items: [
            { id: "10", variantId: "100", quantity: 2 },
            { id: "11", variantId: "101", quantity: 3 },
          ],
        },
      },
    } as unknown as OrderPlacementTransactionContext;
    return { tx, context };
  }

  it("removes fully purchased rows and keeps the remaining quantity on selected rows", async () => {
    const { tx, context } = setup();
    await service.consume(context);

    expect(tx.cartItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { cartId: 42, id: { in: [10, 11] }, selected: true },
      }),
    );
    expect(tx.cartItem.deleteMany).toHaveBeenCalledWith({
      where: { cartId: 42, id: { in: [10] } },
    });
    expect(tx.cartItem.update).toHaveBeenCalledWith({
      where: { id: 11, cartId: 42 },
      data: { quantity: 2, version: { increment: 1 } },
    });
    expect(tx.cart.update).toHaveBeenCalledWith({
      where: { id: 42 },
      data: { version: { increment: 1 } },
    });
  });

  it("does not access the cart for Buy Now", async () => {
    const { tx, context } = setup("BUY_NOW");
    await service.consume(context);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it("rejects a stale checkout after the purchased rows were removed or changed", async () => {
    const { tx, context } = setup();
    tx.cartItem.findMany.mockResolvedValueOnce([
      { id: 10, variantId: 100, quantity: 2 },
    ]);
    await expect(service.consume(context)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(tx.cartItem.deleteMany).not.toHaveBeenCalled();
    expect(tx.cart.update).not.toHaveBeenCalled();
  });
});
