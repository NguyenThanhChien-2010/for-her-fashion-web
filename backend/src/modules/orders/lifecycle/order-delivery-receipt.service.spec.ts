
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import type { Prisma } from '@prisma/client';

import {
  OrderDeliveryReceiptService,
} from './order-delivery-receipt.service';

const receivedAt = new Date('2026-12-01T09:00:00Z');

function fixture() {
  return {
    id: 7,
    orderId: 1,
    sourceKey: 'M06-RECEIPT-7',
    kiotDocumentId: 'KV-RETURN-7',
    receivedAt,
    actorId: null,
    items: [
      {
        id: 11,
        receiptId: 7,
        orderItemId: 21,
        receivedQuantity: 2,
        resalableQuantity: 1,
        orderItem: {
          id: 21,
          orderId: 1,
          variantId: 31,
          quantity: 2,
        },
      },
    ],
  };
}

describe('M06 delivery receipt validation', () => {
  const service = new OrderDeliveryReceiptService();
  const findUnique = jest.fn();
  const findMany = jest.fn();

  const tx = {
    deliveryReturnReceipt: { findUnique },
    deliveryReturnItem: { findMany },
  } as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    jest.resetAllMocks();
    findUnique.mockResolvedValue(fixture());
    findMany.mockImplementation(async () => {
      const data = await (findUnique.mock.results[0].value as Promise<ReturnType<typeof fixture>>);
      return data.items.map(item => ({ ...item, receipt: { orderId: data.orderId } }));
    });
  });

  function validate() {
    return service.validate(
      tx,
      1,
      7,
      'KV-RETURN-7',
    );
  }

  it('validates an existing receipt and its quantities', async () => {
    expect(await validate()).toEqual({
      orderId: 1,
      receiptId: 7,
      sourceDocumentId: 'KV-RETURN-7',
      receivedAt,
      receivedQuantity: 2,
      resalableQuantity: 1,
    });

    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 7 },
      include: {
        items: {
          include: {
            orderItem: true,
          },
        },
      },
    });
  });

  it('accepts received goods with no resalable quantity', async () => {
    const data = fixture();
    data.items[0].resalableQuantity = 0;

    findUnique.mockResolvedValue(data);

    expect((await validate()).resalableQuantity).toBe(0);
  });

  it.each<[number, number]>([
    [0, 7],
    [-1, 7],
    [1.5, 7],
    [2147483648, 7],
    [1, 0],
    [1, 2147483648],
  ])('rejects invalid identifiers %p %p', async (orderId, receiptId) => {
    await expect(
      service.validate(
        tx,
        orderId,
        receiptId,
        'KV-RETURN-7',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findUnique).not.toHaveBeenCalled();
  });

  it.each([
    '',
    ' ',
    ' KV-RETURN-7',
    'a'.repeat(101),
  ])('rejects invalid document ID %p', async documentId => {
    await expect(
      service.validate(tx, 1, 7, documentId),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(findUnique).not.toHaveBeenCalled();
  });

  it('rejects a missing receipt', async () => {
    findUnique.mockResolvedValue(null);

    await expect(validate())
      .rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a mismatched receipt ID', async () => {
    findUnique.mockResolvedValue({
      ...fixture(),
      id: 8,
    });

    await expect(validate())
      .rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a receipt belonging to another order', async () => {
    findUnique.mockResolvedValue({
      ...fixture(),
      orderId: 2,
    });

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a different source document', async () => {
    findUnique.mockResolvedValue({
      ...fixture(),
      kiotDocumentId: 'OTHER-DOCUMENT',
    });

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it.each([
    new Date(NaN),
    new Date('9999-01-01T00:00:00Z'),
  ])('rejects invalid receipt time %p', async date => {
    findUnique.mockResolvedValue({
      ...fixture(),
      receivedAt: date,
    });

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an empty source key', async () => {
    findUnique.mockResolvedValue({
      ...fixture(),
      sourceKey: '',
    });

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an empty receipt', async () => {
    findUnique.mockResolvedValue({
      ...fixture(),
      items: [],
    });

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a foreign order item', async () => {
    const data = fixture();
    data.items[0].orderItem.orderId = 99;

    findUnique.mockResolvedValue(data);

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a foreign receipt item', async () => {
    const data = fixture();
    data.items[0].receiptId = 99;

    findUnique.mockResolvedValue(data);

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects inconsistent order item identity', async () => {
    const data = fixture();
    data.items[0].orderItemId = 99;

    findUnique.mockResolvedValue(data);

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects duplicate order items', async () => {
    const data = fixture();

    data.items.push({
      ...data.items[0],
      id: 12,
    });

    findUnique.mockResolvedValue(data);

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects received quantity exceeding ordered quantity', async () => {
    const data = fixture();
    data.items[0].receivedQuantity = 3;

    findUnique.mockResolvedValue(data);

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects resalable quantity exceeding received quantity', async () => {
    const data = fixture();
    data.items[0].resalableQuantity = 3;

    findUnique.mockResolvedValue(data);

    await expect(validate())
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects negative received quantity', async () => {
    const data = fixture();
    data.items[0].receivedQuantity = -1;

    findUnique.mockResolvedValue(data);

    await expect(validate())
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a receipt without received goods', async () => {
    const data = fixture();

    data.items[0].receivedQuantity = 0;
    data.items[0].resalableQuantity = 0;

    findUnique.mockResolvedValue(data);

    await expect(validate())
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('returns an independent receipt timestamp', async () => {
    const result = await validate();

    expect(result.receivedAt).toEqual(receivedAt);
    expect(result.receivedAt).not.toBe(receivedAt);
  });

  it('propagates repository failures', async () => {
    const failure = new Error('Receipt repository failed');

    findUnique.mockRejectedValueOnce(failure);

    await expect(validate()).rejects.toBe(failure);
  });
  function cumulativeRows(first: number, second: number) {
    const data = fixture();
    data.items[0].receivedQuantity = first;
    data.items[0].resalableQuantity = Math.min(first, 1);
    findUnique.mockResolvedValue(data);
    const row = { ...data.items[0], receipt: { orderId: 1 } };
    return [row, {
      ...row,
      id: 12,
      receiptId: 8,
      receivedQuantity: second,
      resalableQuantity: Math.min(second, 1),
    }];
  }

  it('accepts cumulative quantity exactly equal to ordered quantity', async () => {
    findMany.mockResolvedValue(cumulativeRows(1, 1));
    expect((await validate()).receivedQuantity).toBe(1);
  });

  it('rejects cumulative quantity above ordered quantity', async () => {
    findMany.mockResolvedValue(cumulativeRows(2, 1));
    await expect(validate()).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a foreign receipt referencing this order item', async () => {
    const rows = cumulativeRows(1, 1);
    rows[1].receipt.orderId = 99;
    findMany.mockResolvedValue(rows);
    await expect(validate()).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects missing current receipt rows', async () => {
    findMany.mockResolvedValue([]);
    await expect(validate()).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a changed current receipt quantity', async () => {
    const rows = cumulativeRows(1, 1);
    rows[0].receivedQuantity = 2;
    rows[1].receivedQuantity = 0;
    rows[1].resalableQuantity = 0;
    findMany.mockResolvedValue(rows);
    await expect(validate()).rejects.toBeInstanceOf(ConflictException);
  });

});
