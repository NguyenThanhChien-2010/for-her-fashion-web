import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { TailoringStatus } from "@prisma/client";

import { POSITIVE_INT32_ID_PATTERN } from "../../../common/validators/positive-int32-id";
import {
  TAILORING_FABRIC_SOURCES,
  TAILORING_FIT_TYPES,
  TAILORING_SIZES,
  type TailoringFabricSource,
  type TailoringFitType,
  type TailoringSize,
} from "../tailoring.types";

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === "string" ? value.trim() : value;

export class TailoringMeasurementsDto {
  @ApiPropertyOptional({
    description: "Vòng 1/ngực (cm). Bắt buộc với cả form ôm và suông.",
    minimum: 0,
    exclusiveMinimum: true,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  bustCm?: number | null;

  @ApiPropertyOptional({
    description: "Vòng 2/eo (cm). Bắt buộc với cả form ôm và suông.",
    minimum: 0,
    exclusiveMinimum: true,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  waistCm?: number | null;

  @ApiPropertyOptional({ minimum: 0, exclusiveMinimum: true, nullable: true })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  hipCm?: number | null;

  @ApiPropertyOptional({ description: "Hạ ben/ngực (cm), chỉ form ôm." })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  underBustCm?: number | null;

  @ApiPropertyOptional({ description: "Ngang ngực (cm), chỉ form ôm." })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  chestWidthCm?: number | null;

  @ApiPropertyOptional({ description: "Vòng nách (cm), chỉ form ôm." })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  armholeCm?: number | null;

  @ApiPropertyOptional({ description: "Vòng bắp tay (cm), chỉ form ôm." })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  bicepCm?: number | null;

  @ApiPropertyOptional({ description: "Dài tay áo (cm), chỉ form ôm." })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  sleeveLengthCm?: number | null;

  @ApiPropertyOptional({ description: "Hạ eo (cm), chỉ form ôm." })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  waistLengthCm?: number | null;

  @ApiPropertyOptional({ description: "Dài áo (cm), chỉ form ôm." })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  garmentLengthCm?: number | null;

  @ApiPropertyOptional({ description: "Dài quần (cm), chỉ form ôm." })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  pantsLengthCm?: number | null;

  @ApiProperty({ minimum: 0, exclusiveMinimum: true, example: 160 })
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  heightCm!: number;

  @ApiProperty({ minimum: 0, exclusiveMinimum: true, example: 50 })
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  weightKg!: number;
}

export class TailoringCreateDto {
  @ApiProperty({ example: "Nguyễn An", maxLength: 150 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  fullName!: string;

  @ApiProperty({ example: "0901234567", pattern: "^\\+?[0-9]{9,15}$" })
  @Transform(trim)
  @IsString()
  @Matches(/^\+?[0-9]{9,15}$/)
  phone!: string;

  @ApiProperty({ example: "khach@example.com", maxLength: 191 })
  @Transform(trim)
  @IsEmail()
  @MaxLength(191)
  email!: string;

  @ApiProperty({ example: "Áo dài", maxLength: 150 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  garmentType!: string;

  @ApiProperty({ minimum: 1, example: 1 })
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiProperty({
    enum: TAILORING_FIT_TYPES,
    description: "FITTED: form ôm; STRAIGHT: form suông.",
  })
  @IsIn(TAILORING_FIT_TYPES)
  fitType!: TailoringFitType;

  @ApiPropertyOptional({
    enum: TAILORING_SIZES,
    nullable: true,
    description: "Bắt buộc với form suông; không dùng với form ôm.",
  })
  @IsOptional()
  @IsIn(TAILORING_SIZES)
  size?: TailoringSize | null;

  @ApiProperty({
    enum: TAILORING_FABRIC_SOURCES,
    description: "SHOP: vải của tiệm; CUSTOMER: vải của khách.",
  })
  @IsIn(TAILORING_FABRIC_SOURCES)
  fabricSource!: TailoringFabricSource;

  @ApiProperty({ type: TailoringMeasurementsDto })
  @ValidateNested()
  @Type(() => TailoringMeasurementsDto)
  measurements!: TailoringMeasurementsDto;

  @ApiPropertyOptional({ type: [String], maxItems: 3 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(POSITIVE_INT32_ID_PATTERN, { each: true })
  referenceImageFileIds?: string[];

  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  note?: string | null;
}

export class TailoringListQueryDto {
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

export class TailoringRequestParamsDto {
  @ApiProperty({ pattern: POSITIVE_INT32_ID_PATTERN.source, example: "123" })
  @IsString()
  @Matches(POSITIVE_INT32_ID_PATTERN)
  requestId!: string;
}

const EDITABLE_STATUSES = [
  TailoringStatus.NEW,
  TailoringStatus.CONTACTED,
  TailoringStatus.QUOTED,
  TailoringStatus.CANCELLED,
] as const;

export class TailoringUpdateDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiPropertyOptional({ enum: EDITABLE_STATUSES })
  @IsOptional()
  @IsIn(EDITABLE_STATUSES)
  status?: TailoringStatus;

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  consultationContent!: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 2000 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  quoteResult?: string | null;
}

export class TailoringLinkDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiProperty({ minLength: 1, maxLength: 100, example: "DH-example" })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  kiotOrderCode!: string;
}
