import { MODULE_METADATA } from "@nestjs/common/constants";
import { Test } from "@nestjs/testing";

import { OrdersModule } from "../../../../src/modules/orders/orders.module";
import { OrderLifecyclePaymentService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-payment.service";
import { OrderLifecycleInventoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-inventory.service";
import { OrderLifecycleReplayTransactionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-replay-transaction.service";

describe("M06 lifecycle payment dependency injection", () => {
  it("registers the payment guard exactly once", () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OrdersModule,
    ) as unknown[];

    expect(
      providers.filter((provider) => provider === OrderLifecyclePaymentService),
    ).toHaveLength(1);
  });

  it("preserves the inventory adapter provider", () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OrdersModule,
    ) as unknown[];

    expect(
      providers.filter(
        (provider) => provider === OrderLifecycleInventoryService,
      ),
    ).toHaveLength(1);
  });

  it("resolves the internal payment guard", async () => {
    const module = await Test.createTestingModule({
      providers: [OrderLifecyclePaymentService],
    }).compile();

    try {
      expect(module.get(OrderLifecyclePaymentService)).toBeInstanceOf(
        OrderLifecyclePaymentService,
      );
    } finally {
      await module.close();
    }
  });

  it("does not expose the payment guard outside OrdersModule", () => {
    const exported = (Reflect.getMetadata(
      MODULE_METADATA.EXPORTS,
      OrdersModule,
    ) ?? []) as unknown[];

    expect(exported).not.toContain(OrderLifecyclePaymentService);
  });

  it("does not activate the payment guard in replay execution yet", () => {
    const dependencies = (Reflect.getMetadata(
      "design:paramtypes",
      OrderLifecycleReplayTransactionService,
    ) ?? []) as unknown[];

    expect(dependencies).not.toContain(OrderLifecyclePaymentService);
  });
});
