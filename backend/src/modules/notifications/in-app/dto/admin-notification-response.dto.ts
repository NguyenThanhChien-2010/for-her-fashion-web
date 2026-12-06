import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AdminNotificationSeverity, AdminNotificationType } from '@prisma/client';

export class AdminNotificationResponseDto {
  @ApiProperty({ example: '123' })
  id!: string;

  @ApiProperty({ enum: AdminNotificationType, example: 'ORDER_CREATED' })
  type!: AdminNotificationType;

  @ApiProperty({ enum: AdminNotificationSeverity, example: 'INFO' })
  severity!: AdminNotificationSeverity;

  @ApiProperty({ example: 'Có đơn hàng mới' })
  title!: string;

  @ApiProperty({ example: 'Đơn FH202612050001 vừa được tạo.' })
  message!: string;

  @ApiPropertyOptional({ nullable: true, example: 'ORDER' })
  refType!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'FH202612050001' })
  refId!: string | null;

  @ApiPropertyOptional({ nullable: true, example: '/admin/orders/123' })
  actionUrl!: string | null;

  @ApiProperty({ example: false })
  isRead!: boolean;

  @ApiPropertyOptional({ nullable: true, format: 'date-time' })
  readAt!: string | null;

  @ApiProperty({ format: 'date-time', example: '2026-12-05T08:00:00.000Z' })
  createdAt!: string;
}

export class AdminNotificationListResponseDto {
  @ApiProperty({ type: [AdminNotificationResponseDto] })
  items!: AdminNotificationResponseDto[];

  @ApiProperty({ example: { page: 1, limit: 20, total: 1 } })
  pagination!: { page: number; limit: number; total: number };
}

export class UnreadNotificationCountDto {
  @ApiProperty({ example: 3 })
  count!: number;
}

export class MarkAllNotificationsReadDto {
  @ApiProperty({ example: 3 })
  markedCount!: number;
}
