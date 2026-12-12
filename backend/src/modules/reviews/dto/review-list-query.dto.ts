import { ApiPropertyOptional } from '@nestjs/swagger';
import { Matches, ValidateIf } from 'class-validator';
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
