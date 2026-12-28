import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, ProductStatus, ReviewStatus } from '@prisma/client';
import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types';
import { validationExceptionFactory } from '../../../src/common/errors/api-error';
import { createSwaggerDocument } from '../../../src/common/swagger/swagger.setup';
import { PrismaService } from '../../../src/modules/prisma/prisma.service';

const productId = 21;
const basePath = '/api/v1/products';
const reviewsPath = basePath + '/21/reviews';
const statisticsPath = basePath + '/21/review-statistics';
const siteOrigin = 'https://media.example.test';
const pngKey = 'd4a06aba-e5c8-4268-a33f-117622da647c.png';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=',
  'base64',
);
const mediaFile = { storageKey: pngKey, mimeType: 'image/png' };

interface ReviewFixture {
  id: number;
  productId: number;
  rating: number;
  status: ReviewStatus;
  deletedAt: Date | null;
  createdAt: Date;
  content: string | null;
  userId: number;
  orderItemId: number;
  images: Array<{ fileId: number; file: typeof mediaFile }>;
}

function reviewFixture(
  id: number,
  overrides: Partial<ReviewFixture> = {},
): ReviewFixture {
  return {
    id,
    productId,
    rating: 5,
    status: ReviewStatus.APPROVED,
    deletedAt: null,
    createdAt: new Date('2026-12-11T01:00:00Z'),
    content: 'Hàng đẹp.',
    userId: 7,
    orderItemId: 40 + id,
    images: [],
    ...overrides,
  };
}

type QueryWhere = {
  productId: number;
  status: ReviewStatus;
  deletedAt: Date | null;
  rating?: number | { gte: number; lte: number };
};

describe('M10 public reviews (HTTP)', () => {
  let app: INestApplication<App>;
  let uploadDir: string;
  const originalEnv = process.env;
  const products = new Map<number, ProductStatus>([
    [productId, ProductStatus.ACTIVE],
    [22, ProductStatus.DRAFT],
    [23, ProductStatus.ACTIVE],
    [24, ProductStatus.DISCONTINUED],
  ]);
  const rows = [
    reviewFixture(11, { rating: 4, content: null }),
    reviewFixture(12, { images: [{ fileId: 61, file: mediaFile }] }),
    reviewFixture(13, { createdAt: new Date('2026-12-10T01:00:00Z') }),
    reviewFixture(14, { status: ReviewStatus.PENDING }),
    reviewFixture(15, { status: ReviewStatus.HIDDEN }),
    reviewFixture(16, { deletedAt: new Date('2026-12-11T01:02:00Z') }),
    reviewFixture(17, { productId: 22 }),
    reviewFixture(18, { rating: 0 }),
    reviewFixture(19, { status: ReviewStatus.REJECTED }),
    reviewFixture(20, { productId: 24 }),
  ];

  function matchingRows(where: QueryWhere): ReviewFixture[] {
    return rows.filter(
      (row) =>
        row.productId === where.productId &&
        row.status === where.status &&
        row.deletedAt === where.deletedAt &&
        (typeof where.rating === 'number'
          ? row.rating === where.rating
          : !where.rating ||
            (row.rating >= where.rating.gte && row.rating <= where.rating.lte)),
    );
  }

  const tx = {
    product: {
      findFirst: jest.fn(
        ({ where }: { where: { id: number; status: ProductStatus } }) =>
          products.get(where.id) === where.status ? { id: where.id } : null,
      ),
    },
    review: {
      count: jest.fn(
        ({ where }: { where: QueryWhere }) => matchingRows(where).length,
      ),
      findMany: jest.fn(
        ({
          where,
          skip,
          take,
        }: {
          where: QueryWhere;
          skip: number;
          take: number;
        }) =>
          matchingRows(where)
            .sort(
              (a, b) =>
                b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
            )
            .slice(skip, skip + take),
      ),
      groupBy: jest.fn(({ where }: { where: QueryWhere }) => {
        const counts = new Map<number, number>();
        for (const { rating } of matchingRows(where))
          counts.set(rating, (counts.get(rating) ?? 0) + 1);
        return [...counts].map(([rating, count]) => ({
          rating,
          _count: { _all: count },
        }));
      }),
    },
  };
  const transaction = jest.fn((run: (client: typeof tx) => unknown) => run(tx));

  beforeAll(async () => {
    uploadDir = await mkdtemp(join(tmpdir(), 'm10-public-reviews-'));
    await writeFile(join(uploadDir, pngKey), png);
    process.env = {
      ...originalEnv,
      NODE_ENV: 'test',
      DATABASE_URL: 'mysql://test:test@localhost:3306/forher_test_db',
      JWT_SECRET: 'm10-public-reviews-test-secret',
      JWT_ACCESS_SECRET: 'm10-public-reviews-test-access',
      UPLOAD_DEST: uploadDir,
      API_PREFIX: 'api/v1',
      REVIEW_MEDIA_ORIGIN: siteOrigin,
      KIOT_ENABLED: 'false',
    };

    const { AppModule } = await import('../../../src/app.module');
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({
        ...tx,
        $transaction: transaction,
        reviewImage: {
          findFirst: jest.fn().mockResolvedValue({
            file: mediaFile,
            review: {
              status: ReviewStatus.APPROVED,
              product: { status: ProductStatus.ACTIVE },
            },
          }),
        },
      })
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
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    process.env = originalEnv;
    if (uploadDir) {
      await rm(join(uploadDir, pngKey), { force: true });
      await rmdir(uploadDir);
    }
  });

  beforeEach(() => jest.clearAllMocks());

  it('registers both GET operations on the live Nest application', () => {
    const { paths } = createSwaggerDocument(app);
    expect(paths[basePath + '/{productId}/reviews']?.get).toMatchObject({
      operationId: 'm10_get_products_productId_reviews',
      responses: { 200: expect.any(Object) },
    });
    expect(
      paths[basePath + '/{productId}/review-statistics']?.get,
    ).toMatchObject({
      operationId: 'm10_get_products_productId_review_statistics',
      responses: { 200: expect.any(Object) },
    });
  });

  it('lists only publicly eligible reviews in stable order and serves their images without credentials', async () => {
    const response = await request(app.getHttpServer())
      .get(reviewsPath)
      .set('X-Request-ID', 'sprint3-public-list')
      .expect(200);
    expect(response.headers['x-request-id']).toBe('sprint3-public-list');
    expect(response.body.traceId).toBe('sprint3-public-list');
    expect(response.body.data.pagination).toEqual({
      page: 1,
      limit: 20,
      total: 3,
    });
    const imageUrl = siteOrigin + '/api/v1/review-media/12/61';
    expect(response.body.data.items).toEqual([
      {
        id: '12',
        productId: '21',
        rating: 5,
        comment: 'Hàng đẹp.',
        imageFileIds: ['61'],
        images: [{ fileId: '61', url: imageUrl, mimeType: 'image/png' }],
      },
      {
        id: '11',
        productId: '21',
        rating: 4,
        comment: '',
        imageFileIds: [],
        images: [],
      },
      {
        id: '13',
        productId: '21',
        rating: 5,
        comment: 'Hàng đẹp.',
        imageFileIds: [],
        images: [],
      },
    ]);
    expect(tx.review.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          productId,
          status: ReviewStatus.APPROVED,
          deletedAt: null,
          rating: { gte: 1, lte: 5 },
        },
        skip: 0,
        take: 20,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    });
    const image = await request(app.getHttpServer())
      .get(new URL(imageUrl).pathname)
      .expect(200)
      .expect('Content-Type', 'image/png');
    expect(image.body).toEqual(png);
  });

  it('filters by rating and paginates the filtered result', async () => {
    const response = await request(app.getHttpServer())
      .get(reviewsPath)
      .query({ rating: 5, page: 2, limit: 1 })
      .expect(200);
    expect(response.body.data.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 2,
    });
    expect(
      response.body.data.items.map(({ id }: { id: string }) => id),
    ).toEqual(['13']);
    expect(tx.review.count).toHaveBeenCalledWith({
      where: {
        productId,
        status: ReviewStatus.APPROVED,
        deletedAt: null,
        rating: 5,
      },
    });
  });

  it('returns empty results for an out-of-range page without making an oversized query', async () => {
    const response = await request(app.getHttpServer())
      .get(reviewsPath)
      .query({ page: 2147483647, limit: 100 })
      .expect(200);
    expect(response.body.data).toEqual({
      items: [],
      pagination: { page: 2147483647, limit: 100, total: 3 },
    });
    expect(tx.review.findMany).not.toHaveBeenCalled();
  });

  it('groups only visible reviews and rounds the weighted average to two decimals', async () => {
    const response = await request(app.getHttpServer())
      .get(statisticsPath)
      .expect(200);
    expect(response.body.data).toEqual({
      averageRating: 4.67,
      total: 3,
      byRating: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 2 },
    });
    expect(tx.review.groupBy).toHaveBeenCalledWith({
      by: ['rating'],
      where: {
        productId,
        status: ReviewStatus.APPROVED,
        deletedAt: null,
        rating: { gte: 1, lte: 5 },
      },
      _count: { _all: true },
    });
  });

  it('returns zero statistics and an empty list for an active product with no reviews', async () => {
    const stats = await request(app.getHttpServer())
      .get(basePath + '/23/review-statistics')
      .expect(200);
    expect(stats.body.data).toEqual({
      averageRating: 0,
      total: 0,
      byRating: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    });
    const list = await request(app.getHttpServer())
      .get(basePath + '/23/reviews')
      .expect(200);
    expect(list.body.data).toEqual({
      items: [],
      pagination: { page: 1, limit: 20, total: 0 },
    });
  });

  it.each([22, 24, 99])(
    'returns 404 for draft, discontinued or missing products (%i)',
    async (id) => {
      await request(app.getHttpServer())
        .get(basePath + '/' + id + '/reviews')
        .expect(404);
      await request(app.getHttpServer())
        .get(basePath + '/' + id + '/review-statistics')
        .expect(404);
      expect(tx.review.count).not.toHaveBeenCalled();
      expect(tx.review.groupBy).not.toHaveBeenCalled();
    },
  );

  it.each([
    '?rating=0',
    '?rating=6',
    '?rating=4.5',
    '?rating=4&rating=5',
    '?page=0',
    '?page=2147483648',
    '?limit=101',
    '?limit=0',
    '?status=HIDDEN',
  ])('returns 400 for invalid list query %s', async (query) => {
    await request(app.getHttpServer())
      .get(reviewsPath + query)
      .expect(400);
    expect(tx.product.findFirst).not.toHaveBeenCalled();
  });

  it('validates the product ID on both routes', async () => {
    await request(app.getHttpServer())
      .get(basePath + '/0/reviews')
      .expect(400);
    await request(app.getHttpServer())
      .get(basePath + '/2147483648/review-statistics')
      .expect(400);
    expect(tx.product.findFirst).not.toHaveBeenCalled();
  });
});
