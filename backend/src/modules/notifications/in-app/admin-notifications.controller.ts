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
import { AdminNotificationQueryDto } from './dto/admin-notification-query.dto';
import {
  AdminNotificationListResponseDto,
  AdminNotificationResponseDto,
  MarkAllNotificationsReadDto,
  UnreadNotificationCountDto,
} from './dto/admin-notification-response.dto';

@ApiTags('M13')
@ApiBearerAuth('BearerAuth')
@Controller('admin/in-app-notifications')
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class AdminNotificationsController {
  constructor(private readonly notifications: AdminNotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách thông báo trong ứng dụng của quản trị viên' })
  @ApiSuccessResponse(200, AdminNotificationListResponseDto)
  @ApiErrorResponses(400, 401, 403, 429, 500)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AdminNotificationQueryDto,
  ) {
    return this.notifications.list(user.id, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Số thông báo quản trị chưa đọc' })
  @ApiSuccessResponse(200, UnreadNotificationCountDto)
  @ApiErrorResponses(401, 403, 429, 500)
  unreadCount(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.unreadCount(user.id);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Đánh dấu tất cả thông báo quản trị đã đọc' })
  @ApiSuccessResponse(200, MarkAllNotificationsReadDto)
  @ApiErrorResponses(401, 403, 429, 500)
  markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.markAllRead(user.id);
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
