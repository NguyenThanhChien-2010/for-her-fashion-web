import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiHeader,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import { UserRole } from "@prisma/client";
import {
  CurrentUser,
  type AuthenticatedUser,
} from "../../../common/decorators/current-user.decorator";
import { IdempotencyKey } from "../../../common/decorators/idempotency-key.decorator";
import { Roles } from "../../../common/decorators/roles.decorator";
import {
  ApiErrorResponses,
  ApiSuccessResponse,
} from "../../../common/swagger/api-contract.docs";
import {
  AdminReviewListDto,
  AdminReviewParamsDto,
  ReviewDeleteDto,
  ReviewModerationDto,
} from "../dto/admin-review.dto";
import { ReviewPaginationQueryDto } from "../dto/review-list-query.dto";
import { ReviewResponseDto } from "../dto/review-response.dto";
import { AdminReviewsService } from "../services/admin-reviews.service";

@ApiTags("M10")
@ApiBearerAuth("BearerAuth")
@ApiErrorResponses(400, 401, 403, 404, 429, 500)
@Controller("admin/reviews")
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class AdminReviewsController {
  constructor(private readonly reviews: AdminReviewsService) {}

  @Get()
  @ApiOperation({
    summary: "Danh sách kiểm duyệt",
    operationId: "m10_get_admin_reviews",
  })
  @ApiSuccessResponse(200, AdminReviewListDto)
  list(@Query() query: ReviewPaginationQueryDto) {
    return this.reviews.list(query);
  }

  @Get(":reviewId")
  @ApiOperation({
    summary: "Chi tiết đánh giá quản trị",
    operationId: "m10_get_admin_reviews_reviewId",
  })
  @ApiParam({
    name: "reviewId",
    schema: { type: "string", pattern: "^[1-9][0-9]*$" },
  })
  @ApiSuccessResponse(200, ReviewResponseDto)
  detail(@Param() { reviewId }: AdminReviewParamsDto) {
    return this.reviews.detail(Number(reviewId));
  }

  @Post(":reviewId/moderation")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Duyệt hoặc ẩn đánh giá",
    operationId: "m10_post_admin_reviews_reviewId_moderation",
  })
  @ApiParam({
    name: "reviewId",
    schema: { type: "string", pattern: "^[1-9][0-9]*$" },
  })
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", minLength: 16, maxLength: 128 },
  })
  @ApiSuccessResponse(200, ReviewResponseDto)
  @ApiErrorResponses(400, 401, 403, 404, 409, 422, 429, 500, 503)
  moderate(
    @Param() { reviewId }: AdminReviewParamsDto,
    @Body() dto: ReviewModerationDto,
    @CurrentUser() user: AuthenticatedUser,
    @IdempotencyKey() key: string,
  ) {
    return this.reviews.moderate(Number(reviewId), dto, user.id, key);
  }

  @Delete(":reviewId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: "Xóa đánh giá theo quyền Admin",
    operationId: "m10_delete_admin_reviews_reviewId",
    description:
      "Chỉ ADMIN được xóa đánh giá; bắt buộc ghi lý do và version để chống thao tác trên dữ liệu đã thay đổi.",
  })
  @ApiParam({
    name: "reviewId",
    schema: { type: "string", pattern: "^[1-9][0-9]*$" },
  })
  @ApiResponse({ status: 204, description: "Đã xóa đánh giá." })
  @ApiErrorResponses(400, 401, 403, 404, 409, 429, 500, 503)
  remove(
    @Param() { reviewId }: AdminReviewParamsDto,
    @Body() dto: ReviewDeleteDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    return this.reviews.remove(Number(reviewId), dto, user.id);
  }
}
