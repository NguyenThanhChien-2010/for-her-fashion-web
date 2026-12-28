import { Prisma } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';
import { MembershipService } from '../../../../src/modules/membership/history/membership.service';
import { PrismaService } from '../../../../src/modules/prisma/prisma.service';
import { MembershipPolicyService } from '../../../../src/modules/membership/policy/membership-policy.service';
function setup(orderUser = 8) {
 const tx = {
  user: { findFirst: jest.fn().mockResolvedValue({ id: 8 }) },
  memberProfile: { findUnique: jest.fn().mockResolvedValue({ id: 2 }) },
  loyaltyEntry: { count: jest.fn().mockResolvedValue(1), findMany: jest.fn().mockResolvedValue([{
   id: 1, type: 'REVERSE', sourceEventKey: 'return', sourceInvoiceId: null, occurredAt: new Date(),
   spentDelta: new Prisma.Decimal(-100), balanceSpent: new Prisma.Decimal(900), tierAfter: 'LOYAL',
   order: { id: 3, userId: orderUser, code: 'FH3', createdAt: new Date(), items: [{ id: 1, productName: 'Áo dài', colorName: 'Xám', sizeCode: 'S', quantity: 1, unitPrice: new Prisma.Decimal(1000), netAmount: new Prisma.Decimal(900) }] },
  }]) },
 };
 const prisma = { $transaction: (fn: (value: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
 const policies = { getCurrent: jest.fn().mockResolvedValue({ tiers: [{ tier: 'LOYAL', displayName: 'Thân thiết' }] }) } as unknown as MembershipPolicyService;
 return { tx, service: new MembershipService(prisma, policies) };
}
describe('Account loyalty detail history', () => {
 it('returns linked order net amounts and ledger balance without recalculation', async () => {
  const { service } = setup(); const result = await service.getAccountDetailHistory(8, { page: 1, limit: 10 });
  expect(result.items[0]).toMatchObject({ orderCode: 'Chờ đồng bộ', productAmount: 900, spentDelta: -100, balanceSpent: 900, tierName: 'Thân thiết', products: [{ name: 'Áo dài', amount: 900 }] });
 });
 it('does not expose a linked order belonging to another customer', async () => {
  const { service } = setup(9); const result = await service.getAccountDetailHistory(8, { page: 1, limit: 10 });
  expect(result.items[0]).toMatchObject({ orderId: null, orderedAt: null, productAmount: null, products: [] });
 });
 it('rejects missing customers and returns empty history without a member profile', async () => {
  const { service, tx } = setup(); tx.memberProfile.findUnique.mockResolvedValue(null);
  expect((await service.getAccountDetailHistory(8, { page: 1, limit: 10 })).pagination.total).toBe(0);
  tx.user.findFirst.mockResolvedValue(null);
  await expect(service.getAccountDetailHistory(8, { page: 1, limit: 10 })).rejects.toBeInstanceOf(NotFoundException);
 });
});
