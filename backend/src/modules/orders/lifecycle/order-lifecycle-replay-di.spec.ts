import { MODULE_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';

import { PrismaService } from '../../prisma/prisma.service';
import { OrdersModule } from '../orders.module';

import {
  OrderLifecyclePersistenceService,
} from './order-lifecycle-persistence.service';

import {
  OrderLifecycleHistoryService,
} from './order-lifecycle-history.service';

import {
  OrderDeliveryReceiptService,
} from './order-delivery-receipt.service';

import {
  OrderDeliveryReturnService,
} from './order-delivery-return.service';

import {
  OrderLifecycleOutboxService,
} from './order-lifecycle-outbox.service';

import {
  OrderLifecycleOrchestrationService,
} from './order-lifecycle-orchestration.service';

import {
  OrderLifecycleTransactionService,
} from './order-lifecycle-transaction.service';

import { OrderLifecycleReplayService } from './order-lifecycle-replay.service';
import { OrderLifecycleReplayTransactionService } from './order-lifecycle-replay-transaction.service';
import { OrderLifecyclePaymentTransactionService } from './order-lifecycle-payment-transaction.service';

const lifecycleProviders = [
  OrderLifecycleReplayService,
  OrderLifecyclePersistenceService,
  OrderLifecycleHistoryService,
  OrderDeliveryReceiptService,
  OrderDeliveryReturnService,
  OrderLifecycleOutboxService,
  OrderLifecycleOrchestrationService,
];

describe('M06 lifecycle replay dependency injection', () => {
  it.each(lifecycleProviders)(
    'registers %p exactly once in OrdersModule',
    provider => {
      const registered = Reflect.getMetadata(
        MODULE_METADATA.PROVIDERS,
        OrdersModule,
      ) as unknown[];

      expect(
        registered.filter(item => item === provider),
      ).toHaveLength(1);
    },
  );

  it('does not register the original legacy transaction owner', () => {
    const registered = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OrdersModule,
    ) as unknown[];

    expect(registered).not.toContain(
      OrderLifecycleTransactionService,
    );
  });

  it('does not register the boolean-based replay transaction owner', () => {
    const registered = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OrdersModule,
    ) as unknown[];

    expect(registered).not.toContain(
      OrderLifecycleReplayTransactionService,
    );
  });

  it('registers the guarded payment transaction owner exactly once', () => {
    const registered = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OrdersModule,
    ) as unknown[];

    expect(
      registered.filter(
        item =>
          item === OrderLifecyclePaymentTransactionService,
      ),
    ).toHaveLength(1);
  });

  it('resolves the real lifecycle dependency chain', async () => {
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
        expect(
          testingModule.get(provider),
        ).toBeInstanceOf(provider);
      }

      expect(
        prisma.$transaction,
      ).not.toHaveBeenCalled();
    } finally {
      await testingModule.close();
    }
  });

  it('keeps all lifecycle providers internal', () => {
    const exported = (
      Reflect.getMetadata(
        MODULE_METADATA.EXPORTS,
        OrdersModule,
      ) ?? []
    ) as unknown[];

    for (const provider of [
      ...lifecycleProviders,
      OrderLifecycleTransactionService,
      OrderLifecycleReplayTransactionService,
      OrderLifecyclePaymentTransactionService,
    ]) {
      expect(exported).not.toContain(provider);
    }
  });
});
