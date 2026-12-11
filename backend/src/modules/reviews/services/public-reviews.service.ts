import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProductStatus, ReviewStatus } from '@prisma/client';
import { apiErrorPayload, ErrorCode } from '../../../common/errors/api-error';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  PublicReviewListDto,
  ReviewStatisticsDto,
} from '../dto/public-review.dto';
import type { PublicReviewListQueryDto } from '../dto/review-list-query.dto';
import {
  publicReviewSelect,
  toPublicReview,
} from '../mappers/public-review.mapper';
import { ReviewMediaService } from './review-media.service';

const SNAPSHOT_OPTIONS = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
};

@Injectable()
export class PublicReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: ReviewMediaService,
  ) {}

  async list(
    productId: number,
    query: PublicReviewListQueryDto,
  ): Promise<PublicReviewListDto> {
    const page = Number(query.page);
    const limit = Number(query.limit);
    const skip = (page - 1) * limit;

    return await this.prisma.$transaction(async (tx) => {
      await this.assertPublicProduct(tx, productId);
      const where = this.visibleReviews(
        productId,
        query.rating === undefined ? undefined : Number(query.rating),
      );
      const total = await tx.review.count({ where });
      const records =
        skip >= total
          ? []
          : await tx.review.findMany({
              where,
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              skip,
              take: limit,
              select: publicReviewSelect,
            });
      return {
        items: records.map((review) => toPublicReview(review, this.media)),
        pagination: { page, limit, total },
      };
    }, SNAPSHOT_OPTIONS);
  }

  async statistics(productId: number): Promise<ReviewStatisticsDto> {
    return await this.prisma.$transaction(async (tx) => {
      await this.assertPublicProduct(tx, productId);
      const groups = await tx.review.groupBy({
        by: ['rating'],
        where: this.visibleReviews(productId),
        _count: { _all: true },
      });
      const byRating = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const { rating, _count } of groups) {
        if (rating in byRating)
          byRating[rating as keyof typeof byRating] = _count._all;
      }
      const total =
        byRating[1] + byRating[2] + byRating[3] + byRating[4] + byRating[5];
      const weighted =
        byRating[1] +
        2 * byRating[2] +
        3 * byRating[3] +
        4 * byRating[4] +
        5 * byRating[5];
      return {
        averageRating:
          total === 0 ? 0 : Math.round((weighted * 100) / total) / 100,
        total,
        byRating,
      };
    }, SNAPSHOT_OPTIONS);
  }

  private visibleReviews(
    productId: number,
    rating?: number,
  ): Prisma.ReviewWhereInput {
    return {
      productId,
      status: ReviewStatus.APPROVED,
      deletedAt: null,
      rating: rating ?? { gte: 1, lte: 5 },
    };
  }

  private async assertPublicProduct(
    tx: Prisma.TransactionClient,
    productId: number,
  ) {
    const product = await tx.product.findFirst({
      where: { id: productId, status: ProductStatus.ACTIVE },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException(
        apiErrorPayload(ErrorCode.NOT_FOUND, 'Không tìm thấy sản phẩm.'),
      );
    }
  }
}
