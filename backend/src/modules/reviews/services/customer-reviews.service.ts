import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, ReviewStatus } from '@prisma/client';
import { apiErrorPayload, ErrorCode } from '../../../common/errors/api-error';
import {
  hashIdempotencyRequest,
  IdempotencyService,
} from '../../../common/services/idempotency.service';
import { ReviewCreateDto } from '../dto/review-create.dto';
import {
  reviewResponseSelect,
  toReviewResponse,
  toReviewSnapshot,
} from '../mappers/review.mapper';
import { ReviewMediaService } from './review-media.service';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_REVIEW_CONTENT_BYTES = 65_535;

@Injectable()
export class CustomerReviewsService {
  constructor(
    private readonly idempotency: IdempotencyService,
    private readonly media: ReviewMediaService,
  ) {}

  async create(userId: number, dto: ReviewCreateDto, key: string) {
    const orderItemId = Number(dto.orderItemId);
    const fileIds = (dto.imageFileIds ?? []).map(Number);
    if (Buffer.byteLength(dto.comment, 'utf8') > MAX_REVIEW_CONTENT_BYTES) {
      throw new BadRequestException(
        apiErrorPayload(
          ErrorCode.VALIDATION_ERROR,
          'Nội dung đánh giá quá dài.',
          [{ field: 'comment', message: 'Nội dung vượt dung lượng hỗ trợ.' }],
        ),
      );
    }

    const requestHash = hashIdempotencyRequest({
      orderItemId,
      rating: dto.rating,
      comment: dto.comment,
      imageFileIds: fileIds,
    });

    const snapshot = await this.idempotency.execute(
      String(userId),
      key,
      'reviews.create',
      async (tx) => {
        const orderItem = await tx.orderItem.findFirst({
          where: { id: orderItemId, order: { userId } },
          select: {
            order: { select: { status: true } },
            variant: { select: { productId: true } },
          },
        });
        if (!orderItem) {
          throw new NotFoundException(
            apiErrorPayload(
              ErrorCode.NOT_FOUND,
              'Không tìm thấy dòng đơn hàng.',
            ),
          );
        }
        if (orderItem.order.status !== 'DELIVERED') {
          throw new UnprocessableEntityException(
            apiErrorPayload(
              ErrorCode.BUSINESS_RULE_VIOLATION,
              'Chỉ dòng đơn đã giao mới được đánh giá.',
            ),
          );
        }
        if (
          await tx.review.findUnique({
            where: { orderItemId },
            select: { id: true },
          })
        ) {
          throw this.alreadyReviewed();
        }
        await this.assertFiles(tx, fileIds, userId);
        const review = await tx.review
          .create({
            data: {
              productId: orderItem.variant.productId,
              userId,
              orderItemId,
              rating: dto.rating,
              content: dto.comment,
              status: ReviewStatus.PENDING,
              images: {
                create: fileIds.map((fileId, sortOrder) => ({
                  fileId,
                  sortOrder,
                })),
              },
            },
            select: reviewResponseSelect,
          })
          .catch((error: unknown) => {
            // The unique orderItemId constraint also covers different keys racing to create a review.
            if (
              error instanceof Prisma.PrismaClientKnownRequestError &&
              error.code === 'P2002'
            ) {
              throw this.alreadyReviewed();
            }
            throw error;
          });
        return { statusCode: 201, data: toReviewSnapshot(review) };
      },
      requestHash,
    );

    return toReviewResponse(snapshot, this.media);
  }

  private async assertFiles(
    tx: Prisma.TransactionClient,
    fileIds: number[],
    userId: number,
  ) {
    if (!fileIds.length) return;
    const eligible = await tx.file.count({
      where: {
        id: { in: fileIds },
        uploadedBy: userId,
        purpose: 'REVIEW',
        mimeType: { in: ['image/jpeg', 'image/png'] },
        sizeBytes: { gt: 0, lte: MAX_IMAGE_BYTES },
      },
    });
    if (eligible !== fileIds.length) {
      throw new UnprocessableEntityException(
        apiErrorPayload(
          ErrorCode.BUSINESS_RULE_VIOLATION,
          'Ảnh đánh giá không hợp lệ hoặc không thuộc người gửi.',
        ),
      );
    }
  }

  private alreadyReviewed() {
    return new ConflictException(
      apiErrorPayload(ErrorCode.CONFLICT, 'Dòng đơn hàng đã được đánh giá.'),
    );
  }
}
