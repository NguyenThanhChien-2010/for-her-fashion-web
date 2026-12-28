import { MODULE_METADATA } from "@nestjs/common/constants";
import { Test } from "@nestjs/testing";

import { OrderInventoryService } from "../../../../src/modules/inventory/orders/order-inventory.service";
import { InventoryModule } from "../../../../src/modules/inventory/inventory.module";
import { OrdersModule } from "../../../../src/modules/orders/orders.module";

import { OrderLifecycleInventoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-inventory.service";
import { OrderLifecycleReplayTransactionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-replay-transaction.service";

describe("M06 lifecycle inventory dependency injection", () => {
  it("registers the lifecycle inventory adapter exactly once", () => {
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

  it("imports the real inventory module", () => {
    const imports = Reflect.getMetadata(
      MODULE_METADATA.IMPORTS,
      OrdersModule,
    ) as unknown[];

    expect(imports).toContain(InventoryModule);
  });

  it("uses an exported M03 inventory provider", () => {
    const exported = Reflect.getMetadata(
      MODULE_METADATA.EXPORTS,
      InventoryModule,
    ) as unknown[];

    expect(exported).toContain(OrderInventoryService);
  });

  it("resolves the adapter without performing inventory writes", async () => {
    const inventory = {
      releaseForOrder: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        OrderLifecycleInventoryService,
        {
          provide: OrderInventoryService,
          useValue: inventory,
        },
      ],
    }).compile();

    try {
      expect(module.get(OrderLifecycleInventoryService)).toBeInstanceOf(
        OrderLifecycleInventoryService,
      );

      expect(inventory.releaseForOrder).not.toHaveBeenCalled();
    } finally {
      await module.close();
    }
  });

  it("keeps the adapter and replay transaction owner internal", () => {
    const exported = (Reflect.getMetadata(
      MODULE_METADATA.EXPORTS,
      OrdersModule,
    ) ?? []) as unknown[];

    expect(exported).not.toContain(OrderLifecycleInventoryService);

    expect(exported).not.toContain(OrderLifecycleReplayTransactionService);
  });
});
