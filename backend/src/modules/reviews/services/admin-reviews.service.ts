import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { apiErrorPayload, ErrorCode } from '../../../common/errors/api-error';
import { PrismaService } from '../../prisma/prisma.service';
import type { AdminReviewListDto } from '../dto/admin-review.dto';
import type { ReviewPaginationQueryDto } from '../dto/review-list-query.dto';
import type { ReviewResponseDto } from '../dto/review-response.dto';
import {
  reviewResponseSelect,
  toReviewResponse,
  toReviewSnapshot,
} from '../mappers/review.mapper';
import { ReviewMediaService } from './review-media.service';

@Injectable()
export class AdminReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: ReviewMediaService,
  ) {}

  async list(query: ReviewPaginationQueryDto): Promise<AdminReviewListDto> {
    const page = Number(query.page);
    const limit = Number(query.limit);
    const skip = (page - 1) * limit;
    const where = { deletedAt: null };

    const { records, total } = await this.prisma.$transaction(
      async (tx) => {
        const total = await tx.review.count({ where });
        const records =
          skip >= total
            ? []
            : await tx.review.findMany({
                where,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip,
                take: limit,
                select: reviewResponseSelect,
              });
        return { records, total };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );

    return {
      items: records.map((review) =>
        toReviewResponse(toReviewSnapshot(review), this.media),
      ),
      pagination: { page, limit, total },
    };
  }

  async detail(reviewId: number): Promise<ReviewResponseDto> {
    const review = await this.prisma.review.findFirst({
      where: { id: reviewId, deletedAt: null },
      select: reviewResponseSelect,
    });
    if (!review) {
      throw new NotFoundException(
        apiErrorPayload(ErrorCode.NOT_FOUND, 'Không tìm thấy đánh giá.'),
      );
    }
    return toReviewResponse(toReviewSnapshot(review), this.media);
  }
}
