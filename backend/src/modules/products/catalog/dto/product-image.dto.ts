import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, ValidateIf } from 'class-validator';

import { POSITIVE_INT32_ID_PATTERN } from '../../../../common/validators/positive-int32-id';

export class ProductImageDto {
  @ApiProperty({
    example: '10',
    pattern: POSITIVE_INT32_ID_PATTERN.source,
    description: 'ID file đã upload với mục đích PRODUCT.',
  })
  @IsString()
  @Matches(POSITIVE_INT32_ID_PATTERN)
  fileId!: string;

  @ApiProperty({
    example: '2',
    pattern: POSITIVE_INT32_ID_PATTERN.source,
    description: 'ID màu gắn với ảnh.',
  })
  @IsString()
  @Matches(POSITIVE_INT32_ID_PATTERN)
  colorId!: string;

  @ApiPropertyOptional({ example: 'AD05219S', maxLength: 80 })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(80)
  @Matches(/\S/)
  sku?: string;

  @ApiPropertyOptional({ example: 'S', maxLength: 10 })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/^[a-zA-Z0-9]{1,10}$/)
  sizeCode?: string;
}
