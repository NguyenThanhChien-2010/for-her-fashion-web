import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../../../common/decorators/roles.decorator';
import {
  ApiErrorResponses,
  ApiSuccessResponse,
} from '../../../common/swagger/api-contract.docs';
import {
  AdminReviewListDto,
  AdminReviewParamsDto,
} from '../dto/admin-review.dto';
import { ReviewPaginationQueryDto } from '../dto/review-list-query.dto';
import { ReviewResponseDto } from '../dto/review-response.dto';
import { AdminReviewsService } from '../services/admin-reviews.service';

@ApiTags('M10')
@ApiBearerAuth('BearerAuth')
@ApiErrorResponses(400, 401, 403, 404, 429, 500)
@Controller('admin/reviews')
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class AdminReviewsController {
  constructor(private readonly reviews: AdminReviewsService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách kiểm duyệt',
    operationId: 'm10_get_admin_reviews',
  })
  @ApiSuccessResponse(200, AdminReviewListDto)
  list(@Query() query: ReviewPaginationQueryDto) {
    return this.reviews.list(query);
  }

  @Get(':reviewId')
  @ApiOperation({
    summary: 'Chi tiết đánh giá quản trị',
    operationId: 'm10_get_admin_reviews_reviewId',
  })
  @ApiParam({
    name: 'reviewId',
    schema: { type: 'string', pattern: '^[1-9][0-9]*$' },
  })
  @ApiSuccessResponse(200, ReviewResponseDto)
  detail(@Param() { reviewId }: AdminReviewParamsDto) {
    return this.reviews.detail(Number(reviewId));
  }
}
