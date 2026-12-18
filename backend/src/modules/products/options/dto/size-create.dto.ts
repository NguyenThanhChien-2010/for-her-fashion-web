import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class SizeCreateDto {
  @ApiProperty({
    example: 'L',
    minLength: 1,
    maxLength: 10,
    description: 'Mã size dùng trong biến thể sản phẩm.',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(10)
  @Matches(/^[A-Za-z0-9]{1,10}$/)
  code!: string;

  @ApiProperty({ example: 'Large', minLength: 1, maxLength: 60 })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name!: string;

  @ApiPropertyOptional({
    example: 'L',
    maxLength: 10,
    description: 'Hậu tố tạm cho biến thể chưa liên kết. Tự tạo khi bỏ trống.',
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(10)
  @Matches(/^[A-Za-z0-9]{1,10}$/)
  skuSuffix?: string;
}
