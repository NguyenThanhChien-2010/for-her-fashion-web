import type { Prisma } from '@prisma/client';
import type { PublicReviewDto } from '../dto/public-review.dto';
import type { ReviewMediaService } from '../services/review-media.service';

export const publicReviewSelect = {
  id: true,
  productId: true,
  rating: true,
  content: true,
  images: {
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: { fileId: true, file: { select: { mimeType: true } } },
  },
} satisfies Prisma.ReviewSelect;

type PublicReviewRecord = Prisma.ReviewGetPayload<{
  select: typeof publicReviewSelect;
}>;

export function toPublicReview(
  review: PublicReviewRecord,
  media: ReviewMediaService,
): PublicReviewDto {
  const images = review.images.map(({ fileId, file }) => ({
    fileId: String(fileId),
    url: media.url(review.id, fileId, 'public'),
    mimeType: file.mimeType,
  }));
  return {
    id: String(review.id),
    productId: String(review.productId),
    rating: review.rating,
    comment: review.content ?? '',
    imageFileIds: images.map((image) => image.fileId),
    images,
  };
}
