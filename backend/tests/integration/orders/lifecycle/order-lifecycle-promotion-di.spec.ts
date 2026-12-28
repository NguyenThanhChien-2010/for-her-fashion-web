import { MODULE_METADATA } from "@nestjs/common/constants";
import { Test } from "@nestjs/testing";

import { MembershipModule } from "../../../../src/modules/membership/membership.module";
import { MembershipBenefitsService } from "../../../../src/modules/membership/benefits/membership-benefits.service";
import { OrdersModule } from "../../../../src/modules/orders/orders.module";

import { OrderLifecyclePromotionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-promotion.service";
import { OrderLifecyclePaymentService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-payment.service";
import { OrderLifecycleInventoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-inventory.service";
import { OrderLifecycleReplayTransactionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-replay-transaction.service";

describe("M06 lifecycle promotion dependency injection", () => {
  it("registers the promotion adapter exactly once", () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OrdersModule,
    ) as unknown[];

    expect(
      providers.filter(
        (provider) => provider === OrderLifecyclePromotionService,
      ),
    ).toHaveLength(1);
  });

  it("imports the existing membership module", () => {
    const imports = Reflect.getMetadata(
      MODULE_METADATA.IMPORTS,
      OrdersModule,
    ) as unknown[];

    expect(imports).toContain(MembershipModule);
  });

  it("uses the exported M09 membership benefits provider", () => {
    const exported = Reflect.getMetadata(
      MODULE_METADATA.EXPORTS,
      MembershipModule,
    ) as unknown[];

    expect(exported).toContain(MembershipBenefitsService);
  });

  it("resolves the adapter without applying promotion effects", async () => {
    const membership = {
      releaseBirthday: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        OrderLifecyclePromotionService,
        {
          provide: MembershipBenefitsService,
          useValue: membership,
        },
      ],
    }).compile();

    try {
      expect(module.get(OrderLifecyclePromotionService)).toBeInstanceOf(
        OrderLifecyclePromotionService,
      );

      expect(membership.releaseBirthday).not.toHaveBeenCalled();
    } finally {
      await module.close();
    }
  });

  it("preserves the payment and inventory providers", () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OrdersModule,
    ) as unknown[];

    for (const provider of [
      OrderLifecyclePaymentService,
      OrderLifecycleInventoryService,
    ]) {
      expect(providers.filter((item) => item === provider)).toHaveLength(1);
    }
  });

  it("keeps the promotion adapter internal", () => {
    const exported = (Reflect.getMetadata(
      MODULE_METADATA.EXPORTS,
      OrdersModule,
    ) ?? []) as unknown[];

    expect(exported).not.toContain(OrderLifecyclePromotionService);
  });

  it("does not activate promotion effects in replay execution yet", () => {
    const dependencies = (Reflect.getMetadata(
      "design:paramtypes",
      OrderLifecycleReplayTransactionService,
    ) ?? []) as unknown[];

    expect(dependencies).not.toContain(OrderLifecyclePromotionService);
  });
});
