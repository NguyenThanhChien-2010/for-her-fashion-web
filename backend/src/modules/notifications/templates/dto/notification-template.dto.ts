import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class PaginationQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

export class TemplateUpdateDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  version!: number;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  subject!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100_000)
  body!: string;
}

export class TemplatePreviewRequestDto {
  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  subject!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100_000)
  body!: string;
}

export class NotificationTemplateVariableDto {
  @ApiProperty() key!: string;
  @ApiProperty() label!: string;
}

export class NotificationTemplateResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty() subject!: string;
  @ApiProperty() body!: string;
  @ApiProperty({ type: [NotificationTemplateVariableDto] })
  allowedVariables!: NotificationTemplateVariableDto[];
  @ApiProperty() version!: number;
}

export class NotificationTemplateVersionResponseDto {
  @ApiProperty() version!: number;
  @ApiProperty() subject!: string;
  @ApiProperty() body!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiPropertyOptional({ nullable: true, example: { id: '10', fullName: 'Nguyễn Văn Admin' } })
  createdBy!: { id: string; fullName: string } | null;
}

export class TemplatePreviewResponseDto {
  @ApiProperty() subject!: string;
  @ApiProperty() body!: string;
}
