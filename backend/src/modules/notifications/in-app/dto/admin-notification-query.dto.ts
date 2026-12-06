import { ApiPropertyOptional } from '@nestjs/swagger';
import { AdminNotificationSeverity, AdminNotificationType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

export enum NotificationReadStatus {
  ALL = 'ALL',
  READ = 'READ',
  UNREAD = 'UNREAD',
}

export class AdminNotificationQueryDto {
  @ApiPropertyOptional({ enum: AdminNotificationType })
  @IsOptional()
  @IsEnum(AdminNotificationType)
  type?: AdminNotificationType;

  @ApiPropertyOptional({ enum: AdminNotificationSeverity })
  @IsOptional()
  @IsEnum(AdminNotificationSeverity)
  severity?: AdminNotificationSeverity;

  @ApiPropertyOptional({ enum: NotificationReadStatus, default: NotificationReadStatus.ALL })
  @IsOptional()
  @IsEnum(NotificationReadStatus)
  readStatus: NotificationReadStatus = NotificationReadStatus.ALL;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
