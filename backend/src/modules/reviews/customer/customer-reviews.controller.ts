import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../common/decorators/current-user.decorator';
import { IdempotencyKey } from '../../../common/decorators/idempotency-key.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import {
  ApiErrorResponses,
  ApiSuccessResponse,
} from '../../../common/swagger/api-contract.docs';
import { ReviewCreateDto } from '../dto/review-create.dto';
import { ReviewResponseDto } from '../dto/review-response.dto';
import { CustomerReviewsService } from '../services/customer-reviews.service';

@ApiTags('M10')
@ApiBearerAuth('BearerAuth')
@Controller('me/reviews')
@Roles(UserRole.CUSTOMER)
export class CustomerReviewsController {
  constructor(private readonly reviews: CustomerReviewsService) {}

  @Post()
  @ApiOperation({
    summary: 'Gửi đánh giá dòng đơn đã nhận',
    operationId: 'm10_post_me_reviews',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    schema: { type: 'string', minLength: 16, maxLength: 128 },
  })
  @ApiSuccessResponse(201, ReviewResponseDto)
  @ApiErrorResponses(400, 401, 403, 404, 409, 422, 429, 500, 503)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @IdempotencyKey() key: string,
    @Body() dto: ReviewCreateDto,
  ) {
    return this.reviews.create(user.id, dto, key);
  }
}
