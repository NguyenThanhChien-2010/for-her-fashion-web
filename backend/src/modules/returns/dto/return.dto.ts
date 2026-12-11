import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { ReturnKind, ReturnStatus } from "@prisma/client";

import { POSITIVE_INT32_ID_PATTERN } from "../../../common/validators/positive-int32-id";

export class ReturnLineRequestDto {
  @ApiProperty({ example: "123", pattern: POSITIVE_INT32_ID_PATTERN.source })
  @IsString()
  @Matches(POSITIVE_INT32_ID_PATTERN)
  orderItemId!: string;

  @ApiProperty({ minimum: 1, example: 1 })
  @IsInt()
  @Min(1)
  quantity!: number;
}

export class ReturnCreateDto {
  @ApiProperty({ example: "123", pattern: POSITIVE_INT32_ID_PATTERN.source })
  @IsString()
  @Matches(POSITIVE_INT32_ID_PATTERN)
  orderId!: string;

  @ApiProperty({ enum: ReturnKind })
  @IsEnum(ReturnKind)
  type!: ReturnKind;

  @ApiProperty({ type: [ReturnLineRequestDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReturnLineRequestDto)
  items!: ReturnLineRequestDto[];

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  reason!: string;

  @ApiPropertyOptional({ type: [String], maxItems: 5 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(POSITIVE_INT32_ID_PATTERN, { each: true })
  imageFileIds?: string[];
}

export class ReturnListQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

export class AdminReturnQueryDto extends ReturnListQueryDto {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  q?: string;

  @ApiPropertyOptional({ enum: ReturnStatus })
  @IsOptional()
  @IsIn([
    ReturnStatus.REQUESTED,
    ReturnStatus.APPROVED,
    ReturnStatus.REJECTED,
    ReturnStatus.RECEIVED,
  ])
  status?: ReturnStatus;

  @ApiPropertyOptional({ enum: ReturnKind })
  @IsOptional()
  @IsEnum(ReturnKind)
  type?: ReturnKind;

  @ApiPropertyOptional({ format: "date" })
  @IsOptional()
  @IsDateString({ strict: true })
  createdFrom?: string;

  @ApiPropertyOptional({ format: "date" })
  @IsOptional()
  @IsDateString({ strict: true })
  createdTo?: string;

  @ApiPropertyOptional({ enum: ["NEWEST", "OLDEST"], default: "NEWEST" })
  @IsOptional()
  @IsIn(["NEWEST", "OLDEST"])
  sort: "NEWEST" | "OLDEST" = "NEWEST";
}

export class ReturnApproveDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiProperty({ type: [ReturnLineRequestDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReturnLineRequestDto)
  items!: ReturnLineRequestDto[];

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class VersionActionDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  reason!: string;
}

export class ReturnReceiptLineDto {
  @ApiProperty({ example: "123" })
  @IsString()
  @Matches(POSITIVE_INT32_ID_PATTERN)
  orderItemId!: string;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  receivedQuantity!: number;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  acceptedQuantity!: number;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  resalableQuantity!: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  reason?: string;
}

export class ReturnReceiptDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiProperty({ type: [ReturnReceiptLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReturnReceiptLineDto)
  items!: ReturnReceiptLineDto[];

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class ExchangeLinkDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiProperty({ example: "DH-REPLACE-example", maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  kiotOrderCode!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  note!: string;
}
