import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import {
  Prisma,
  ProductStatus,
  ReviewStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { App } from 'supertest/types';
import { validationExceptionFactory } from '../../../src/common/errors/api-error';
import { createSwaggerDocument } from '../../../src/common/swagger/swagger.setup';
import { PrismaService } from '../../../src/modules/prisma/prisma.service';

const endpoint = '/api/v1/me/reviews';
const accessSecret = 'm10-customer-reviews-test-secret';
const key = 'm10-customer-intent-1';
const body = { orderItemId: '41', rating: 5, comment: 'Sản phẩm đẹp.' };
const pngKey = 'd4a06aba-e5c8-4268-a33f-117622da647c.png';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=',
  'base64',
);

interface ReviewCreateCall {
  data: {
    productId: number;
    userId: number;
    orderItemId: number;
    rating: number;
    content: string;
    status: ReviewStatus;
    images: { create: Array<{ fileId: number; sortOrder: number }> };
  };
}

function makeReviewRecord({ data }: ReviewCreateCall) {
  return {
    ...data,
    id: 101,
    createdAt: new Date('2026-12-11T00:00:00Z'),
    moderationReason: null,
    version: 1,
    user: { fullName: 'Khách thử nghiệm' },
    orderItem: {
      variantId: 31,
      productName: 'Áo dài',
      sku: 'AD-DO-M',
      colorName: 'Đỏ',
      sizeCode: 'M',
      order: { id: 51, code: 'FH-51', status: 'DELIVERED', kiotvietLink: null },
    },
    images: data.images.create.map(({ fileId }) => ({
      fileId,
      file: { mimeType: 'image/png' },
    })),
  };
}

describe('M10 customer reviews (HTTP)', () => {
  let app: INestApplication<App>;
  let uploadDir: string;
  let createAs: (
    payload: unknown,
    idempotencyKey?: string,
    role?: UserRole,
  ) => request.Test;
  const originalEnv = process.env;
  const tx = {
    orderItem: { findFirst: jest.fn() },
    file: { count: jest.fn() },
    review: { findUnique: jest.fn(), create: jest.fn() },
    idempotencyKey: {
      deleteMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const lookupMedia = jest.fn();

  beforeAll(async () => {
    uploadDir = await mkdtemp(join(tmpdir(), 'm10-customer-reviews-'));
    await writeFile(join(uploadDir, pngKey), png);
    process.env = {
      ...originalEnv,
      NODE_ENV: 'test',
      DATABASE_URL: 'mysql://test:test@localhost:3306/forher_test_db',
      JWT_SECRET: accessSecret,
      JWT_ACCESS_SECRET: accessSecret,
      UPLOAD_DEST: uploadDir,
      API_PREFIX: 'api/v1',
      REVIEW_MEDIA_ORIGIN: 'https://media.example.test',
      KIOT_ENABLED: 'false',
    };
    const { AppModule } = await import('../../../src/app.module');
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({
        ...tx,
        $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
        reviewImage: { findFirst: lookupMedia },
        user: {
          findUnique: jest.fn(({ where: { id } }: { where: { id: number } }) => ({
            id,
            status: UserStatus.ACTIVE,
            emailVerifiedAt: new Date(),
            email: 'review@example.test',
            role: id === 8 ? UserRole.STAFF : UserRole.CUSTOMER,
          })),
        },
        authSession: {
          findUnique: jest.fn(({ where: { id } }: { where: { id: number } }) => ({
            userId: id,
            revokedAt: null,
            expiresAt: new Date(Date.now() + 900_000),
          })),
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

    const jwt = new JwtService();
    createAs = (payload, idempotencyKey = key, role = UserRole.CUSTOMER) => {
      const id = role === UserRole.STAFF ? '8' : '7';
      const token = jwt.sign(
        {
          sub: id,
          sid: id,
          type: 'access',
          role,
          email: 'review@example.test',
        },
        { secret: accessSecret, expiresIn: '15m' },
      );
      return request(app.getHttpServer())
        .post(endpoint)
        .set('Authorization', 'Bearer ' + token)
        .set('Idempotency-Key', idempotencyKey)
        .send(payload as Record<string, unknown>);
    };
  });

  afterAll(async () => {
    await app?.close();
    process.env = originalEnv;
    if (uploadDir) {
      await rm(join(uploadDir, pngKey), { force: true });
      await rmdir(uploadDir);
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
    tx.orderItem.findFirst.mockReset().mockResolvedValue({
      order: { status: 'DELIVERED' },
      variant: { productId: 21 },
    });
    tx.file.count.mockReset().mockResolvedValue(1);
    tx.review.findUnique.mockReset().mockResolvedValue(null);
    tx.review.create.mockReset().mockImplementation(
      (input: ReviewCreateCall) => Promise.resolve(makeReviewRecord(input)),
    );
    tx.idempotencyKey.findUnique.mockReset().mockResolvedValue(null);
    tx.idempotencyKey.create.mockReset().mockResolvedValue({ id: 1n });
    tx.idempotencyKey.update.mockReset();
    lookupMedia.mockReset().mockResolvedValue({
      file: { mimeType: 'image/png', storageKey: pngKey },
      review: {
        status: ReviewStatus.PENDING,
        product: { status: ProductStatus.ACTIVE },
      },
    });
  });

  it('registers the live route, response and idempotency header in Nest Swagger', () => {
    const document = createSwaggerDocument(app);
    const operation = document.paths[endpoint]?.post;
    expect(operation?.operationId).toBe('m10_post_me_reviews');
    expect(operation?.responses['201']).toBeDefined();
    expect(operation?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          in: 'header',
          name: 'Idempotency-Key',
          required: true,
        }),
      ]),
    );
  });

  it('creates a pending review without images for the authenticated order owner', async () => {
    const response = await createAs(body)
      .set('X-Request-ID', 'sprint2-submit')
      .expect(201);
    expect(response.headers['x-request-id']).toBe('sprint2-submit');
    expect(response.body).toEqual({
      traceId: 'sprint2-submit',
      data: {
        id: '101',
        productId: '21',
        customerId: '7',
        customerName: 'Khách thử nghiệm',
        orderId: '51',
        orderCode: 'Chờ đồng bộ',
        orderStatus: 'DELIVERED',
        orderItemId: '41',
        variantId: '31',
        productName: 'Áo dài',
        sku: 'AD-DO-M',
        colorName: 'Đỏ',
        sizeCode: 'M',
        rating: 5,
        comment: body.comment,
        imageFileIds: [],
        images: [],
        status: 'PENDING',
        moderationReason: null,
        version: 1,
        createdAt: '2026-12-11T00:00:00.000Z',
      },
    });
    expect(tx.orderItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 41, order: { userId: 7 } },
      }),
    );
    expect(tx.file.count).not.toHaveBeenCalled();
  });

  it('uses the uploaded file metadata and returns an image URL that opens', async () => {
    const response = await createAs({ ...body, imageFileIds: ['61'] }).expect(
      201,
    );
    expect(tx.file.count).toHaveBeenCalledWith({
      where: {
        id: { in: [61] },
        uploadedBy: 7,
        purpose: 'REVIEW',
        mimeType: { in: ['image/jpeg', 'image/png'] },
        sizeBytes: { gt: 0, lte: 5 * 1024 * 1024 },
      },
    });
    expect(tx.review.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          images: { create: [{ fileId: 61, sortOrder: 0 }] },
        }),
      }),
    );
    const { fileId, mimeType, url } = response.body.data.images[0];
    expect({ fileId, mimeType }).toEqual({
      fileId: '61',
      mimeType: 'image/png',
    });
    const signed = new URL(url);
    const image = await request(app.getHttpServer())
      .get(signed.pathname + signed.search)
      .expect(200)
      .expect('Content-Type', 'image/png');
    expect(image.body).toEqual(png);
  });

  it('denies anonymous, STAFF, and a request without a valid key', async () => {
    await request(app.getHttpServer()).post(endpoint).send(body).expect(401);
    await createAs(body, key, UserRole.STAFF).expect(403);
    await createAs(body, '').expect(400);
    expect(tx.review.create).not.toHaveBeenCalled();
  });

  it.each([
    { orderItemId: 41 },
    { orderItemId: '2147483648' },
    { rating: 0 },
    { rating: 6 },
    { rating: 4.5 },
    { rating: '5' },
    { comment: 42 },
    { comment: undefined },
    { imageFileIds: null },
    { imageFileIds: ['61', '61'] },
    { imageFileIds: ['1', '2', '3', '4', '5', '6'] },
    { imageFileIds: [61] },
    { productId: '999' },
  ])('rejects invalid payload fields (%o)', async (invalid) => {
    await createAs({ ...body, ...invalid }).expect(400);
    expect(tx.review.create).not.toHaveBeenCalled();
  });

  it('returns 404 for missing or foreign order lines', async () => {
    tx.orderItem.findFirst.mockResolvedValue(null);
    await createAs(body).expect(404);
    expect(tx.review.create).not.toHaveBeenCalled();
  });

  it('returns 422 for undelivered orders', async () => {
    tx.orderItem.findFirst.mockResolvedValue({
      order: { status: 'SHIPPING' },
      variant: { productId: 21 },
    });
    await createAs(body).expect(422);
    expect(tx.review.create).not.toHaveBeenCalled();
  });

  it('returns 422 when any requested file fails the ownership or upload criteria', async () => {
    tx.file.count.mockResolvedValue(1);
    await createAs({ ...body, imageFileIds: ['61', '62'] }).expect(422);
    expect(tx.review.create).not.toHaveBeenCalled();
  });

  it('keeps the order line unavailable when a review exists, including a deleted review', async () => {
    tx.review.findUnique.mockResolvedValue({ id: 101 });
    await createAs(body, 'm10-customer-intent-2').expect(409);
    expect(tx.review.findUnique).toHaveBeenCalledWith({
      where: { orderItemId: 41 },
      select: { id: true },
    });
    expect(tx.review.create).not.toHaveBeenCalled();
  });

  it('returns 409 if the database unique constraint wins during insert', async () => {
    tx.review.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Duplicate order item', {
        code: 'P2002',
        clientVersion: '6',
      }),
    );
    const response = await createAs(body).expect(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });

  it('replays the same review with a fresh signed URL and rejects the same key with a new payload', async () => {
    const payload = { ...body, imageFileIds: ['61'] };
    const first = await createAs(payload).expect(201);
    const cached = {
      ...tx.idempotencyKey.create.mock.calls[0][0].data,
      ...tx.idempotencyKey.update.mock.calls[0][0].data,
    };
    expect(cached.response.images[0]).not.toHaveProperty('url');
    tx.idempotencyKey.findUnique.mockResolvedValue(cached);
    const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 2_000);
    try {
      const replayed = await createAs(payload).expect(201);
      expect(replayed.body.data.id).toBe(first.body.data.id);
      expect(replayed.body.data.images[0].url).not.toBe(
        first.body.data.images[0].url,
      );
    } finally {
      clock.mockRestore();
    }
    const conflict = await createAs({ ...payload, rating: 4 }).expect(409);
    expect(conflict.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(tx.review.create).toHaveBeenCalledTimes(1);
  });
});
