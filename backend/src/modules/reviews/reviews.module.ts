import { Module } from '@nestjs/common';
import { CustomerReviewsController } from './customer/customer-reviews.controller';
import { ReviewMediaController } from './public/review-media.controller';
import { CustomerReviewsService } from './services/customer-reviews.service';
import { ReviewMediaService } from './services/review-media.service';

@Module({
  controllers: [ReviewMediaController, CustomerReviewsController],
  providers: [ReviewMediaService, CustomerReviewsService],
})
export class ReviewsModule {}
