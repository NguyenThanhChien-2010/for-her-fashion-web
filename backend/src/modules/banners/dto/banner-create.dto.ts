import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from "class-validator";
import {
  BANNER_LINK_PATTERN,
  BANNER_POSITIONS,
  BannerPositionValue,
} from "../banner.constants";
import { POSITIVE_INT32_ID_PATTERN } from "../../../common/validators/positive-int32-id";

export class BannerCreateDto {
  @ApiProperty({ example: "123", pattern: POSITIVE_INT32_ID_PATTERN.source })
  @IsString()
  @Matches(POSITIVE_INT32_ID_PATTERN)
  fileId!: string;

  @ApiPropertyOptional({
    example: "Khám phá bộ sưu tập",
    nullable: true,
    maxLength: 100,
  })
  @ValidateIf(
    (_object, value: unknown) => value !== undefined && value !== null,
  )
  @IsString()
  @MaxLength(100)
  buttonText?: string | null;

  @ApiPropertyOptional({
    example: "/products?isNew=true",
    nullable: true,
    maxLength: 2048,
  })
  @ValidateIf(
    (_object, value: unknown) => value !== undefined && value !== null,
  )
  @IsString()
  @MaxLength(2048)
  @Matches(BANNER_LINK_PATTERN)
  linkUrl?: string | null;

  @ApiProperty({ enum: BANNER_POSITIONS, example: "HOME_HERO" })
  @IsEnum(BANNER_POSITIONS)
  position!: BannerPositionValue;

  @ApiPropertyOptional({
    example: 0,
    default: 0,
    minimum: 0,
    maximum: 2147483647,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  sortOrder?: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: 0.5, default: 0.5, minimum: 0, maximum: 1 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(0)
  @Max(1)
  cropX?: number;

  @ApiPropertyOptional({ example: 0.5, default: 0.5, minimum: 0, maximum: 1 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 })
  @Min(0)
  @Max(1)
  cropY?: number;

  @ApiPropertyOptional({ example: 1, default: 1, minimum: 1, maximum: 3 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(1)
  @Max(3)
  cropZoom?: number;
}
