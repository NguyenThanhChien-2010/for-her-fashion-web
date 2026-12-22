import { Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import {
  ApiErrorResponses,
  ApiSuccessResponse,
} from '../../../common/swagger/api-contract.docs';
import { AdminNotificationsService } from './admin-notifications.service';
import {
  BellResponseDto,
  AdminNotificationResponseDto,
  MarkAllNotificationsReadDto,
  UnreadNotificationCountDto,
} from './dto/admin-notification-response.dto';

import {
  AdminNotificationQueryDto,
  BellFilterDto,
} from './dto/admin-notification-query.dto';

@ApiTags('M13')
@ApiBearerAuth('BearerAuth')
@Controller('admin/in-app-notifications')
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class AdminNotificationsController {
  constructor(private readonly notifications: AdminNotificationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Chuông đặt may và đơn hàng mới (10 thông báo chưa đọc gần nhất)',
  })
  @ApiSuccessResponse(200, BellResponseDto)
  @ApiErrorResponses(400, 401, 403, 429, 500)
  bell(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AdminNotificationQueryDto,
  ) {
    return this.notifications.bell(user.id, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Số thông báo quản trị chưa đọc' })
  @ApiSuccessResponse(200, UnreadNotificationCountDto)
  @ApiErrorResponses(400, 401, 403, 429, 500)
  unreadCount(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: BellFilterDto,
  ) {
    return this.notifications.unreadCount(user.id, query.type);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Đánh dấu tất cả thông báo quản trị đã đọc' })
  @ApiSuccessResponse(200, MarkAllNotificationsReadDto)
  @ApiErrorResponses(400, 401, 403, 429, 500)
  markAllRead(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: BellFilterDto,
  ) {
    return this.notifications.markAllRead(user.id, query.type);
  }

  @Patch(':notificationId/read')
  @ApiOperation({ summary: 'Đánh dấu một thông báo quản trị đã đọc' })
  @ApiSuccessResponse(200, AdminNotificationResponseDto)
  @ApiErrorResponses(400, 401, 403, 404, 429, 500)
  markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('notificationId') notificationId: string,
  ) {
    return this.notifications.markRead(user.id, notificationId);
  }
}
