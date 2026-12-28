import { ConflictException, NotFoundException } from "@nestjs/common";
import { RestartCheckoutService } from "../../../../src/modules/orders/tracking/restart-checkout.service";

function setup(override = {}, source = "BUY_NOW") {
  const variant = {
    id: 8, isActive: true, sku: "V8", color: {}, size: {},
    product: { status: "ACTIVE", price: 100, discountPercent: 0, images: [] },
    inventory: { quantity: 2, syncStatus: "CONFIRMED" },
  };
  const pendingEffects = [-2, 2].map(delta => ({
    delta, status: "PENDING", orderId: 5, version: 1,
    operationKey: "M03-ORDER-5-SKU-8-" + (delta < 0 ? "DEDUCT" : "RELEASE"),
  }));
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 5 }]),
    order: {
      findUniqueOrThrow: jest.fn().mockResolvedValue({
        userId: 1, status: "AWAITING_PAYMENT", paymentMethod: "VNPAY", paymentStatus: "UNPAID",
        deliveryStatus: "NOT_SHIPPED", payments: [], items: [{ variantId: 8, quantity: 2 }],
        checkoutQuote: { context: { userId: 1, source } }, ...override,
      }),
      update: jest.fn(),
    },
    orderStatusHistory: { create: jest.fn() },
    productVariant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ ...variant, pendingEffects, adjustments: [] }) },
    inventory: { update: jest.fn() },
    cart: { update: jest.fn().mockResolvedValue({ id: 3 }) },
    cartItem: { upsert: jest.fn().mockResolvedValue({ id: 6, quantity: 4, variant }) },
  };
  const requests = { execute: jest.fn((_user, _key, _scope, fn) => fn(tx)) };
  const stock = { releaseForOrder: jest.fn().mockResolvedValue([{ variantId: 8, delta: 2 }]) };
  const effects = { releaseConfirmed: jest.fn() };
  const contexts = { createContext: jest.fn() };
  const service = new RestartCheckoutService(...[requests, stock, effects, {}, contexts] as unknown as ConstructorParameters<typeof RestartCheckoutService>);
  return { tx, service, stock, effects, contexts, pendingEffects };
}

it.each(["CART", "BUY_NOW"])("restores only ordered quantities for %s", async source => {
  const { tx, service, stock, effects, contexts } = setup({}, source);
  await service.execute(1, 5);
  expect(tx.order.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "CANCELLED" }) }));
  expect(stock.releaseForOrder).toHaveBeenCalledWith(tx, 5, "ORDER_CANCELLED", "VERIFIED_LOCAL_ONLY");
  expect(effects.releaseConfirmed).toHaveBeenCalledTimes(2);
  expect(tx.cartItem.upsert).toHaveBeenCalledTimes(source === "CART" ? 1 : 0);
  expect(contexts.createContext).toHaveBeenCalledWith(tx, 1, source, [expect.objectContaining({ quantity: 2, variantId: "8" })]);
});

it.each([{ paymentStatus: "PAID" }, { payments: [{ status: "PENDING" }] }, { paymentMethod: "COD" },
  { status: "CANCELLED" }, { payments: [{ status: "SUCCEEDED" }] }])("preserves unsafe orders %j", async override => {
  const { tx, service } = setup(override);
  await expect(service.execute(1, 5)).rejects.toThrow(ConflictException);
  expect(tx.order.update).not.toHaveBeenCalled();
});

it("does not change another customer's order", async () => {
  const { tx, service } = setup();
  tx.$queryRaw.mockResolvedValue([]);
  await expect(service.execute(2, 5)).rejects.toThrow(NotFoundException);
  expect(tx.order.update).not.toHaveBeenCalled();
});

it("does not clear unrelated inventory effects", async () => {
  const { service, effects, pendingEffects } = setup();
  pendingEffects[0].orderId = 7;
  await expect(service.execute(1, 5)).rejects.toThrow(ConflictException);
  expect(effects.releaseConfirmed).not.toHaveBeenCalled();
});
