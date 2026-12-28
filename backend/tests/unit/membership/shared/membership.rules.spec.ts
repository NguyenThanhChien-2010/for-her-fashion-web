import { birthdayCycle, initialPolicy } from '../../../../src/modules/membership/shared/membership.rules';

describe('birthdayCycle in Vietnam', () => {
  const policy = { ...initialPolicy, tiers: [] };

  it.each([
    ['01-01', '2025-12-31T16:59:59Z', false],
    ['01-01', '2025-12-31T17:00:00Z', true],
    ['12-31', '2025-12-31T17:00:00Z', false],
    ['06-03', '2026-05-31T12:00:00Z', false],
    ['06-28', '2026-06-30T17:00:00Z', false],
    ['05-16', '2026-05-01T00:00:00Z', true],
    ['05-16', '2026-05-31T16:59:59Z', true],
    ['05-17', '2026-05-01T00:00:00Z', false],
    ['05-15', '2026-05-31T00:00:00Z', false],
    ['02-29', '2026-02-13T00:00:00Z', true],
    ['02-29', '2028-02-13T00:00:00Z', false],
    ['02-29', '2028-02-29T17:00:00Z', false],
  ] as const)('birthday %s at %s is eligible: %s', (birth, now, eligible) => {
    const cycle = birthdayCycle(new Date('2000-' + birth), new Date(now), policy);
    expect(cycle.inWindow).toBe(eligible);
  });
});
