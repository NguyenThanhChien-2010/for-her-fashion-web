import {
  lowerMembershipTier,
  membershipInactivityCutoff,
} from './membership.rules';

describe('membership inactivity rules', () => {
  it.each([
    ['SUPER_VIP', 'VIP'],
    ['VIP', 'LOYAL'],
    ['LOYAL', 'UNRANKED'],
    ['UNRANKED', undefined],
  ] as const)('lowers %s by exactly one tier', (tier, expected) => {
    expect(lowerMembershipTier(tier)).toBe(expected);
  });

  it('uses six calendar months and clamps month-end dates', () => {
    expect(
      membershipInactivityCutoff(new Date('2026-08-31T10:20:30.000Z')),
    ).toEqual(new Date('2026-02-28T10:20:30.000Z'));
    expect(
      membershipInactivityCutoff(new Date('2024-08-31T10:20:30.000Z')),
    ).toEqual(new Date('2024-02-29T10:20:30.000Z'));
  });
});
