import { ApiPropertyOptional } from '@nestjs/swagger';
import { AdminNotificationType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export const bellTypes = [
  AdminNotificationType.ORDER_CREATED,
  AdminNotificationType.TAILORING_REQUESTED,
] as const;

export class BellFilterDto {
  @ApiPropertyOptional({ enum: [...bellTypes] })
  @IsOptional()
  @IsIn(bellTypes)
  type?: (typeof bellTypes)[number];
}

export class AdminNotificationQueryDto extends BellFilterDto {
  @ApiPropertyOptional({ enum: ['UNREAD'] })
  @IsOptional()
  @IsIn(['UNREAD'])
  readStatus?: 'UNREAD';

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  limit?: number;
}
