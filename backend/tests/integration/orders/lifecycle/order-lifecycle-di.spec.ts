import { MODULE_METADATA } from "@nestjs/common/constants";
import { Test } from "@nestjs/testing";

import { PrismaService } from "../../../../src/modules/prisma/prisma.service";

import { OrdersModule } from "../../../../src/modules/orders/orders.module";

import { OrderLifecyclePersistenceService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-persistence.service";

import { OrderLifecycleHistoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-history.service";

import { OrderDeliveryReceiptService } from "../../../../src/modules/orders/lifecycle/order-delivery-receipt.service";

import { OrderDeliveryReturnService } from "../../../../src/modules/orders/lifecycle/order-delivery-return.service";

import { OrderLifecycleOutboxService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-outbox.service";

import { OrderLifecycleOrchestrationService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-orchestration.service";

import { OrderLifecycleTransactionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-transaction.service";

const lifecycleProviders = [
  OrderLifecyclePersistenceService,
  OrderLifecycleHistoryService,
  OrderDeliveryReceiptService,
  OrderDeliveryReturnService,
  OrderLifecycleOutboxService,
  OrderLifecycleOrchestrationService,
];

describe("M06 lifecycle dependency injection", () => {
  it.each(lifecycleProviders)(
    "registers %p exactly once in OrdersModule",
    (provider) => {
      const registered = Reflect.getMetadata(
        MODULE_METADATA.PROVIDERS,
        OrdersModule,
      ) as unknown[];

      expect(registered.filter((item) => item === provider)).toHaveLength(1);
    },
  );

  it("does not register the legacy transaction owner", () => {
    const registered = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OrdersModule,
    ) as unknown[];
    expect(registered).not.toContain(OrderLifecycleTransactionService);
  });

  it("resolves the real lifecycle dependency chain", async () => {
    const prisma = {
      $transaction: jest.fn(),
    };

    const testingModule = await Test.createTestingModule({
      providers: [
        ...lifecycleProviders,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    try {
      for (const provider of lifecycleProviders) {
        expect(testingModule.get(provider)).toBeInstanceOf(provider);
      }

      expect(prisma.$transaction).not.toHaveBeenCalled();
    } finally {
      await testingModule.close();
    }
  });

  it("keeps lifecycle transaction owner internal", () => {
    const exported = (Reflect.getMetadata(
      MODULE_METADATA.EXPORTS,
      OrdersModule,
    ) ?? []) as unknown[];

    expect(exported).not.toContain(OrderLifecycleTransactionService);
  });
});
