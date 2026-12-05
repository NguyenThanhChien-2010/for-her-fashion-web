import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import {
  evaluateDeliveryFailure,
  type DeliveryFailureOrderState,
  type DeliveryFailureEvidence,
} from './order-delivery-failure.rules';

const occurredAt = new Date('2026-12-01T09:00:00.000Z');

function order(
  overrides: Partial<DeliveryFailureOrderState> = {},
): DeliveryFailureOrderState {
  return {
    status: 'SHIPPING',
    deliveryStatus: 'IN_TRANSIT',
    deliveredAt: null,
    deliveryUnsuccessfulAt: null,
    ...overrides,
  };
}

const failed = {
  source: 'KIOTVIET',
  verified: true,
  kind: 'FAILED',
  occurredAt,
} as const;

const returning = {
  ...failed,
  kind: 'RETURNING',
} as const;

const received = {
  ...failed,
  kind: 'RETURN_RECEIVED',
  deliveryTerminated: true,
  receiptVerified: true,
} as const;

describe('M06 delivery failure rules', () => {
  it.each(['IN_TRANSIT', 'FAILED'])(
    'keeps SHIPPING for failed delivery from %s',
    deliveryStatus => {
      expect(
        evaluateDeliveryFailure(
          order({ deliveryStatus }),
          failed,
        ),
      ).toEqual({
        status: 'SHIPPING',
        deliveryStatus: 'FAILED',
        deliveryUnsuccessfulAt: null,
        historySource: 'KIOTVIET',
        requiresReturnReconciliation: false,
      });
    },
  );

  it.each(['IN_TRANSIT', 'FAILED', 'RETURNING'])(
    'keeps SHIPPING while returning from %s',
    deliveryStatus => {
      expect(
        evaluateDeliveryFailure(
          order({ deliveryStatus }),
          returning,
        ),
      ).toEqual({
        status: 'SHIPPING',
        deliveryStatus: 'RETURNING',
        deliveryUnsuccessfulAt: null,
        historySource: 'KIOTVIET',
        requiresReturnReconciliation: false,
      });
    },
  );

  it.each(['IN_TRANSIT', 'FAILED', 'RETURNING'])(
    'finalizes verified return receipt from %s',
    deliveryStatus => {
      expect(
        evaluateDeliveryFailure(
          order({ deliveryStatus }),
          received,
        ),
      ).toEqual({
        status: 'DELIVERY_UNSUCCESSFUL',
        deliveryStatus: 'RETURNED',
        deliveryUnsuccessfulAt: occurredAt,
        historySource: 'KIOTVIET',
        requiresReturnReconciliation: true,
      });
    },
  );

  it('rejects regression from RETURNING to FAILED', () => {
    expect(() =>
      evaluateDeliveryFailure(
        order({ deliveryStatus: 'RETURNING' }),
        failed,
      ),
    ).toThrow(ConflictException);
  });

  it.each([
    'AWAITING_PAYMENT',
    'AWAITING_CONFIRMATION',
    'CONFIRMED',
    'PREPARING',
    'DELIVERED',
    'CANCELLED',
    'DELIVERY_UNSUCCESSFUL',
  ])('rejects delivery failure from order status %s', status => {
    expect(() =>
      evaluateDeliveryFailure(order({ status }), received),
    ).toThrow(ConflictException);
  });

  it.each(['NOT_SHIPPED', 'DELIVERED', 'RETURNED', 'UNKNOWN'])(
    'rejects incompatible delivery status %s',
    deliveryStatus => {
      expect(() =>
        evaluateDeliveryFailure(
          order({ deliveryStatus }),
          received,
        ),
      ).toThrow(ConflictException);
    },
  );

  it.each([failed, returning, received])(
    'rejects unverified event $kind',
    evidence => {
      expect(() =>
        evaluateDeliveryFailure(order(), {
          ...evidence,
          verified: false,
        }),
      ).toThrow(ConflictException);
    },
  );

  it.each([
    { deliveryTerminated: false, receiptVerified: true },
    { deliveryTerminated: true, receiptVerified: false },
    { deliveryTerminated: false, receiptVerified: false },
  ])('requires both termination and receipt verification %j', flags => {
    expect(() =>
      evaluateDeliveryFailure(order(), {
        ...received,
        ...flags,
      }),
    ).toThrow(ConflictException);
  });

  it('rejects an order with previous successful delivery', () => {
    expect(() =>
      evaluateDeliveryFailure(
        order({ deliveredAt: occurredAt }),
        received,
      ),
    ).toThrow(ConflictException);
  });

  it('rejects an already finalized unsuccessful delivery', () => {
    expect(() =>
      evaluateDeliveryFailure(
        order({ deliveryUnsuccessfulAt: occurredAt }),
        received,
      ),
    ).toThrow(ConflictException);
  });

  it('rejects invalid event time', () => {
    expect(() =>
      evaluateDeliveryFailure(order(), {
        ...received,
        occurredAt: new Date(NaN),
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects unsupported delivery source', () => {
    const invalid = {
      ...failed,
      source: 'ADMIN',
    } as unknown as DeliveryFailureEvidence;

    expect(() =>
      evaluateDeliveryFailure(order(), invalid),
    ).toThrow(BadRequestException);
  });

  it('rejects unknown event kind', () => {
    const invalid = {
      ...failed,
      kind: 'UNKNOWN',
    } as unknown as DeliveryFailureEvidence;

    expect(() =>
      evaluateDeliveryFailure(order(), invalid),
    ).toThrow(BadRequestException);
  });

  it('does not mutate the supplied state or evidence', () => {
    const state = Object.freeze(order());
    const evidence = Object.freeze({ ...received });

    const result = evaluateDeliveryFailure(state, evidence);

    expect(state.status).toBe('SHIPPING');
    expect(state.deliveryStatus).toBe('IN_TRANSIT');
    expect(state.deliveryUnsuccessfulAt).toBeNull();

    expect(result.deliveryUnsuccessfulAt)
      .not.toBe(evidence.occurredAt);

    expect(result.deliveryUnsuccessfulAt)
      .toEqual(evidence.occurredAt);
  });
});
