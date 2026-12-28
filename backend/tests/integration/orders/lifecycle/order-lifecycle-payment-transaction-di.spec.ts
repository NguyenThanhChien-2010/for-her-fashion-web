import { ServiceUnavailableException } from "@nestjs/common";
import { MODULE_METADATA } from "@nestjs/common/constants";
import { ConfigModule } from "@nestjs/config";
import { Test } from "@nestjs/testing";

import { CommonModule } from "../../../../src/common/common.module";
import { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import { OrdersModule } from "../../../../src/modules/orders/orders.module";

import { OrderLifecyclePaymentTransactionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-payment-transaction.service";
import { OrderLifecycleVerificationService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-verification.service";
import { OrderLifecyclePaymentService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-payment.service";
import { OrderLifecycleInventoryService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-inventory.service";
import { OrderLifecyclePromotionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-promotion.service";
import { OrderLifecycleReplayService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-replay.service";
import { OrderLifecycleOrchestrationService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-orchestration.service";
import { OrderLifecycleReplayTransactionService } from "../../../../src/modules/orders/lifecycle/order-lifecycle-replay-transaction.service";

describe("M06 payment transaction dependency injection", () => {
  it("registers the new transaction owner exactly once", () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OrdersModule,
    ) as unknown[];

    expect(
      providers.filter(
        (provider) => provider === OrderLifecyclePaymentTransactionService,
      ),
    ).toHaveLength(1);
  });

  it("keeps both transaction owners internal", () => {
    const exported = (Reflect.getMetadata(
      MODULE_METADATA.EXPORTS,
      OrdersModule,
    ) ?? []) as unknown[];

    expect(exported).not.toContain(OrderLifecyclePaymentTransactionService);

    expect(exported).not.toContain(OrderLifecycleReplayTransactionService);
  });

  it("uses the complete guarded dependency chain", () => {
    const dependencies = Reflect.getMetadata(
      "design:paramtypes",
      OrderLifecyclePaymentTransactionService,
    ) as unknown[];

    expect(dependencies).toEqual([
      PrismaService,
      OrderLifecycleVerificationService,
      OrderLifecyclePaymentService,
      OrderLifecycleReplayService,
      OrderLifecycleOrchestrationService,
      OrderLifecycleInventoryService,
      OrderLifecyclePromotionService,
    ]);
  });

  it("does not register the transaction owner as a controller", () => {
    const controllers = Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      OrdersModule,
    ) as unknown[];

    expect(controllers).not.toContain(OrderLifecyclePaymentTransactionService);

    expect(controllers).toHaveLength(5);
  });

  it("resolves the real module and blocks execution without trusted evidence", async () => {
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

      const service = scoped.get(OrderLifecyclePaymentTransactionService, {
        strict: true,
      });

      expect(service).toBeInstanceOf(OrderLifecyclePaymentTransactionService);

      const query = {
        orderId: 10,
        expectedVersion: 3,
        sourceEventId: "payment-di-001",
      };

      await expect(service.execute(query)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.$connect).not.toHaveBeenCalled();
    } finally {
      await module.close();
    }
  });

  it("does not trust verification flags supplied by a caller", async () => {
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
      const service = module
        .select(OrdersModule)
        .get(OrderLifecyclePaymentTransactionService, { strict: true });

      const incoming = {
        orderId: 10,
        expectedVersion: 3,
        sourceEventId: "payment-di-002",
        sourceVerified: true,
        paymentVerified: true,
      };

      await expect(service.execute(incoming)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(prisma.$transaction).not.toHaveBeenCalled();
    } finally {
      await module.close();
    }
  });
});
