import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, ReviewStatus } from "@prisma/client";
import { apiErrorPayload, ErrorCode } from "../../../common/errors/api-error";
import {
  hashIdempotencyRequest,
  IdempotencyService,
} from "../../../common/services/idempotency.service";
import { PrismaService } from "../../prisma/prisma.service";
import {
  ReviewModerationAction,
  type AdminReviewListDto,
  type ReviewDeleteDto,
  type ReviewModerationDto,
} from "../dto/admin-review.dto";
import type { AdminReviewListQueryDto } from "../dto/review-list-query.dto";
import type { ReviewResponseDto } from "../dto/review-response.dto";
import {
  reviewResponseSelect,
  toReviewResponse,
  toReviewSnapshot,
} from "../mappers/review.mapper";
import { ReviewMediaService } from "./review-media.service";

@Injectable()
export class AdminReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: ReviewMediaService,
    private readonly idempotency: IdempotencyService,
  ) {}

  async list(query: AdminReviewListQueryDto): Promise<AdminReviewListDto> {
    const page = Number(query.page);
    const limit = Number(query.limit);
    const skip = (page - 1) * limit;
    const keyword = query.q?.trim();
    const where: Prisma.ReviewWhereInput = { deletedAt: null,
      ...(query.status ? { status: query.status === 'HIDDEN' ? { in: [ReviewStatus.HIDDEN, ReviewStatus.REJECTED] } : query.status } : {}),
      ...(query.rating ? { rating: Number(query.rating) } : {}),
      ...(keyword ? { OR: [
        { user: { fullName: { contains: keyword } } },
        { content: { contains: keyword } },
        { orderItem: { productName: { contains: keyword } } },
        { orderItem: { sku: { contains: keyword } } },
        { orderItem: { order: { code: { contains: keyword } } } },
      ] } : {}),
    };

    const { records, total } = await this.prisma.$transaction(
      async (tx) => {
        const total = await tx.review.count({ where });
        const records =
          skip >= total
            ? []
            : await tx.review.findMany({
                where,
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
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
    if (!review) throw this.notFound();
    return toReviewResponse(toReviewSnapshot(review), this.media);
  }

  async moderate(
    reviewId: number,
    dto: ReviewModerationDto,
    actorId: number,
    key: string,
  ): Promise<ReviewResponseDto> {
    const requestHash = hashIdempotencyRequest({
      reviewId,
      version: dto.version,
      action: dto.action,
      reason: dto.reason,
    });
    const snapshot = await this.idempotency.execute(
      String(actorId),
      key,
      "admin.reviews.moderate",
      async (tx) => {
        const current = await this.findActiveOrThrow(tx, reviewId, dto.version);

        const target =
          dto.action === ReviewModerationAction.APPROVE
            ? ReviewStatus.APPROVED
            : ReviewStatus.HIDDEN;
        const currentStatus =
          current.status === ReviewStatus.REJECTED
            ? ReviewStatus.HIDDEN
            : current.status;
        if (
          currentStatus === target ||
          (currentStatus !== ReviewStatus.PENDING &&
            currentStatus !== ReviewStatus.APPROVED &&
            currentStatus !== ReviewStatus.HIDDEN)
        ) {
          throw this.stateConflict();
        }

        const changed = await tx.review.updateMany({
          where: {
            id: reviewId,
            deletedAt: null,
            version: dto.version,
            status: current.status,
          },
          data: {
            status: target,
            moderationReason: dto.reason,
            version: { increment: 1 },
          },
        });
        if (changed.count !== 1) {
          await this.throwConflictAfterNoMatch(tx, reviewId);
        }

        await tx.auditLog.create({
          data: {
            actorId,
            action: "REVIEW_MODERATE",
            entityType: "Review",
            entityId: String(reviewId),
            before: this.auditBefore(current),
            after: {
              status: target,
              moderationReason: dto.reason,
              version: current.version + 1,
            },
          },
        });

        const updated = await tx.review.findFirst({
          where: { id: reviewId, deletedAt: null },
          select: reviewResponseSelect,
        });
        if (!updated) throw this.notFound();
        return {
          statusCode: 200,
          data: toReviewSnapshot(updated) as unknown as Prisma.JsonObject,
        };
      },
      requestHash,
    );

    return toReviewResponse(
      snapshot as unknown as ReturnType<typeof toReviewSnapshot>,
      this.media,
    );
  }

  async remove(
    reviewId: number,
    dto: ReviewDeleteDto,
    actorId: number,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const current = await this.findActiveOrThrow(tx, reviewId, dto.version);

      const deletedAt = new Date();
      const changed = await tx.review.updateMany({
        where: { id: reviewId, deletedAt: null, version: dto.version },
        data: { deletedAt, version: { increment: 1 } },
      });
      if (changed.count !== 1) {
        await this.throwConflictAfterNoMatch(tx, reviewId);
      }

      await tx.auditLog.create({
        data: {
          actorId,
          action: "REVIEW_DELETE",
          entityType: "Review",
          entityId: String(reviewId),
          before: this.auditBefore(current),
          after: {
            deletedAt: deletedAt.toISOString(),
            version: current.version + 1,
            reason: dto.reason,
          },
        },
      });
    });
  }

  private async findActiveOrThrow(
    tx: Prisma.TransactionClient,
    reviewId: number,
    version: number,
  ) {
    const current = await tx.review.findFirst({
      where: { id: reviewId, deletedAt: null },
      select: reviewResponseSelect,
    });
    if (!current) throw this.notFound();
    if (current.version !== version) throw this.versionConflict();
    return current;
  }

  private async throwConflictAfterNoMatch(
    tx: Prisma.TransactionClient,
    reviewId: number,
  ): Promise<never> {
    const stillExists = await tx.review.findFirst({
      where: { id: reviewId, deletedAt: null },
      select: { id: true },
    });
    if (!stillExists) throw this.notFound();
    throw this.versionConflict();
  }

  private auditBefore(current: {
    status: ReviewStatus;
    moderationReason: string | null;
    version: number;
  }) {
    return {
      status: current.status,
      moderationReason: current.moderationReason,
      version: current.version,
    };
  }

  private notFound(): NotFoundException {
    return new NotFoundException(
      apiErrorPayload(ErrorCode.NOT_FOUND, "Không tìm thấy đánh giá."),
    );
  }

  private versionConflict(): ConflictException {
    return new ConflictException(
      apiErrorPayload(
        ErrorCode.VERSION_CONFLICT,
        "Phiên bản đánh giá đã thay đổi. Vui lòng tải lại dữ liệu.",
      ),
    );
  }

  private stateConflict(): ConflictException {
    return new ConflictException(
      apiErrorPayload(
        ErrorCode.CONFLICT,
        "Không thể chuyển đánh giá sang trạng thái được yêu cầu.",
      ),
    );
  }
}
