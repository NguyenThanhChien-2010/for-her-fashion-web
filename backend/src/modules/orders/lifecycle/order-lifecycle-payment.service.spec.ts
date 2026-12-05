import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { OrderLifecyclePaymentService } from './order-lifecycle-payment.service';

describe('M06 local payment eligibility guard', () => {
  const service = new OrderLifecyclePaymentService();
  const now = new Date('2026-12-01T12:00:00.000Z');

  function fixture() {
    const order = {
      id: 1,
      version: 3,
      status: 'AWAITING_PAYMENT',
      paymentMethod: 'MOMO',
      paymentStatus: 'UNPAID',
      paymentExpiresAt: new Date(
        '2026-12-01T11:45:00.000Z',
      ),
      deliveryStatus: 'NOT_SHIPPED',
      deliveredAt: null as Date | null,
      paymentSummary: {
        status: 'UNPAID',
        paidAmount: new Prisma.Decimal(0),
        refundedAmount: new Prisma.Decimal(0),
        reservedRefundAmount: new Prisma.Decimal(0),
      },
    };

    const mock = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 1 }]),
      order: {
        findUnique: jest.fn().mockResolvedValue(order),
      },
      payment: {
        count: jest.fn().mockResolvedValue(0),
      },
      paymentReconciliationCase: {
        count: jest.fn().mockResolvedValue(0),
      },
    };

    return {
      order,
      mock,
      tx: mock as unknown as Prisma.TransactionClient,
    };
  }

  it('returns local eligibility but still requires provider verification', async () => {
    const { tx } = fixture();

    await expect(
      service.assertLocalExpiryEligibility(tx, 1, 3, now),
    ).resolves.toEqual({
      orderId: 1,
      version: 3,
      outcome: 'LOCAL_CHECKS_PASSED',
      requiresSourceVerification: true,
    });
  });

  it('locks the order before reading payment state', async () => {
    const { tx, mock } = fixture();

    await service.assertLocalExpiryEligibility(tx, 1, 3, now);

    expect(
      mock.$queryRaw.mock.invocationCallOrder[0],
    ).toBeLessThan(
      mock.order.findUnique.mock.invocationCallOrder[0],
    );

    expect(
      String(mock.$queryRaw.mock.calls[0][0]),
    ).toContain('FOR UPDATE');
  });

  it.each([0, -1, 1.5, 2147483648])(
    'rejects invalid order ID %s',
    async id => {
      const { tx, mock } = fixture();

      await expect(
        service.assertLocalExpiryEligibility(tx, id, 3, now),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(mock.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it('rejects an invalid evaluation date', async () => {
    const { tx } = fixture();

    await expect(
      service.assertLocalExpiryEligibility(
        tx, 1, 3, new Date(NaN),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a future evaluation time', async () => {
    const { tx } = fixture();

    await expect(
      service.assertLocalExpiryEligibility(
        tx, 1, 3, new Date(Date.now() + 60000),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a missing order lock', async () => {
    const { tx, mock } = fixture();

    mock.$queryRaw.mockResolvedValue([]);

    await expect(
      service.assertLocalExpiryEligibility(tx, 1, 3, now),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a stale version', async () => {
    const { tx } = fixture();

    await expect(
      service.assertLocalExpiryEligibility(tx, 1, 2, now),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it.each([
    ['status', 'CONFIRMED'],
    ['paymentMethod', 'COD'],
    ['paymentStatus', 'PAID'],
    ['paymentStatus', 'NEEDS_RECONCILIATION'],
    ['deliveryStatus', 'IN_TRANSIT'],
  ] as const)(
    'rejects incompatible %s=%s',
    async (field, value) => {
      const { tx, order } = fixture();

      order[field] = value;

      await expect(
        service.assertLocalExpiryEligibility(tx, 1, 3, now),
      ).rejects.toBeInstanceOf(ConflictException);
    },
  );

  it('rejects a deadline that has not been reached', async () => {
    const { tx, order } = fixture();

    order.paymentExpiresAt = new Date(
      now.getTime() + 60000,
    );

    await expect(
      service.assertLocalExpiryEligibility(tx, 1, 3, now),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a nonzero paid amount', async () => {
    const { tx, order } = fixture();

    order.paymentSummary.paidAmount =
      new Prisma.Decimal(1000);

    await expect(
      service.assertLocalExpiryEligibility(tx, 1, 3, now),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a reserved refund amount', async () => {
    const { tx, order } = fixture();

    order.paymentSummary.reservedRefundAmount =
      new Prisma.Decimal(1000);

    await expect(
      service.assertLocalExpiryEligibility(tx, 1, 3, now),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects unresolved payment attempts', async () => {
    const { tx, mock } = fixture();

    mock.payment.count.mockResolvedValue(1);

    await expect(
      service.assertLocalExpiryEligibility(tx, 1, 3, now),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(
      mock.paymentReconciliationCase.count,
    ).not.toHaveBeenCalled();
  });

  it('checks terminal status and verification of payment attempts', async () => {
    const { tx, mock } = fixture();

    await service.assertLocalExpiryEligibility(tx, 1, 3, now);

    expect(mock.payment.count).toHaveBeenCalledWith({
      where: {
        orderId: 1,
        OR: [
          { status: { notIn: ['FAILED', 'EXPIRED'] } },
          { paidAt: { not: null } },
          { verifiedAt: null },
          { refundedAmount: { not: 0 } },
          { reservedRefundAmount: { not: 0 } },
          { method: { not: 'MOMO' } },
        ],
      },
    });
  });

  it('rejects open payment reconciliation cases', async () => {
    const { tx, mock } = fixture();

    mock.paymentReconciliationCase.count.mockResolvedValue(1);

    await expect(
      service.assertLocalExpiryEligibility(tx, 1, 3, now),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('propagates database failures', async () => {
    const { tx, mock } = fixture();
    const failure = new Error('Test database failure');

    mock.payment.count.mockRejectedValue(failure);

    await expect(
      service.assertLocalExpiryEligibility(tx, 1, 3, now),
    ).rejects.toBe(failure);
  });
});
