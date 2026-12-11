import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { PaginationDto } from '../../../common/swagger/api-contract.docs';
import { POSITIVE_INT32_ID_PATTERN } from '../../../common/validators/positive-int32-id';
import { ReviewImageDto } from './review-response.dto';

export class PublicReviewParamsDto {
  @Matches(POSITIVE_INT32_ID_PATTERN)
  productId!: string;
}

export class PublicReviewDto {
  @ApiProperty() id!: string;
  @ApiProperty() productId!: string;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 5 }) rating!: number;
  @ApiProperty() comment!: string;
  @ApiPropertyOptional({ type: [String], maxItems: 5, deprecated: true })
  imageFileIds?: string[];
  @ApiProperty({ type: [ReviewImageDto], maxItems: 5 })
  images!: ReviewImageDto[];
}

export class PublicReviewListDto {
  @ApiProperty({ type: [PublicReviewDto] }) items!: PublicReviewDto[];
  @ApiProperty({ type: PaginationDto }) pagination!: PaginationDto;
}

class ReviewStarCountsDto {
  @ApiProperty({ type: 'integer', minimum: 0 }) '1'!: number;
  @ApiProperty({ type: 'integer', minimum: 0 }) '2'!: number;
  @ApiProperty({ type: 'integer', minimum: 0 }) '3'!: number;
  @ApiProperty({ type: 'integer', minimum: 0 }) '4'!: number;
  @ApiProperty({ type: 'integer', minimum: 0 }) '5'!: number;
}

export class ReviewStatisticsDto {
  @ApiProperty({ minimum: 0, maximum: 5 }) averageRating!: number;
  @ApiProperty({ type: 'integer', minimum: 0 }) total!: number;
  @ApiProperty({ type: ReviewStarCountsDto }) byRating!: ReviewStarCountsDto;
}
