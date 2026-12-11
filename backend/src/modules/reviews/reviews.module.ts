import { Module } from '@nestjs/common';
import { AdminReviewsController } from './admin/admin-reviews.controller';
import { CustomerReviewsController } from './customer/customer-reviews.controller';
import { PublicReviewsController } from './public/public-reviews.controller';
import { ReviewMediaController } from './public/review-media.controller';
import { AdminReviewsService } from './services/admin-reviews.service';
import { CustomerReviewsService } from './services/customer-reviews.service';
import { PublicReviewsService } from './services/public-reviews.service';
import { ReviewMediaService } from './services/review-media.service';

@Module({
  controllers: [
    ReviewMediaController,
    CustomerReviewsController,
    PublicReviewsController,
    AdminReviewsController,
  ],
  providers: [
    ReviewMediaService,
    CustomerReviewsService,
    PublicReviewsService,
    AdminReviewsService,
  ],
})
export class ReviewsModule {}
