import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { PaginationDto } from '../../../common/swagger/api-contract.docs';
import { POSITIVE_INT32_ID_PATTERN } from '../../../common/validators/positive-int32-id';
import { ReviewResponseDto } from './review-response.dto';

export class AdminReviewParamsDto {
  @Matches(POSITIVE_INT32_ID_PATTERN)
  reviewId!: string;
}

export class AdminReviewListDto {
  @ApiProperty({ type: [ReviewResponseDto] })
  items!: ReviewResponseDto[];

  @ApiProperty({ type: PaginationDto })
  pagination!: PaginationDto;
}
