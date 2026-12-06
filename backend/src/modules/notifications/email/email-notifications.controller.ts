import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { Roles } from '../../../common/decorators/roles.decorator';
import {
  ApiErrorResponses,
  ApiSuccessResponse,
} from '../../../common/swagger/api-contract.docs';
import {
  EmailNotificationLogResponseDto,
  EmailNotificationQueryDto,
} from './dto/email-notification.dto';
import { EmailNotificationHistoryService } from './email-notification-history.service';

@ApiTags('M13')
@ApiBearerAuth('BearerAuth')
@Controller('admin/notifications')
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class EmailNotificationsController {
  constructor(private readonly history: EmailNotificationHistoryService) {}

  @Get()
  @ApiOperation({ summary: 'Lịch sử email theo quyền' })
  @ApiErrorResponses(400, 401, 403, 429, 500)
  list(@Query() query: EmailNotificationQueryDto) {
    return this.history.list(query);
  }

  @Get(':notificationId')
  @ApiOperation({ summary: 'Chi tiết nội dung email đã gửi' })
  @ApiSuccessResponse(200, EmailNotificationLogResponseDto)
  @ApiErrorResponses(400, 401, 403, 404, 429, 500)
  get(@Param('notificationId') notificationId: string) {
    return this.history.get(notificationId);
  }
}
