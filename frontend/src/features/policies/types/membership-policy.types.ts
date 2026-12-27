export interface PublicPolicy {
  version: number;
  tiers: { displayName?: string; tier: string; threshold: number; regularDiscountPercent: number; birthdayDiscountPercent: number }[];
  inactivityDowngradeEnabled: boolean; inactivityDowngradeMonths: number;
  birthdayWindowDaysBefore: number; birthdayWindowDaysAfter: number;
  unrankedBirthdayThreshold: number; unrankedBirthdayDiscountPercent: number;
}
