import { Prisma } from '@prisma/client';
import { initialPolicy } from '../../../../src/modules/membership/shared/membership.rules';
import { MembershipBenefitsService } from '../../../../src/modules/membership/benefits/membership-benefits.service';

describe('Birthday discount using the registered date', () => {
  const profile = {
    id: 1, sourceCustomerId: '77', sourceSyncStatus: 'CONFIRMED',
    sourceEmailVerifiedAt: new Date(), verifiedPhone: null,
    dateOfBirth: new Date('2000-12-15'), dateOfBirthVerifiedAt: null,
    totalSpent: new Prisma.Decimal(3000000),
  };
  const findUnique = jest.fn();
  const service = new MembershipBenefitsService({
    memberProfile: { findUnique }, birthdayUsage: { findUnique: jest.fn().mockResolvedValue(null) },
  } as never, { getCurrent: async () => ({ ...initialPolicy, tiers: [] }) } as never);
  const input = {
    userId: 1, promotionType: 'BIRTHDAY',
    lines: [{ quantity: 1, originalUnitPrice: 500000, unitPrice: 500000, discountPercent: 0 }],
    birthdayVerification: { sourceCustomerId: '77', birthdayYear: 2026, status: 'CLEAR' },
  } as const;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-20T00:00:00Z'));
    findUnique.mockResolvedValue(profile);
  });
  afterEach(() => { jest.useRealTimers(); });

  it('grants 10% without an admin date confirmation', async () => {
    await expect(service.evaluate(input)).resolves.toMatchObject({
      eligible: true, discountAmount: 50000, requiresVerification: false,
    });
  });

  it.each([{ dateOfBirth: null }, { dateOfBirth: new Date('2000-10-20') },
    { totalSpent: new Prisma.Decimal(0) }, { sourceSyncStatus: 'PENDING' }])(
    'keeps other eligibility checks %#', async change => {
      findUnique.mockResolvedValue({ ...profile, ...change });
      await expect(service.evaluate(input)).resolves.toMatchObject({ eligible: false });
    });

  it.each(['PENDING', 'USED'] as const)('requires unused KiotViet history (%s)', async status => {
    await expect(service.evaluate({
      ...input, birthdayVerification: { ...input.birthdayVerification, status },
    })).resolves.toMatchObject({ eligible: false });
  });
});
