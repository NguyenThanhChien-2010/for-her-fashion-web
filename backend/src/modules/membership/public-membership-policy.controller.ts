import { Controller, Get } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { MembershipPolicyService } from './policy/membership-policy.service';

@Controller('membership-policy')
export class PublicMembershipPolicyController {
  constructor(private readonly policies: MembershipPolicyService) {}

  @Public()
  @Get()
  async getPolicy() {
    const policy = await this.policies.getCurrent();
    return {
      version: policy.version,
      tiers: policy.tiers,
      inactivityDowngradeEnabled: policy.inactivityDowngradeEnabled,
      inactivityDowngradeMonths: policy.inactivityDowngradeMonths,
      birthdayWindowDaysBefore: policy.birthdayWindowDaysBefore,
      birthdayWindowDaysAfter: policy.birthdayWindowDaysAfter,
      unrankedBirthdayThreshold: policy.unrankedBirthdayThreshold,
      unrankedBirthdayDiscountPercent: policy.unrankedBirthdayDiscountPercent,
    };
  }
}
