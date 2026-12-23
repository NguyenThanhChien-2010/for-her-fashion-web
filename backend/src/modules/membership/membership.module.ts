import { PublicMembershipPolicyController } from './policy/public-membership-policy.controller';
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { AdminMembershipController } from './admin/admin-membership.controller';
import { MembershipBenefitsService } from './benefits/membership-benefits.service';
import { MembershipService } from './history/membership.service';
import { MembershipPolicyService } from './policy/membership-policy.service';
import { MembershipRevenueService } from './revenue/membership-revenue.service';
import { MembershipController } from './customer/membership.controller';
import { MembershipInactivityService } from './inactivity/membership-inactivity.service';

@Module({
  imports: [PrismaModule],
  controllers: [MembershipController, AdminMembershipController, PublicMembershipPolicyController],
  providers: [
    MembershipService,
    MembershipPolicyService,
    MembershipBenefitsService,
    MembershipRevenueService,
    MembershipInactivityService,
  ],
  exports: [MembershipBenefitsService, MembershipRevenueService],
})
export class MembershipModule { }
