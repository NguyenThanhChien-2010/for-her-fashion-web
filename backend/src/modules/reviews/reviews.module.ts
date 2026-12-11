import { Module } from '@nestjs/common';
import { ReviewMediaController } from './public/review-media.controller';
import { ReviewMediaService } from './services/review-media.service';

@Module({
  controllers: [ReviewMediaController],
  providers: [ReviewMediaService],
})
export class ReviewsModule {}
