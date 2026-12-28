import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ProductStatus, ReviewStatus } from '@prisma/client';
import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types';
import { validationExceptionFactory } from '../../../src/common/errors/api-error';
import { PrismaService } from '../../../src/modules/prisma/prisma.service';
import { ReviewMediaService } from '../../../src/modules/reviews/services/review-media.service';

const reviewId = 12;
const fileId = 34;
const mediaPath = `/api/v1/review-media/${reviewId}/${fileId}`;
const pngKey = 'd4a06aba-e5c8-4268-a33f-117622da647c.png';
const jpgKey = '3d9e0906-05eb-4a1d-9970-0f1213d472af.jpg';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=',
  'base64',
);
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);

function imageRow(
  overrides: {
    status?: ReviewStatus;
    productStatus?: ProductStatus;
    storageKey?: string;
    mimeType?: string;
  } = {},
) {
  const {
    status = ReviewStatus.APPROVED,
    productStatus = ProductStatus.ACTIVE,
    storageKey = pngKey,
    mimeType = 'image/png',
  } = overrides;
  return {
    file: { storageKey, mimeType },
    review: { status, product: { status: productStatus } },
  };
}

describe('M10 review media (HTTP)', () => {
  let app: INestApplication<App>;
  let media: ReviewMediaService;
  let uploadDir: string;
  const findFirst = jest.fn();
  const originalEnv = process.env;

  beforeAll(async () => {
    uploadDir = await mkdtemp(join(tmpdir(), 'm10-review-media-'));
    await Promise.all([
      writeFile(join(uploadDir, pngKey), png),
      writeFile(join(uploadDir, jpgKey), jpeg),
    ]);
    process.env = {
      ...originalEnv,
      NODE_ENV: 'test',
      DATABASE_URL: 'mysql://test:test@localhost:3306/forher_test_db',
      JWT_SECRET: 'm10-review-media-test-secret-only',
      JWT_ACCESS_SECRET: 'm10-review-media-test-access-only',
      UPLOAD_DEST: uploadDir,
      API_PREFIX: 'api/v1',
      REVIEW_MEDIA_ORIGIN: 'https://media.example.test',
      KIOT_ENABLED: 'false',
    };
    const { AppModule } = await import('../../../src/app.module');
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ reviewImage: { findFirst } })
      .compile();
    app = fixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: validationExceptionFactory,
      }),
    );
    media = app.get(ReviewMediaService);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    process.env = originalEnv;
    if (uploadDir) {
      await Promise.all(
        [pngKey, jpgKey].map((key) =>
          rm(join(uploadDir, key), { force: true }),
        ),
      );
      await rmdir(uploadDir);
    }
  });

  beforeEach(() => {
    findFirst.mockReset().mockResolvedValue(imageRow());
  });

  it.each([
    ['image/png', pngKey, png],
    ['image/jpeg', jpgKey, jpeg],
  ])(
    'returns raw %s bytes for an approved review on an active product',
    async (mimeType, storageKey, bytes) => {
      findFirst.mockResolvedValue(imageRow({ storageKey, mimeType }));
      const url = new URL(media.url(reviewId, fileId, 'public'));
      expect(url.origin).toBe('https://media.example.test');
      expect(url.search).toBe('');
      const response = await request(app.getHttpServer())
        .get(url.pathname)
        .expect(200)
        .expect('Content-Type', mimeType)
        .expect('Cache-Control', 'no-store')
        .expect('Cross-Origin-Resource-Policy', 'cross-origin');
      expect(response.body).toEqual(bytes);
      expect(response.headers['x-request-id']).toEqual(expect.any(String));
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            reviewId,
            fileId,
            file: { is: { purpose: 'REVIEW' } },
            review: { is: { deletedAt: null } },
          },
        }),
      );
    },
  );

  it.each([
    { status: ReviewStatus.PENDING },
    { status: ReviewStatus.HIDDEN },
    { productStatus: ProductStatus.DRAFT },
  ])('requires a signed URL for non-public media (%o)', async (overrides) => {
    findFirst.mockResolvedValue(imageRow(overrides));
    await request(app.getHttpServer()).get(mediaPath).expect(404);
    const url = new URL(media.url(reviewId, fileId, 'private'));
    await request(app.getHttpServer())
      .get(url.pathname + url.search)
      .expect(200);
  });

  it('rejects an expired token, a modified token and a token for another file', async () => {
    findFirst.mockResolvedValue(imageRow({ status: ReviewStatus.PENDING }));
    const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.now() - 601_000);
    const expired = new URL(media.url(reviewId, fileId, 'private'));
    clock.mockRestore();
    const valid = new URL(media.url(reviewId, fileId, 'private'));
    const token = valid.searchParams.get('token')!;
    const last = token.endsWith('0') ? '1' : '0';
    await request(app.getHttpServer())
      .get(expired.pathname + expired.search)
      .expect(404);
    await request(app.getHttpServer())
      .get(mediaPath)
      .query({ token: token.slice(0, -1) + last })
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/review-media/${reviewId}/35`)
      .query({ token })
      .expect(404);
  });

  it('rejects unavailable links even when the token is valid', async () => {
    findFirst.mockResolvedValue(null);
    const url = new URL(media.url(reviewId, fileId, 'private'));
    const response = await request(app.getHttpServer())
      .get(url.pathname + url.search)
      .expect(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it.each([
    { storageKey: '12ff2eda-b035-4813-8c8d-3cf29c7548c0.png' },
    { storageKey: '../private.png' },
    { mimeType: 'image/jpeg' },
  ])('rejects missing or invalid stored files (%o)', async (overrides) => {
    findFirst.mockResolvedValue(imageRow(overrides));
    await request(app.getHttpServer()).get(mediaPath).expect(404);
  });

  it('rejects malformed params before reading media metadata', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/review-media/2147483648/34')
      .expect(400);
    await request(app.getHttpServer())
      .get(mediaPath)
      .query({ token: 'invalid' })
      .expect(400);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
