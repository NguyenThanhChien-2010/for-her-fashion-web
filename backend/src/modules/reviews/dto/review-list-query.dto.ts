import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsIn, MaxLength, Matches, ValidateIf } from 'class-validator';
import { POSITIVE_INT32_ID_PATTERN } from '../../../common/validators/positive-int32-id';

export class ReviewPaginationQueryDto {
  @ApiPropertyOptional({ type: 'integer', minimum: 1, default: 1 })
  @Matches(POSITIVE_INT32_ID_PATTERN)
  page = '1';

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @Matches(/^(?:[1-9]\d?|100)$/)
  limit = '20';
}

export class PublicReviewListQueryDto extends ReviewPaginationQueryDto {
  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 5 })
  @ValidateIf(
    (_dto: PublicReviewListQueryDto, value: unknown) => value !== undefined,
  )
  @Matches(/^[1-5]$/)
  rating?: string;
}

export class AdminReviewListQueryDto extends ReviewPaginationQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: ['PENDING', 'APPROVED', 'HIDDEN'] })
  @IsOptional()
  @IsIn(['PENDING', 'APPROVED', 'HIDDEN'])
  status?: 'PENDING' | 'APPROVED' | 'HIDDEN';

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Matches(/^[1-5]$/)
  rating?: string;
}
