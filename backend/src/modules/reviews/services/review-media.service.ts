import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProductStatus, ReviewStatus } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { apiErrorPayload, ErrorCode } from '../../../common/errors/api-error';
import { PrismaService } from '../../prisma/prisma.service';

const TOKEN_TTL_SECONDS = 600;
const STORAGE_KEY = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(jpg|png)$/;

function trimSlashes(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && value[start] === '/') start++;
  while (end > start && value[end - 1] === '/') end--;
  return value.slice(start, end);
}

@Injectable()
export class ReviewMediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  url(reviewId: number, fileId: number, access: 'public' | 'private'): string {
    const port = this.config.get<number>('PORT', 3000);
    const origin = this.config.get<string>(
      'REVIEW_MEDIA_ORIGIN',
      `http://localhost:${port}`,
    );
    const prefix = trimSlashes(this.config.get<string>('API_PREFIX', 'api/v1'));
    const path = [prefix, 'review-media', reviewId, fileId]
      .filter(Boolean)
      .join('/');
    const url = new URL(`/${path}`, origin);
    if (access === 'private') {
      const expiresAt = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
      url.searchParams.set(
        'token',
        `${expiresAt}.${this.signature(reviewId, fileId, expiresAt)}`,
      );
    }
    return url.href;
  }

  async read(reviewId: number, fileId: number, token?: string) {
    const image = await this.prisma.reviewImage.findFirst({
      where: {
        reviewId,
        fileId,
        file: { is: { purpose: 'REVIEW' } },
        review: { is: { deletedAt: null } },
      },
      select: {
        file: { select: { storageKey: true, mimeType: true } },
        review: {
          select: { status: true, product: { select: { status: true } } },
        },
      },
    });
    if (!image) throw this.notFound();

    const isPublic =
      image.review.status === ReviewStatus.APPROVED &&
      image.review.product.status === ProductStatus.ACTIVE;
    if (!isPublic && !this.hasValidToken(reviewId, fileId, token))
      throw this.notFound();

    const { storageKey, mimeType } = image.file;
    const extension = STORAGE_KEY.exec(storageKey)?.[1];
    if (
      !extension ||
      mimeType !== (extension === 'jpg' ? 'image/jpeg' : 'image/png')
    ) {
      throw this.notFound();
    }
    const directory = this.config.get<string>('UPLOAD_DEST', './uploads');
    const bytes = await readFile(resolve(directory, storageKey)).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') throw this.notFound();
        throw error;
      },
    );
    return { bytes, mimeType };
  }

  private hasValidToken(
    reviewId: number,
    fileId: number,
    token?: string,
  ): boolean {
    const match = /^(\d{10,13})\.([a-f0-9]{64})$/.exec(token ?? '');
    if (!match) return false;
    const expiresAt = Number(match[1]);
    if (expiresAt <= Math.floor(Date.now() / 1000)) return false;
    return timingSafeEqual(
      Buffer.from(match[2], 'hex'),
      Buffer.from(this.signature(reviewId, fileId, expiresAt), 'hex'),
    );
  }

  private signature(
    reviewId: number,
    fileId: number,
    expiresAt: number,
  ): string {
    const secret =
      this.config.get<string>('JWT_ACCESS_SECRET') ??
      this.config.getOrThrow<string>('JWT_SECRET');
    return createHmac('sha256', secret)
      .update(`m10:review-media:v1:${reviewId}:${fileId}:${expiresAt}`)
      .digest('hex');
  }

  private notFound(): NotFoundException {
    return new NotFoundException(
      apiErrorPayload(ErrorCode.NOT_FOUND, 'Không tìm thấy ảnh đánh giá.'),
    );
  }
}
