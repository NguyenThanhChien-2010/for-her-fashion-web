import {
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import {
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class ColorCreateDto {
  @ApiProperty({
    example: 'Đỏ',
    maxLength: 60,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name!: string;

  @ApiPropertyOptional({
    example: 'DO',
    maxLength: 10,
    description: 'Mã SKU riêng của màu. Hệ thống tự tạo từ tên màu nếu không cung cấp.',
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/^[A-Za-z0-9]{1,10}$/)
  skuSuffix?: string;

  @ApiPropertyOptional({
    example: '#C62828',
    pattern: '^#[0-9A-Fa-f]{6}$',
    description: 'Mã màu HEX, nếu giao diện cần hiển thị mẫu màu.',
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  hex?: string;
}
