import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import {
  AdminMembershipHistoryQueryDto,
  MembershipAccountParamsDto,
  MembershipPageDto,
  MembershipPolicyUpdateDto,
} from '../shared/dto/membership.dto';
import { MembershipPolicyService } from '../policy/membership-policy.service';
import type { MembershipPolicyView } from '../shared/membership.rules';
import { MembershipService } from '../history/membership.service';

function toMembershipPolicyResponse({
  version,
  tiers,
  inactivityDowngradeEnabled,
  inactivityDowngradeMonths,
}: MembershipPolicyView) {
  return {
    version,
    tiers,
    inactivityDowngradeEnabled,
    inactivityDowngradeMonths,
  };
}

@Controller('admin')
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class AdminMembershipController {
  constructor(
    private readonly membership: MembershipService,
    private readonly policies: MembershipPolicyService,
  ) { }

  @Get('memberships/history')
  listHistory(@Query() query: AdminMembershipHistoryQueryDto) {
    return this.membership.listAdminHistory(query);
  }

  @Get('memberships/:accountId/history')
  getAccountHistory(
    @Param() params: MembershipAccountParamsDto,
    @Query() query: MembershipPageDto,
  ) {
    return this.membership.getAccountHistory(Number(params.accountId), query);
  }

  @Get('memberships/:accountId/history/details')
  getAccountDetailHistory(@Param() params: MembershipAccountParamsDto, @Query() query: MembershipPageDto) {
    return this.membership.getAccountDetailHistory(Number(params.accountId), query);
  }

  @Get('membership-policy')
  @Roles(UserRole.ADMIN)
  async getPolicy() {
    return toMembershipPolicyResponse(await this.policies.getCurrent());
  }

  @Put('membership-policy')
  @Roles(UserRole.ADMIN)
  async updatePolicy(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: MembershipPolicyUpdateDto,
  ) {
    return toMembershipPolicyResponse(await this.policies.update(user.id, dto));
  }
}
