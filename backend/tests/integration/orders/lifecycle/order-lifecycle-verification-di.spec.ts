import { ServiceUnavailableException } from "@nestjs/common";
import { MODULE_METADATA } from "@nestjs/common/constants";
import { ConfigModule } from "@nestjs/config";
import { Test } from "@nestjs/testing";

import { CommonModule } from "../../../../src/common/common.module";
import { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import { OrdersModule } from "../../../../src/modules/orders/orders.module";

import {
  OrderLifecycleEvidenceProvider,
  OrderLifecycleVerificationService,
} from "../../../../src/modules/orders/lifecycle/order-lifecycle-verification.service";

import { OrderLifecycleKiotVietSourceService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-kiotviet-source.service";

import { OrderLifecycleInventoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-inventory.service";
import { OrderLifecyclePaymentService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-payment.service";
import { OrderLifecyclePromotionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-promotion.service";

const providers = [
  OrderLifecycleEvidenceProvider,
  OrderLifecycleVerificationService,
  OrderLifecycleKiotVietSourceService,
];

describe("M06 lifecycle verification dependency injection", () => {
  it.each(providers)("registers %p exactly once", (provider) => {
    const registered = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OrdersModule,
    ) as unknown[];

    expect(registered.filter((item) => item === provider)).toHaveLength(1);
  });

  it("keeps trusted verification providers internal", () => {
    const exported = (Reflect.getMetadata(
      MODULE_METADATA.EXPORTS,
      OrdersModule,
    ) ?? []) as unknown[];

    for (const provider of providers) {
      expect(exported).not.toContain(provider);
    }
  });

  it("resolves all integration components and fails closed in OrdersModule", async () => {
    const prisma = {
      $connect: jest.fn(),
      $disconnect: jest.fn(),
      $transaction: jest.fn(),
    };

    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
        }),
        CommonModule,
        OrdersModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    try {
      const scoped = module.select(OrdersModule);

      const verification = scoped.get(OrderLifecycleVerificationService, {
        strict: true,
      });

      expect(verification).toBeInstanceOf(OrderLifecycleVerificationService);

      expect(
        scoped.get(OrderLifecycleEvidenceProvider, { strict: true }),
      ).toBeInstanceOf(OrderLifecycleEvidenceProvider);

      expect(
        scoped.get(OrderLifecycleKiotVietSourceService, { strict: true }),
      ).toBeInstanceOf(OrderLifecycleKiotVietSourceService);

      expect(
        scoped.get(OrderLifecycleInventoryService, { strict: true }),
      ).toBeInstanceOf(OrderLifecycleInventoryService);

      expect(
        scoped.get(OrderLifecyclePaymentService, { strict: true }),
      ).toBeInstanceOf(OrderLifecyclePaymentService);

      expect(
        scoped.get(OrderLifecyclePromotionService, { strict: true }),
      ).toBeInstanceOf(OrderLifecyclePromotionService);

      await expect(
        verification.prepare({
          orderId: 10,
          expectedVersion: 3,
          sourceEventId: "integration-di-001",
        }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);

      expect(prisma.$connect).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    } finally {
      await module.close();
    }
  });
});
