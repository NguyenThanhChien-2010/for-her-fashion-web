import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDefined,
  IsEmail,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from "class-validator";
import { TailoringStatus } from "@prisma/client";

import { POSITIVE_INT32_ID_PATTERN } from "../../../../common/validators/positive-int32-id";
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
    description: "Vòng ngực (cm) khi may theo số đo với form ôm hoặc suông.",
    minimum: 0,
    exclusiveMinimum: true,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  bustCm?: number | null;

  @ApiPropertyOptional({
    description: "Vòng eo (cm) khi may theo số đo.",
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

  @ApiPropertyOptional({ description: "Dài quần (cm), dùng cho form ôm và may quần." })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  pantsLengthCm?: number | null;

  @ApiPropertyOptional({ description: "Độ rộng ống (cm), chỉ dùng khi may quần." })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  legOpeningWidthCm?: number | null;

  @ApiPropertyOptional({ minimum: 0, exclusiveMinimum: true, example: 160 })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  heightCm?: number | null;

  @ApiPropertyOptional({ minimum: 0, exclusiveMinimum: true, example: 50 })
  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(Number.EPSILON)
  weightKg?: number | null;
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

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  address!: string;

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
    description: "FITTED là form ôm, STRAIGHT là form suông, PANTS là may quần.",
  })
  @IsIn(TAILORING_FIT_TYPES)
  fitType!: TailoringFitType;

  @ApiPropertyOptional({
    enum: TAILORING_SIZES,
    nullable: true,
    description: "Chỉ dùng cho form suông khi may theo size. Gửi measurements rỗng khi chọn size.",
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
  @IsDefined()
  @ValidateNested()
  @Type(() => TailoringMeasurementsDto)
  measurements!: TailoringMeasurementsDto;

  @ApiProperty({ type: [String], minItems: 2, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(POSITIVE_INT32_ID_PATTERN, { each: true })
  referenceImageFileIds!: string[];

  @ApiProperty({ enum: ["SAMPLE", "FABRIC"], isArray: true, minItems: 2, maxItems: 10, description: "Từ 1 đến 5 ảnh mỗi loại." })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(10)
  @IsIn(["SAMPLE", "FABRIC"], { each: true })
  referenceImageKinds!: ("SAMPLE" | "FABRIC")[];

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

export class AdminTailoringListQueryDto extends TailoringListQueryDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(150)
  search?: string;

  @ApiPropertyOptional({ enum: TailoringStatus })
  @IsOptional()
  @IsIn(Object.values(TailoringStatus))
  status?: TailoringStatus;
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
  TailoringStatus.DEPOSITED,
  TailoringStatus.PAID,
  TailoringStatus.CANCELLED,
] as const;

export class TailoringUpdateDto {
  @ApiPropertyOptional({ type: String, format: "date", nullable: true })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  expectedCompletionDate?: string | null;

  @ApiPropertyOptional({ minimum: 1, maximum: 999999999999 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999999999999)
  quoteAmount?: number;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiPropertyOptional({ enum: EDITABLE_STATUSES })
  @IsOptional()
  @IsIn(EDITABLE_STATUSES)
  status?: TailoringStatus;

  @ApiPropertyOptional({ minLength: 1, maxLength: 2000 })
  @ValidateIf((dto: TailoringUpdateDto, value) => value !== undefined || (!dto.quoteAmount && dto.expectedCompletionDate === undefined))
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  consultationContent?: string;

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
