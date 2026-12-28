import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import {
  ProductStatus,
  ReviewStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { load } from 'js-yaml';
import request from 'supertest';
import type { App } from 'supertest/types';
import { validationExceptionFactory } from '../../../src/common/errors/api-error';
import { createSwaggerDocument } from '../../../src/common/swagger/swagger.setup';
import { PrismaService } from '../../../src/modules/prisma/prisma.service';

interface YamlOperation {
  operationId?: string;
  'x-roles'?: string[];
  security?: unknown[];
  parameters?: Array<{ $ref?: string; name?: string; in?: string }>;
  responses?: Record<string, unknown>;
}

interface YamlSchema {
  properties?: Record<string, unknown>;
  required?: string[];
}

interface YamlOpenApi {
  paths: Record<string, Record<string, YamlOperation>>;
  components: {
    schemas: Record<string, YamlSchema>;
  };
}

interface NestSchema {
  $ref?: string;
  type?: string;
  properties?: Record<string, NestSchema & { items?: NestSchema }>;
  items?: NestSchema;
  required?: string[];
}

interface NestOperation {
  operationId?: string;
  security?: Array<Record<string, unknown>>;
  parameters?: Array<{ name?: string; in?: string; required?: boolean }>;
  responses?: Record<
    string,
    {
      content?: {
        'application/json'?: {
          schema?: NestSchema;
        };
      };
    }
  >;
}

const M10_ENDPOINTS = [
  {
    yamlPath: '/products/{productId}/reviews',
    method: 'get' as const,
    operationId: 'm10_get_products_productId_reviews',
    roles: ['PUBLIC'] as const,
    successStatus: '200',
  },
  {
    yamlPath: '/products/{productId}/review-statistics',
    method: 'get' as const,
    operationId: 'm10_get_products_productId_review_statistics',
    roles: ['PUBLIC'] as const,
    successStatus: '200',
  },
  {
    yamlPath: '/me/reviews',
    method: 'post' as const,
    operationId: 'm10_post_me_reviews',
    roles: ['CUSTOMER'] as const,
    successStatus: '201',
  },
  {
    yamlPath: '/admin/reviews',
    method: 'get' as const,
    operationId: 'm10_get_admin_reviews',
    roles: ['ADMIN', 'STAFF'] as const,
    successStatus: '200',
  },
  {
    yamlPath: '/admin/reviews/{reviewId}',
    method: 'get' as const,
    operationId: 'm10_get_admin_reviews_reviewId',
    roles: ['ADMIN', 'STAFF'] as const,
    successStatus: '200',
  },
  {
    yamlPath: '/admin/reviews/{reviewId}/moderation',
    method: 'post' as const,
    operationId: 'm10_post_admin_reviews_reviewId_moderation',
    roles: ['ADMIN', 'STAFF'] as const,
    successStatus: '200',
  },
  {
    yamlPath: '/admin/reviews/{reviewId}',
    method: 'delete' as const,
    operationId: 'm10_delete_admin_reviews_reviewId',
    roles: ['ADMIN'] as const,
    successStatus: '204',
  },
] as const;

const secret = 'm10-contract-gate-test-secret-only';

function schemaNameFromRef(ref?: string): string | undefined {
  return ref?.split('/').pop();
}

function makeReviewRecord(id: number, status: ReviewStatus) {
  return {
    id,
    productId: 21,
    userId: 3,
    orderItemId: 40 + id,
    rating: 5,
    content: 'Chất vải mềm và vừa vặn.',
    status,
    deletedAt: null,
    moderationReason: status === ReviewStatus.PENDING ? null : 'Đã duyệt.',
    version: status === ReviewStatus.PENDING ? 1 : 2,
    createdAt: new Date('2026-12-11T08:00:00Z'),
    user: { fullName: 'Nguyễn An' },
    orderItem: {
      variantId: 31,
      productName: 'Áo dài Mộc Tâm',
      sku: 'AD-DO-M',
      colorName: 'Đỏ',
      sizeCode: 'M',
      order: { id: 51, code: 'FH-51', status: 'DELIVERED' },
    },
    images: [],
  };
}

describe('M10 contract alignment (YAML vs Nest Swagger & HTTP envelopes)', () => {
  let app: INestApplication<App>;
  let yamlDoc: YamlOpenApi;
  let nestDoc: ReturnType<typeof createSwaggerDocument>;
  const originalEnv = process.env;
  const jwt = new JwtService();

  const users: Record<number, UserRole> = {
    1: UserRole.ADMIN,
    2: UserRole.STAFF,
    3: UserRole.CUSTOMER,
  };

  let reviews = [makeReviewRecord(11, ReviewStatus.PENDING)];

  const tx = {
    product: {
      findFirst: jest.fn(({ where }: { where: { id: number } }) =>
        where.id === 21 ? { id: 21, status: ProductStatus.ACTIVE } : null,
      ),
    },
    orderItem: {
      findFirst: jest.fn(() => ({
        order: { status: 'DELIVERED' },
        variant: { productId: 21 },
      })),
    },
    file: { count: jest.fn().mockResolvedValue(0) },
    review: {
      count: jest.fn(() => reviews.filter((r) => !r.deletedAt).length),
      findMany: jest.fn(() => reviews.filter((r) => !r.deletedAt)),
      findUnique: jest.fn(() => null),
      findFirst: jest.fn(({ where }: { where: { id: number } }) => {
        const found = reviews.find((r) => r.id === where.id && !r.deletedAt);
        return found ? { ...found } : null;
      }),
      create: jest.fn(
        ({
          data,
        }: {
          data: { orderItemId: number; rating: number; content: string };
        }) => {
          const created = makeReviewRecord(12, ReviewStatus.PENDING);
          created.orderItemId = data.orderItemId;
          created.rating = data.rating;
          created.content = data.content;
          reviews.push(created);
          return Promise.resolve(created);
        },
      ),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: { id: number; version: number; status?: ReviewStatus };
          data: {
            status?: ReviewStatus;
            moderationReason?: string;
            deletedAt?: Date;
            version: { increment: number };
          };
        }) => {
          const row = reviews.find(
            (r) =>
              r.id === where.id &&
              !r.deletedAt &&
              r.version === where.version &&
              (where.status === undefined || r.status === where.status),
          );
          if (!row) return { count: 0 };
          if (data.status !== undefined) row.status = data.status;
          if (data.moderationReason !== undefined)
            row.moderationReason = data.moderationReason;
          if (data.deletedAt !== undefined)
            (row as { deletedAt: Date | null }).deletedAt = data.deletedAt;
          row.version += data.version.increment;
          return { count: 1 };
        },
      ),
      groupBy: jest.fn(() => [{ rating: 5, _count: { _all: 1 } }]),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 1n }) },
    idempotencyKey: {
      deleteMany: jest.fn(),
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 1n }),
      update: jest.fn(),
    },
  };

  function tokenFor(userId: number) {
    return jwt.sign(
      {
        sub: String(userId),
        sid: String(userId),
        type: 'access',
        role: users[userId],
        email: `m10-role-${userId}@example.test`,
      },
      { secret, expiresIn: '15m' },
    );
  }

  beforeAll(async () => {
    yamlDoc = load(
      readFileSync(
        join(process.cwd(), '..', 'docs', 'for-her-fashion-openapi.yaml'),
        'utf8',
      ),
    ) as YamlOpenApi;

    process.env = {
      ...originalEnv,
      NODE_ENV: 'test',
      DATABASE_URL: 'mysql://test:test@localhost:3306/forher_test_db',
      JWT_SECRET: secret,
      JWT_ACCESS_SECRET: secret,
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
        user: {
          findUnique: jest.fn(({ where: { id } }: { where: { id: number } }) => ({
            id,
            status: UserStatus.ACTIVE,
            emailVerifiedAt: new Date(),
            email: `m10-role-${id}@example.test`,
            role: users[id],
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
    nestDoc = createSwaggerDocument(app);
  });

  afterAll(async () => {
    await app?.close();
    process.env = originalEnv;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    reviews = [makeReviewRecord(11, ReviewStatus.PENDING)];
  });

  it.each(M10_ENDPOINTS)(
    'matches YAML and Nest Swagger for $method $yamlPath ($operationId)',
    ({ yamlPath, method, operationId, roles, successStatus }) => {
      const yamlOp = yamlDoc.paths[yamlPath]?.[method];
      const nestPath = `/api/v1${yamlPath}`;
      const nestOp = (
        nestDoc.paths[nestPath] as Record<string, NestOperation> | undefined
      )?.[method];

      expect(yamlOp).toBeDefined();
      expect(nestOp).toBeDefined();
      expect(yamlOp?.operationId).toBe(operationId);
      expect(nestOp?.operationId).toBe(operationId);
      const compareStrings = (left: string, right: string) =>
        left.localeCompare(right, 'en');
      expect([...(yamlOp?.['x-roles'] ?? [])].sort(compareStrings)).toEqual(
        [...roles].sort(compareStrings),
      );

      if (roles[0] === 'PUBLIC') {
        expect(yamlOp?.security).toEqual([]);
        expect(nestOp?.security ?? []).toEqual([]);
      } else {
        expect(nestOp?.security).toEqual(
          expect.arrayContaining([{ BearerAuth: [] }]),
        );
      }

      expect(yamlOp?.responses?.[successStatus]).toBeDefined();
      expect(nestOp?.responses?.[successStatus]).toBeDefined();

      if (successStatus === '204') {
        expect(nestOp?.responses?.['204']?.content).toBeUndefined();
      } else {
        const envelopeSchema =
          nestOp?.responses?.[successStatus]?.content?.['application/json']
            ?.schema;
        expect(envelopeSchema?.required).toEqual(
          expect.arrayContaining(['data', 'traceId']),
        );
        expect(envelopeSchema?.properties).toHaveProperty('data');
        expect(envelopeSchema?.properties).toHaveProperty('traceId');
      }
    },
  );

  it('aligns main response schema fields between YAML and Nest Swagger for all M10 models', () => {
    const nestSchemas = (nestDoc.components?.schemas ?? {}) as Record<
      string,
      NestSchema
    >;

    const yamlReviewFields = Object.keys(
      yamlDoc.components.schemas.Review.properties ?? {},
    );
    const nestReviewFields = Object.keys(
      nestSchemas.ReviewResponseDto?.properties ?? {},
    );
    expect(nestReviewFields).toEqual(expect.arrayContaining(yamlReviewFields));

    const yamlPublicReviewFields = Object.keys(
      yamlDoc.components.schemas.PublicReview.properties ?? {},
    );
    const nestPublicReviewFields = Object.keys(
      nestSchemas.PublicReviewDto?.properties ?? {},
    );
    expect(nestPublicReviewFields).toEqual(
      expect.arrayContaining(yamlPublicReviewFields),
    );

    const yamlStatsFields = Object.keys(
      yamlDoc.components.schemas.ReviewStats.properties ?? {},
    );
    const nestStatsFields = Object.keys(
      nestSchemas.ReviewStatisticsDto?.properties ?? {},
    );
    expect(nestStatsFields).toEqual(expect.arrayContaining(yamlStatsFields));

    const statsByRatingRef = schemaNameFromRef(
      nestSchemas.ReviewStatisticsDto?.properties?.byRating?.$ref,
    );
    expect(
      Object.keys(nestSchemas[statsByRatingRef ?? '']?.properties ?? {}),
    ).toEqual(['1', '2', '3', '4', '5']);

    const listDataRef = schemaNameFromRef(
      (
        nestDoc.paths['/api/v1/admin/reviews']?.get as unknown as NestOperation
      )?.responses?.['200']?.content?.['application/json']?.schema?.properties
        ?.data?.$ref,
    );
    expect(
      Object.keys(nestSchemas[listDataRef ?? '']?.properties ?? {}),
    ).toEqual(['items', 'pagination']);

    const publicListRef = schemaNameFromRef(
      (
        nestDoc.paths['/api/v1/products/{productId}/reviews']
          ?.get as unknown as NestOperation
      )?.responses?.['200']?.content?.['application/json']?.schema?.properties
        ?.data?.$ref,
    );
    expect(
      Object.keys(nestSchemas[publicListRef ?? '']?.properties ?? {}),
    ).toEqual(['items', 'pagination']);
  });

  it('verifies X-Request-ID, { data, traceId }, { error, traceId }, 204 empty body, and roles across all 7 M10 routes', async () => {
    // 1 & 2. PUBLIC routes work without token and echo/generate X-Request-ID + { data, traceId }
    const publicList = await request(app.getHttpServer())
      .get('/api/v1/products/21/reviews')
      .set('X-Request-ID', 'm10-contract-public-list')
      .expect(200);
    expect(publicList.headers['x-request-id']).toBe('m10-contract-public-list');
    expect(publicList.body).toEqual({
      data: {
        items: expect.any(Array),
        pagination: { page: 1, limit: 20, total: 1 },
      },
      traceId: 'm10-contract-public-list',
    });

    const publicStats = await request(app.getHttpServer())
      .get('/api/v1/products/21/review-statistics')
      .expect(200);
    expect(publicStats.headers['x-request-id']).toEqual(expect.any(String));
    expect(publicStats.body).toEqual({
      data: {
        averageRating: 5,
        total: 1,
        byRating: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 1 },
      },
      traceId: publicStats.headers['x-request-id'],
    });

    // 3. POST /me/reviews -> 201 CUSTOMER, 401 anon, 403 STAFF/ADMIN
    await request(app.getHttpServer())
      .post('/api/v1/me/reviews')
      .set('Idempotency-Key', 'm10-contract-key-001')
      .send({ orderItemId: '41', rating: 5, comment: 'Rất tốt' })
      .expect(401)
      .then((res) => {
        expect(res.headers['x-request-id']).toEqual(expect.any(String));
        expect(res.body).toEqual({
          error: {
            code: 'UNAUTHORIZED',
            message: expect.any(String),
            details: [],
          },
          traceId: res.headers['x-request-id'],
        });
      });

    await request(app.getHttpServer())
      .post('/api/v1/me/reviews')
      .set('Authorization', `Bearer ${tokenFor(2)}`)
      .set('Idempotency-Key', 'm10-contract-key-002')
      .set('X-Request-ID', 'm10-contract-403')
      .send({ orderItemId: '41', rating: 5, comment: 'Rất tốt' })
      .expect(403)
      .then((res) => {
        expect(res.headers['x-request-id']).toBe('m10-contract-403');
        expect(res.body).toEqual({
          error: {
            code: 'FORBIDDEN',
            message: expect.any(String),
            details: [],
          },
          traceId: 'm10-contract-403',
        });
      });

    const created = await request(app.getHttpServer())
      .post('/api/v1/me/reviews')
      .set('Authorization', `Bearer ${tokenFor(3)}`)
      .set('Idempotency-Key', 'm10-contract-key-003')
      .set('X-Request-ID', 'm10-contract-create')
      .send({ orderItemId: '42', rating: 5, comment: 'Rất tốt' })
      .expect(201);
    expect(created.headers['x-request-id']).toBe('m10-contract-create');
    expect(created.body).toEqual({
      data: expect.objectContaining({ id: '12', status: 'PENDING', version: 1 }),
      traceId: 'm10-contract-create',
    });

    // 4 & 5. GET /admin/reviews and GET /admin/reviews/:reviewId -> 200 STAFF/ADMIN, 403 CUSTOMER
    await request(app.getHttpServer())
      .get('/api/v1/admin/reviews')
      .set('Authorization', `Bearer ${tokenFor(3)}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/reviews/11')
      .set('Authorization', `Bearer ${tokenFor(3)}`)
      .expect(403);

    const adminList = await request(app.getHttpServer())
      .get('/api/v1/admin/reviews')
      .set('Authorization', `Bearer ${tokenFor(2)}`)
      .set('X-Request-ID', 'm10-contract-admin-list')
      .expect(200);
    expect(adminList.body.traceId).toBe('m10-contract-admin-list');

    const adminDetail = await request(app.getHttpServer())
      .get('/api/v1/admin/reviews/11')
      .set('Authorization', `Bearer ${tokenFor(2)}`)
      .set('X-Request-ID', 'm10-contract-admin-detail')
      .expect(200);
    expect(adminDetail.body.traceId).toBe('m10-contract-admin-detail');

    // 6. POST /admin/reviews/:reviewId/moderation -> 200 STAFF/ADMIN, 403 CUSTOMER
    await request(app.getHttpServer())
      .post('/api/v1/admin/reviews/11/moderation')
      .set('Authorization', `Bearer ${tokenFor(3)}`)
      .set('Idempotency-Key', 'm10-contract-mod-cust')
      .send({ version: 1, action: 'APPROVE', reason: 'Không được phép.' })
      .expect(403);

    const moderated = await request(app.getHttpServer())
      .post('/api/v1/admin/reviews/11/moderation')
      .set('Authorization', `Bearer ${tokenFor(2)}`)
      .set('Idempotency-Key', 'm10-contract-mod-staff')
      .set('X-Request-ID', 'm10-contract-moderate')
      .send({ version: 1, action: 'APPROVE', reason: 'Hợp lệ.' })
      .expect(200);
    expect(moderated.headers['x-request-id']).toBe('m10-contract-moderate');
    expect(moderated.body).toEqual({
      data: expect.objectContaining({ status: 'APPROVED', version: 2 }),
      traceId: 'm10-contract-moderate',
    });

    // 7. DELETE /admin/reviews/:reviewId -> 403 STAFF, 204 ADMIN with empty body
    await request(app.getHttpServer())
      .delete('/api/v1/admin/reviews/11')
      .set('Authorization', `Bearer ${tokenFor(2)}`)
      .send({ version: 2, reason: 'Staff không được xóa.' })
      .expect(403);

    const deleted = await request(app.getHttpServer())
      .delete('/api/v1/admin/reviews/11')
      .set('Authorization', `Bearer ${tokenFor(1)}`)
      .set('X-Request-ID', 'm10-contract-delete')
      .send({ version: 2, reason: 'Xóa để kiểm tra 204.' })
      .expect(204);
    expect(deleted.headers['x-request-id']).toBe('m10-contract-delete');
    expect(deleted.text).toBe('');
    expect(deleted.headers['content-type']).toBeUndefined();
  });
});
