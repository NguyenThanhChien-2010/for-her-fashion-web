import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../../../src/modules/prisma/prisma.service';
import type { KiotVietClient } from '../../../../src/modules/kiotviet/client/kiotviet-client.service';
import { BirthdayVerificationService } from '../../../../src/modules/kiotviet/birthday/birthday-verification.service';

describe('KiotViet birthday verification', () => {
  const get = jest.fn();
  const findFirst = jest.fn();
  const findUnique = jest.fn();
  const service = new BirthdayVerificationService(
    { memberProfile: { findUnique }, checkoutQuote: { findFirst } } as unknown as PrismaService,
    { get } as unknown as KiotVietClient,
    { get: () => true } as unknown as ConfigService,
  );
  const invoice = {
    id: 1, status: 1, customerId: 77, purchaseDate: '2026-12-02T10:00:00', description: '',
  };
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-04T00:00:00Z'));
    jest.resetAllMocks();
    findUnique.mockResolvedValue({
      sourceCustomerId: '77', verifiedPhone: '0900000000', sourceSyncStatus: 'CONFIRMED',
      dateOfBirth: new Date('2000-12-05'),
    });
  });
  afterEach(() => { jest.useRealTimers(); });

  it('checks all pages and rechecks usage when placing an order', async () => {
    get.mockResolvedValueOnce({ total: 0, data: [] });
    expect((await service.verify(7))?.status).toBe('CLEAR');
    expect(get).toHaveBeenCalledWith('/invoices', expect.objectContaining({
      customerIds: ['77'], fromPurchaseDate: '2026-12-01T00:00:00',
    }));
    findFirst.mockResolvedValue({ id: 12 });
    get.mockResolvedValueOnce({ total: 2, data: [invoice] })
      .mockResolvedValueOnce({ total: 2, data: [{ ...invoice, id: 2, description: 'Ưu đãi SINH NHẬT 10%' }] });
    expect((await service.forOrder(7, '12'))?.status).toBe('USED');
    expect(get).toHaveBeenLastCalledWith('/invoices', expect.objectContaining({ currentItem: 1 }));
  });

  it('ignores cancelled invoices', async () => {
    get.mockResolvedValue({ total: 1, data: [{ ...invoice, status: 2, description: 'Sinh nhật' }] });
    expect((await service.verify(7))?.status).toBe('CLEAR');
  });

  it.each([
    { total: 1, data: [] },
    { total: 2, data: [invoice, invoice] },
    { total: 1, data: [{ ...invoice, customerId: 78 }] },
    { total: 1, data: [{ ...invoice, description: undefined }] },
  ])('does not grant on incomplete or mismatched evidence %#', async result => {
    get.mockResolvedValue(result);
    expect((await service.verify(7))?.status).toBe('PENDING');
  });

  it('skips unrelated orders and unverified profiles', async () => {
    findFirst.mockResolvedValue(null);
    await service.forOrder(7, '12');
    expect(findUnique).not.toHaveBeenCalled();
    findUnique.mockResolvedValue(null);
    await service.verify(7);
    expect(get).not.toHaveBeenCalled();
  });
});
