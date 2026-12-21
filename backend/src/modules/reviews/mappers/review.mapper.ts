import { Prisma, ReviewStatus } from '@prisma/client';
import { displayOrderCode } from '../../kiotviet/web-codes';
import type { ReviewResponseDto } from '../dto/review-response.dto';
import type { ReviewMediaService } from '../services/review-media.service';

export const reviewResponseSelect = {
  id: true,
  productId: true,
  userId: true,
  orderItemId: true,
  rating: true,
  content: true,
  status: true,
  moderationReason: true,
  createdAt: true,
  version: true,
  user: { select: { fullName: true } },
  orderItem: {
    select: {
      variantId: true,
      productName: true,
      sku: true,
      colorName: true,
      sizeCode: true,
      order: { select: { id: true, code: true, kiotvietLink: { select: { kiotvietCode: true } }, status: true } },
    },
  },
  images: {
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: { fileId: true, file: { select: { mimeType: true } } },
  },
} satisfies Prisma.ReviewSelect;

type ReviewRecord = Prisma.ReviewGetPayload<{
  select: typeof reviewResponseSelect;
}>;

export function toReviewSnapshot(review: ReviewRecord) {
  const { order, variantId, productName, sku, colorName, sizeCode } =
    review.orderItem;
  return {
    id: String(review.id),
    productId: String(review.productId),
    customerId: String(review.userId),
    customerName: review.user.fullName,
    orderId: String(order.id),
    orderCode: displayOrderCode(order.kiotvietLink?.kiotvietCode),
    orderStatus: order.status,
    orderItemId: String(review.orderItemId),
    variantId: String(variantId),
    productName,
    sku,
    colorName,
    sizeCode,
    rating: review.rating,
    comment: review.content ?? '',
    imageFileIds: review.images.map((image) => String(image.fileId)),
    images: review.images.map((image) => ({
      fileId: String(image.fileId),
      mimeType: image.file.mimeType,
    })),
    status:
      review.status === ReviewStatus.REJECTED
        ? ReviewStatus.HIDDEN
        : review.status,
    createdAt: review.createdAt.toISOString(),
    moderationReason: review.moderationReason,
    version: review.version,
  };
}

export function toReviewResponse(
  snapshot: ReturnType<typeof toReviewSnapshot>,
  media: ReviewMediaService,
): ReviewResponseDto {
  return {
    ...snapshot,
    images: snapshot.images.map((image) => ({
      ...image,
      url: media.url(Number(snapshot.id), Number(image.fileId), 'private'),
    })),
  };
}
