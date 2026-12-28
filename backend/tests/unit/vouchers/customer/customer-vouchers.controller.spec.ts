import { UserRole } from '@prisma/client';
import { ROLES_KEY } from '../../../../src/common/decorators/roles.decorator';
import type { PrismaService } from '../../../../src/modules/prisma/prisma.service';
import { CustomerVouchersController } from '../../../../src/modules/vouchers/customer/customer-vouchers.controller';

describe('Customer vouchers', () => {
  it('restricts voucher discovery to customers', () => {
    expect(Reflect.getMetadata(ROLES_KEY, CustomerVouchersController)).toEqual([UserRole.CUSTOMER]);
  });

  it.each(['wallet', 'checkout'] as const)('filters active offers for %s only', async placement => {
    const endsAt = new Date('2030-01-01T00:00:00Z');
    const findMany = jest.fn().mockResolvedValue([{
      code: 'TEST', discountValue: '10.00', minOrderAmount: '100000', maxDiscount: null, endsAt,
      version: 2, isActive: true,
    }]);
    const controller = new CustomerVouchersController({ voucher: { findMany } } as unknown as PrismaService);
    expect(await controller[placement]()).toEqual([{
      code: 'TEST', percent: 10, minSubtotal: 100000, maxDiscountAmount: null, endsAt: endsAt.toISOString(),
    }]);
    const { where } = findMany.mock.calls[0][0];
    expect(where).toMatchObject({
      isActive: true, discountType: 'PERCENT',
      startsAt: { lte: expect.any(Date) }, endsAt: { gt: where.startsAt.lte },
      [placement === 'wallet' ? 'showInWallet' : 'showAtCheckout']: true,
    });
    expect(where).not.toHaveProperty(placement === 'wallet' ? 'showAtCheckout' : 'showInWallet');
  });
});
