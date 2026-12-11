import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsString,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { POSITIVE_INT32_ID_PATTERN } from '../../../common/validators/positive-int32-id';

export class ReviewCreateDto {
  @ApiProperty({ pattern: '^[1-9][0-9]*$', example: '123' })
  @Matches(POSITIVE_INT32_ID_PATTERN)
  orderItemId!: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiProperty({ example: 'Sản phẩm phù hợp mô tả.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  comment!: string;

  @ApiPropertyOptional({
    type: 'array',
    items: { type: 'string', pattern: '^[1-9][0-9]*$' },
    maxItems: 5,
    uniqueItems: true,
  })
  @ValidateIf((_dto: ReviewCreateDto, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @Matches(POSITIVE_INT32_ID_PATTERN, { each: true })
  imageFileIds?: string[];
}
