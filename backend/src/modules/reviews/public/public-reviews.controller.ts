import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../common/decorators/public.decorator';
import {
  ApiErrorResponses,
  ApiSuccessResponse,
} from '../../../common/swagger/api-contract.docs';
import {
  PublicReviewListDto,
  PublicReviewParamsDto,
  ReviewStatisticsDto,
} from '../dto/public-review.dto';
import { PublicReviewListQueryDto } from '../dto/review-list-query.dto';
import { PublicReviewsService } from '../services/public-reviews.service';

@ApiTags('M10')
@ApiParam({
  name: 'productId',
  schema: { type: 'string', pattern: '^[1-9][0-9]*$' },
})
@ApiErrorResponses(400, 404, 429, 500)
@Public()
@Controller('products/:productId')
export class PublicReviewsController {
  constructor(private readonly reviews: PublicReviewsService) {}

  @Get('reviews')
  @ApiOperation({
    summary: 'Đánh giá đang công khai',
    operationId: 'm10_get_products_productId_reviews',
  })
  @ApiSuccessResponse(200, PublicReviewListDto)
  list(
    @Param() { productId }: PublicReviewParamsDto,
    @Query() query: PublicReviewListQueryDto,
  ) {
    return this.reviews.list(Number(productId), query);
  }

  @Get('review-statistics')
  @ApiOperation({
    summary: 'Điểm trung bình và phân bố sao',
    operationId: 'm10_get_products_productId_review_statistics',
  })
  @ApiSuccessResponse(200, ReviewStatisticsDto)
  statistics(@Param() { productId }: PublicReviewParamsDto) {
    return this.reviews.statistics(Number(productId));
  }
}
