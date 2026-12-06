import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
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
import {
  NotificationTemplateResponseDto,
  NotificationTemplateVersionResponseDto,
  PaginationQueryDto,
  TemplatePreviewRequestDto,
  TemplatePreviewResponseDto,
  TemplateUpdateDto,
} from './dto/notification-template.dto';
import { NotificationTemplatesService } from './notification-templates.service';

@ApiTags('M13')
@ApiBearerAuth('BearerAuth')
@Controller('admin/notification-templates')
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class NotificationTemplatesController {
  constructor(private readonly templates: NotificationTemplatesService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách mẫu thông báo' })
  @ApiErrorResponses(400, 401, 403, 429, 500)
  list(@Query() query: PaginationQueryDto) {
    return this.templates.list(query);
  }

  @Get(':templateId')
  @ApiOperation({ summary: 'Mẫu và phiên bản hiện tại' })
  @ApiSuccessResponse(200, NotificationTemplateResponseDto)
  @ApiErrorResponses(400, 401, 403, 404, 429, 500)
  get(@Param('templateId') templateId: string) {
    return this.templates.get(templateId);
  }

  @Put(':templateId')
  @ApiOperation({ summary: 'Lưu phiên bản mẫu mới' })
  @ApiSuccessResponse(200, NotificationTemplateResponseDto)
  @ApiErrorResponses(400, 401, 403, 404, 409, 422, 429, 500)
  update(
    @Param('templateId') templateId: string,
    @Body() dto: TemplateUpdateDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.templates.update(templateId, dto, user.id);
  }

  @Get(':templateId/versions')
  @ApiOperation({ summary: 'Lịch sử phiên bản mẫu thông báo' })
  @ApiErrorResponses(400, 401, 403, 404, 429, 500)
  versions(
    @Param('templateId') templateId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.templates.versions(templateId, query);
  }

  @Get(':templateId/versions/:version')
  @ApiOperation({ summary: 'Chi tiết một phiên bản mẫu thông báo' })
  @ApiSuccessResponse(200, NotificationTemplateVersionResponseDto)
  @ApiErrorResponses(400, 401, 403, 404, 429, 500)
  version(
    @Param('templateId') templateId: string,
    @Param('version') version: string,
  ) {
    return this.templates.version(templateId, version);
  }

  @Post(':templateId/preview')
  @ApiOperation({ summary: 'Xem trước mẫu bằng dữ liệu minh họa' })
  @ApiSuccessResponse(200, TemplatePreviewResponseDto)
  @ApiErrorResponses(400, 401, 403, 404, 422, 429, 500)
  preview(
    @Param('templateId') templateId: string,
    @Body() dto: TemplatePreviewRequestDto,
  ) {
    return this.templates.preview(templateId, dto);
  }
}
