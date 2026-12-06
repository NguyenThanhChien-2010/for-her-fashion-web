import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export enum EmailNotificationQueryStatus {
  PENDING = 'PENDING',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
}

export enum NotificationSort {
  NEWEST = 'NEWEST',
  OLDEST = 'OLDEST',
}

export class EmailNotificationQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ example: 'ORDER_CONFIRMED' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  templateCode?: string;

  @ApiPropertyOptional({ enum: EmailNotificationQueryStatus })
  @IsOptional()
  @IsEnum(EmailNotificationQueryStatus)
  status?: EmailNotificationQueryStatus;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString({ strict: true })
  fromDate?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsDateString({ strict: true })
  toDate?: string;

  @ApiPropertyOptional({ enum: NotificationSort, default: NotificationSort.NEWEST })
  @IsOptional()
  @IsEnum(NotificationSort)
  sort: NotificationSort = NotificationSort.NEWEST;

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

export class EmailNotificationLogResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty({ format: 'email' }) recipient!: string;
  @ApiProperty({ enum: ['EMAIL'] }) channel!: 'EMAIL';
  @ApiProperty() templateCode!: string;
  @ApiProperty() templateName!: string;
  @ApiProperty() templateVersion!: number;
  @ApiProperty() subjectSnapshot!: string;
  @ApiProperty() bodySnapshot!: string;
  @ApiProperty({ enum: EmailNotificationQueryStatus }) status!: EmailNotificationQueryStatus;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiPropertyOptional({ nullable: true, format: 'date-time' }) sentAt!: string | null;
  @ApiPropertyOptional({ nullable: true }) errorCode!: string | null;
  @ApiPropertyOptional({ nullable: true }) errorMessage!: string | null;
}
