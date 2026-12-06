import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { AdminMembershipController } from './admin/admin-membership.controller';
import { MembershipBenefitsService } from './benefits/membership-benefits.service';
import { MembershipService } from './history/membership.service';
import { MembershipPolicyService } from './policy/membership-policy.service';
import { MembershipRevenueService } from './revenue/membership-revenue.service';
import { MembershipController } from './membership.controller';

@Module({
  imports: [PrismaModule],
  controllers: [MembershipController, AdminMembershipController],
  providers: [
    MembershipService,
    MembershipPolicyService,
    MembershipBenefitsService,
    MembershipRevenueService,
  ],
  exports: [MembershipBenefitsService, MembershipRevenueService],
})
export class MembershipModule { }
