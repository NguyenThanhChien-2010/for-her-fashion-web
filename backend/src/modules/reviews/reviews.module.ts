import { Module } from '@nestjs/common';
import { CustomerReviewsController } from './customer/customer-reviews.controller';
import { PublicReviewsController } from './public/public-reviews.controller';
import { ReviewMediaController } from './public/review-media.controller';
import { CustomerReviewsService } from './services/customer-reviews.service';
import { PublicReviewsService } from './services/public-reviews.service';
import { ReviewMediaService } from './services/review-media.service';

@Module({
  controllers: [
    ReviewMediaController,
    CustomerReviewsController,
    PublicReviewsController,
  ],
  providers: [ReviewMediaService, CustomerReviewsService, PublicReviewsService],
})
export class ReviewsModule {}
