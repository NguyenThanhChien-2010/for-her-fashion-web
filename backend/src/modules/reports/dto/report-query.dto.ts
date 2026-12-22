import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import {
  REPORT_TIMEZONE,
  ReportDataStatus,
  ReportGroupBy,
} from '../constants/report.constants';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

class OrderStatusCountDto {
  @ApiProperty()
  status!: string;

  @ApiProperty()
  count!: number;
}

export class ReportActivityResponseDto {
  @ApiProperty()
  newCustomers!: number;

  @ApiProperty({ type: [OrderStatusCountDto] })
  orders!: OrderStatusCountDto[];
}

export class ReportDateRangeQueryDto {
  @ApiProperty({
    format: 'date',
    example: '2026-11-17',
    description: 'Ngày đầu kỳ, gồm cả ngày này (YYYY-MM-DD).',
  })
  @IsString({ message: 'Ngày bắt đầu phải là chuỗi ngày YYYY-MM-DD.' })
  @IsNotEmpty({ message: 'Vui lòng cung cấp ngày bắt đầu.' })
  @Matches(DATE_ONLY_PATTERN, {
    message: 'Ngày bắt đầu phải có định dạng YYYY-MM-DD.',
  })
  from!: string;

  @ApiProperty({
    format: 'date',
    example: '2026-11-25',
    description:
      'Ngày cuối kỳ, gồm cả ngày này; backend đổi thành [đầu from, đầu ngày sau to) theo Asia/Ho_Chi_Minh.',
  })
  @IsString({ message: 'Ngày kết thúc phải là chuỗi ngày YYYY-MM-DD.' })
  @IsNotEmpty({ message: 'Vui lòng cung cấp ngày kết thúc.' })
  @Matches(DATE_ONLY_PATTERN, {
    message: 'Ngày kết thúc phải có định dạng YYYY-MM-DD.',
  })
  to!: string;
}

export class ReportSummaryQueryDto extends ReportDateRangeQueryDto {
  @ApiPropertyOptional({
    enum: ReportGroupBy,
    default: ReportGroupBy.DAY,
    description: 'Kiểu nhóm dữ liệu đi kèm kỳ báo cáo.',
  })
  @IsOptional()
  @IsEnum(ReportGroupBy, {
    message: 'groupBy chỉ chấp nhận DAY hoặc MONTH.',
  })
  groupBy: ReportGroupBy = ReportGroupBy.DAY;
}

export class ReportSummaryResponseDto {
  @ApiProperty({ format: 'date', example: '2026-11-17' })
  from!: string;

  @ApiProperty({ format: 'date', example: '2026-11-25' })
  to!: string;

  @ApiProperty({ enum: [REPORT_TIMEZONE], example: REPORT_TIMEZONE })
  timezone!: typeof REPORT_TIMEZONE;

  @ApiProperty({ enum: ReportGroupBy, example: ReportGroupBy.DAY })
  groupBy!: ReportGroupBy;

  @ApiProperty({
    type: 'integer',
    format: 'int64',
    minimum: 0,
    example: 10000000,
    description:
      'Tiền hàng của các đơn giao thành công sau giảm giá, chưa trừ giá trị hàng nhận hoàn; không gồm phí vận chuyển.',
  })
  deliveredRevenue!: number;

  @ApiProperty({
    type: 'integer',
    format: 'int64',
    minimum: 0,
    example: 1800000,
    description: 'Giá trị hàng đã nhận hoàn trong kỳ.',
  })
  returnedRevenue!: number;

  @ApiProperty({
    type: 'integer',
    format: 'int64',
    example: 8200000,
    description:
      'deliveredRevenue trừ returnedRevenue; có thể âm nếu kỳ chỉ phát sinh nhận hoàn.',
  })
  netRevenue!: number;

  @ApiProperty({ type: 'integer', format: 'int64', minimum: 0, example: 24 })
  deliveredOrderCount!: number;

  @ApiProperty({ type: 'integer', format: 'int64', minimum: 0, example: 24 })
  deliveredQuantity!: number;

  @ApiProperty({ type: 'integer', format: 'int64', minimum: 0, example: 5 })
  returnedQuantity!: number;

  @ApiProperty({ format: 'date-time', example: '2026-11-25T10:00:00.000Z' })
  generatedAt!: string;

  @ApiProperty({ enum: ReportDataStatus, example: ReportDataStatus.CONFIRMED })
  dataStatus!: ReportDataStatus;
}

export class RevenueBreakdownItemDto {
  @ApiProperty({
    description: 'YYYY-MM-DD khi groupBy=DAY; YYYY-MM khi groupBy=MONTH.',
    example: '2026-11-17',
  })
  period!: string;

  @ApiProperty({ format: 'date', example: '2026-11-17' })
  periodStart!: string;

  @ApiProperty({ format: 'date', example: '2026-11-17' })
  periodEnd!: string;

  @ApiProperty({ type: 'integer', format: 'int64', minimum: 0, example: 2 })
  deliveredOrderCount!: number;

  @ApiProperty({ type: 'integer', format: 'int64', minimum: 0, example: 800000 })
  deliveredRevenue!: number;

  @ApiProperty({ type: 'integer', format: 'int64', minimum: 0, example: 0 })
  returnedRevenue!: number;

  @ApiProperty({ type: 'integer', format: 'int64', example: 800000 })
  netRevenue!: number;
}

export class RevenueBreakdownResponseDto {
  @ApiProperty({ format: 'date', example: '2026-11-17' })
  from!: string;

  @ApiProperty({ format: 'date', example: '2026-11-25' })
  to!: string;

  @ApiProperty({ enum: [REPORT_TIMEZONE], example: REPORT_TIMEZONE })
  timezone!: typeof REPORT_TIMEZONE;

  @ApiProperty({ enum: ReportGroupBy, example: ReportGroupBy.DAY })
  groupBy!: ReportGroupBy;

  @ApiProperty({
    type: [RevenueBreakdownItemDto],
    description:
      'Bao gồm cả mốc không phát sinh với các giá trị bằng 0 để biểu đồ không bị đứt quãng.',
  })
  items!: RevenueBreakdownItemDto[];

  @ApiProperty({ format: 'date-time', example: '2026-11-25T10:00:00.000Z' })
  generatedAt!: string;

  @ApiProperty({ enum: ReportDataStatus, example: ReportDataStatus.CONFIRMED })
  dataStatus!: ReportDataStatus;
}

export class TopProductItemDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 5, example: 1 })
  rank!: number;

  @ApiProperty({
    pattern: '^[1-9][0-9]*$',
    example: '123',
    description: 'ID nội bộ dạng chuỗi để không mất chính xác số nguyên lớn.',
  })
  productId!: string;

  @ApiProperty({ example: 'Áo dài Mộc Tâm' })
  name!: string;

  @ApiProperty({ type: 'integer', format: 'int64', minimum: 0, example: 10 })
  deliveredQuantity!: number;

  @ApiProperty({ type: 'integer', format: 'int64', minimum: 0, example: 1 })
  returnedQuantity!: number;

  @ApiProperty({ type: 'integer', format: 'int64', minimum: 1, example: 9 })
  netQuantity!: number;
}

export class TopProductsResponseDto {
  @ApiProperty({ type: [TopProductItemDto], maxItems: 5 })
  items!: TopProductItemDto[];
}
