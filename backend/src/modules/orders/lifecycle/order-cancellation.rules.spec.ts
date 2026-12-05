import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import {
  evaluateOrderCancellation,
  type CancellationOrderState,
  type CancellationEvidence,
} from './order-cancellation.rules';

const deadline = new Date('2026-12-01T00:15:00.000Z');

function order(
  overrides: Partial<CancellationOrderState> = {},
): CancellationOrderState {
  return {
    status: 'AWAITING_CONFIRMATION',
    deliveryStatus: 'NOT_SHIPPED',
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    paymentExpiresAt: null,
    deliveredAt: null,
    ...overrides,
  };
}

function momo(
  overrides: Partial<CancellationOrderState> = {},
): CancellationOrderState {
  return order({
    status: 'AWAITING_PAYMENT',
    paymentMethod: 'MOMO',
    paymentExpiresAt: deadline,
    ...overrides,
  });
}

const kiot = {
  source: 'KIOTVIET',
  verified: true,
  reason: 'Customer requested cancellation',
} as const;

const expired = {
  source: 'PAYMENT_EXPIRED',
  verified: true,
  paymentOutcome: 'NOT_COLLECTED',
  now: deadline,
} as const;

describe('M06 order cancellation rules', () => {
  it.each([
    'AWAITING_CONFIRMATION',
    'CONFIRMED',
  ])('allows verified operational cancellation from %s', status => {
    expect(
      evaluateOrderCancellation(order({ status }), kiot),
    ).toEqual({
      status: 'CANCELLED',
      reason: kiot.reason,
      historySource: 'KIOTVIET',
    });
  });

  it.each([
    'AWAITING_PAYMENT',
    'PREPARING',
    'SHIPPING',
    'DELIVERED',
    'CANCELLED',
    'DELIVERY_UNSUCCESSFUL',
  ])('rejects operational cancellation from %s', status => {
    expect(() =>
      evaluateOrderCancellation(order({ status }), kiot),
    ).toThrow(ConflictException);
  });

  it('rejects unverified KiotViet evidence', () => {
    expect(() =>
      evaluateOrderCancellation(order(), {
        ...kiot,
        verified: false,
      }),
    ).toThrow(ConflictException);
  });

  it.each(['', ' ', '\n'])(
    'requires a nonblank cancellation reason %p',
    reason => {
      expect(() =>
        evaluateOrderCancellation(order(), { ...kiot, reason }),
      ).toThrow(BadRequestException);
    },
  );

  it('normalizes surrounding reason whitespace', () => {
    expect(
      evaluateOrderCancellation(order(), {
        ...kiot,
        reason: '  Reason  ',
      }).reason,
    ).toBe('Reason');
  });

  it.each([
    'IN_TRANSIT',
    'FAILED',
    'RETURNING',
    'RETURNED',
    'DELIVERED',
  ])('rejects cancellation for delivery status %s', deliveryStatus => {
    expect(() =>
      evaluateOrderCancellation(
        order({ deliveryStatus }),
        kiot,
      ),
    ).toThrow(ConflictException);
  });

  it('rejects an order with prior successful delivery', () => {
    expect(() =>
      evaluateOrderCancellation(
        order({ deliveredAt: new Date() }),
        kiot,
      ),
    ).toThrow(ConflictException);
  });

  it('allows paid operational cancellation without changing payment', () => {
    const state = order({
      paymentMethod: 'MOMO',
      paymentStatus: 'PAID',
    });

    expect(
      evaluateOrderCancellation(state, kiot).status,
    ).toBe('CANCELLED');

    expect(state.paymentStatus).toBe('PAID');
  });

  it('allows verified expiry at the exact deadline', () => {
    expect(
      evaluateOrderCancellation(momo(), expired),
    ).toEqual({
      status: 'CANCELLED',
      reason: 'Payment expired',
      historySource: 'SYSTEM',
    });
  });

  it('allows verified expiry after the deadline', () => {
    expect(
      evaluateOrderCancellation(momo(), {
        ...expired,
        now: new Date(deadline.getTime() + 1),
      }).status,
    ).toBe('CANCELLED');
  });

  it('rejects expiry before the deadline', () => {
    expect(() =>
      evaluateOrderCancellation(momo(), {
        ...expired,
        now: new Date(deadline.getTime() - 1),
      }),
    ).toThrow(ConflictException);
  });

  it.each(['UNKNOWN', 'COLLECTED'] as const)(
    'rejects expiry with payment outcome %s',
    paymentOutcome => {
      expect(() =>
        evaluateOrderCancellation(momo(), {
          ...expired,
          paymentOutcome,
        }),
      ).toThrow(ConflictException);
    },
  );

  it.each([
    { paymentStatus: 'PAID' },
    { paymentStatus: 'NEEDS_RECONCILIATION' },
    { paymentMethod: 'COD' },
    { status: 'AWAITING_CONFIRMATION' },
    { status: 'CANCELLED' },
    { paymentExpiresAt: null },
    { paymentExpiresAt: new Date(NaN) },
  ])('rejects ineligible expiry state %j', overrides => {
    expect(() =>
      evaluateOrderCancellation(momo(overrides), expired),
    ).toThrow(ConflictException);
  });

  it('rejects unverified payment expiry', () => {
    expect(() =>
      evaluateOrderCancellation(momo(), {
        ...expired,
        verified: false,
      }),
    ).toThrow(ConflictException);
  });

  it('rejects an invalid evaluation time', () => {
    expect(() =>
      evaluateOrderCancellation(momo(), {
        ...expired,
        now: new Date(NaN),
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects unsupported cancellation sources', () => {
    const invalid = {
      source: 'PAYMENT_FAILED',
      verified: true,
    } as unknown as CancellationEvidence;

    expect(() =>
      evaluateOrderCancellation(momo(), invalid),
    ).toThrow(BadRequestException);
  });

  it('does not mutate the supplied order or evidence', () => {
    const state = Object.freeze(momo());
    const evidence = Object.freeze({ ...expired });

    evaluateOrderCancellation(state, evidence);

    expect(state.status).toBe('AWAITING_PAYMENT');
    expect(state.paymentStatus).toBe('UNPAID');
    expect(evidence.source).toBe('PAYMENT_EXPIRED');
  });
});
