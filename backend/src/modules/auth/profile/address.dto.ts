import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsBoolean, IsString, Length, Matches, ValidateIf } from 'class-validator';
import { POSITIVE_INT32_ID_PATTERN } from '../../../common/validators/positive-int32-id';

function trimText({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class AddressParams {
  @ApiProperty({ example: '12' })
  @Matches(POSITIVE_INT32_ID_PATTERN)
  addressId!: string;
}

export class AddressInput {
  @ApiProperty({ maxLength: 150 })
  @Transform(trimText)
  @IsString()
  @Length(1, 150)
  recipientName!: string;

  @ApiProperty({ example: '0901234567' })
  @Transform(trimText)
  @Matches(/^(?:0|\+84)[0-9]{9,10}$/)
  phone!: string;

  @ApiProperty({ maxLength: 255 })
  @Transform(trimText)
  @IsString()
  @Length(1, 255)
  addressLine!: string;

  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isDefault?: boolean;
}
