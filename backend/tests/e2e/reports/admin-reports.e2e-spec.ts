import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import {
  PaymentMethod,
  PaymentStatus,
  Prisma,
  UserRole,
  UserStatus,
} from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types';
import { validationExceptionFactory } from '../../../src/common/errors/api-error';
import { createSwaggerDocument } from '../../../src/common/swagger/swagger.setup';
import { PrismaService } from '../../../src/modules/prisma/prisma.service';

const ACCESS_SECRET = 'test-access-secret-with-at-least-32-chars';
const REFRESH_SECRET = 'test-refresh-secret-with-at-least-32-chars';

function userRow(id: number, role: UserRole) {
  return {
    id,
    email: `${role.toLowerCase()}@forher.local`,
    passwordHash: '',
    fullName: `${role} User`,
    phone: `090123456${id}`,
    role,
    status: UserStatus.ACTIVE,
    emailVerifiedAt: new Date(),
    lockedReason: null,
    createdBy: null,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe('M14 Admin Reports HTTP contract (E2E)', () => {
  let app: INestApplication<App>;
  let jwt: JwtService;
  let prismaStub: {
    onModuleInit: jest.Mock;
    onModuleDestroy: jest.Mock;
    user: { findUnique: jest.Mock; count: jest.Mock };
    authSession: { findUnique: jest.Mock };
    order: { findMany: jest.Mock; groupBy: jest.Mock };
    returnReceipt: { findMany: jest.Mock };
    paymentReconciliationCase: { count: jest.Mock };
    orderItem: { findMany: jest.Mock };
    returnReceiptItem: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };

  const usersById = new Map<number, ReturnType<typeof userRow>>([
    [1, userRow(1, UserRole.ADMIN)],
    [2, userRow(2, UserRole.STAFF)],
    [3, userRow(3, UserRole.CUSTOMER)],
  ]);

  function signAccessToken(userId: number, role: UserRole): string {
    return jwt.sign(
      {
        sub: String(userId),
        email: `${role.toLowerCase()}@forher.local`,
        role,
        sid: String(userId * 10),
        type: 'access',
      },
      { secret: ACCESS_SECRET, expiresIn: '15m' },
    );
  }

  beforeAll(async () => {
    const environment: Record<string, string> = {
      NODE_ENV: 'test',
      DATABASE_URL: 'mysql://test:test@localhost:3306/forher_test_db',
      JWT_SECRET: 'test-secret-with-at-least-32-characters',
      JWT_ACCESS_SECRET: ACCESS_SECRET,
      JWT_REFRESH_SECRET: REFRESH_SECRET,
    };
    for (const [key, value] of Object.entries(environment)) {
      process.env[key] = value;
    }

    prismaStub = {
      onModuleInit: jest.fn(),
      onModuleDestroy: jest.fn(),
      user: {
        count: jest.fn().mockResolvedValue(2),
        findUnique: jest.fn(({ where }: { where: { id: number } }) =>
          Promise.resolve(usersById.get(where.id) ?? null),
        ),
      },
      authSession: {
        findUnique: jest.fn(({ where }: { where: { id: number } }) =>
          Promise.resolve({
            id: where.id,
            userId: Math.floor(where.id / 10),
            revokedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
          }),
        ),
      },
      order: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      returnReceipt: { findMany: jest.fn().mockResolvedValue([]) },
      paymentReconciliationCase: { count: jest.fn().mockResolvedValue(0) },
      orderItem: { findMany: jest.fn().mockResolvedValue([]) },
      returnReceiptItem: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn((fn: (tx: typeof prismaStub) => unknown) =>
        fn(prismaStub),
      ),
    };

    const { AppModule } = await import('../../../src/app.module');
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prismaStub)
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
    jwt = fixture.get(JwtService);
  });

  beforeEach(() => {
    prismaStub.order.findMany.mockReset().mockResolvedValue([]);
    prismaStub.returnReceipt.findMany.mockReset().mockResolvedValue([]);
    prismaStub.paymentReconciliationCase.count.mockReset().mockResolvedValue(0);
    prismaStub.orderItem.findMany.mockReset().mockResolvedValue([]);
    prismaStub.returnReceiptItem.findMany.mockReset().mockResolvedValue([]);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  describe('Authentication & RBAC (Admin only, Staff & Customer blocked)', () => {
    const endpoints = [
      '/api/v1/admin/reports/activity?from=2026-11-17&to=2026-11-25',
      '/api/v1/admin/reports/summary?from=2026-11-17&to=2026-11-25',
      '/api/v1/admin/reports/revenue-breakdown?from=2026-11-17&to=2026-11-25',
      '/api/v1/admin/reports/top-products?from=2026-11-17&to=2026-11-25',
    ];

    it.each(endpoints)('rejects unauthenticated request to %s with 401', async (url) => {
      const response = await request(app.getHttpServer()).get(url).expect(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it.each(endpoints)('blocks STAFF access to %s with 403', async (url) => {
      const staffToken = signAccessToken(2, UserRole.STAFF);
      const response = await request(app.getHttpServer())
        .get(url)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it.each(endpoints)('blocks CUSTOMER access to %s with 403', async (url) => {
      const customerToken = signAccessToken(3, UserRole.CUSTOMER);
      const response = await request(app.getHttpServer())
        .get(url)
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  it('reports new customers even when no orders were placed', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/reports/activity?from=2026-11-17&to=2026-11-25')
      .set('Authorization', `Bearer ${signAccessToken(1, UserRole.ADMIN)}`)
      .expect(200);
    expect(response.body.data).toEqual({ newCustomers: 2, orders: [] });
  });

  describe('Query Validation', () => {
    it('rejects missing required from/to params with 400 VALIDATION_ERROR', async () => {
      const adminToken = signAccessToken(1, UserRole.ADMIN);
      const response = await request(app.getHttpServer())
        .get('/api/v1/admin/reports/summary')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects non-existent calendar date and ISO datetime strings with 400', async () => {
      const adminToken = signAccessToken(1, UserRole.ADMIN);
      await request(app.getHttpServer())
        .get('/api/v1/admin/reports/summary?from=2026-02-30&to=2026-03-01')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      await request(app.getHttpServer())
        .get(
          '/api/v1/admin/reports/summary?from=2026-11-17T00:00:00Z&to=2026-11-25',
        )
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
    });

    it('rejects from > to and invalid groupBy with 400', async () => {
      const adminToken = signAccessToken(1, UserRole.ADMIN);
      await request(app.getHttpServer())
        .get('/api/v1/admin/reports/revenue-breakdown?from=2026-11-25&to=2026-11-17')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      await request(app.getHttpServer())
        .get(
          '/api/v1/admin/reports/revenue-breakdown?from=2026-11-17&to=2026-11-25&groupBy=WEEK',
        )
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
    });

    it('rejects non-whitelisted groupBy param on top-products with 400', async () => {
      const adminToken = signAccessToken(1, UserRole.ADMIN);
      await request(app.getHttpServer())
        .get(
          '/api/v1/admin/reports/top-products?from=2026-11-17&to=2026-11-25&groupBy=DAY',
        )
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
    });
  });

  describe('Admin Report Responses', () => {
    it('returns ReportSummary envelope with traceId and X-Request-ID', async () => {
      prismaStub.order.findMany.mockResolvedValue([
        {
          id: 1,
          deliveredAt: new Date('2026-11-17T05:00:00.000Z'),
          subtotal: new Prisma.Decimal(1_200_000),
          discountAmount: new Prisma.Decimal(200_000),
          items: [{ quantity: 2 }],
          paymentMethod: PaymentMethod.VNPAY,
          paymentStatus: PaymentStatus.PAID,
          paymentSummary: null,
          syncOutbox: [],
          refundObligations: [],
          payments: [],
        },
      ]);
      prismaStub.returnReceipt.findMany.mockResolvedValue([
        {
          id: 5,
          receivedAt: new Date('2026-11-18T05:00:00.000Z'),
          request: {
            order: {
              paymentMethod: PaymentMethod.VNPAY,
              paymentStatus: PaymentStatus.PAID,
              paymentSummary: null,
              syncOutbox: [],
              refundObligations: [],
              payments: [],
            },
          },
          items: [
            {
              acceptedQuantity: 1,
              netAmountDelta: new Prisma.Decimal(400_000),
            },
          ],
        },
      ]);

      const adminToken = signAccessToken(1, UserRole.ADMIN);
      const response = await request(app.getHttpServer())
        .get('/api/v1/admin/reports/summary?from=2026-11-17&to=2026-11-18')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.headers['x-request-id']).toBeTruthy();
      expect(response.body.traceId).toBeTruthy();
      expect(response.body.data).toMatchObject({
        from: '2026-11-17',
        to: '2026-11-18',
        timezone: 'Asia/Ho_Chi_Minh',
        groupBy: 'DAY',
        deliveredRevenue: 1_000_000,
        returnedRevenue: 400_000,
        netRevenue: 600_000,
        deliveredOrderCount: 1,
        deliveredQuantity: 2,
        returnedQuantity: 1,
        dataStatus: 'CONFIRMED',
      });
    });

    it('keeps a delivered COD order confirmed when paymentStatus is still UNPAID', async () => {
      prismaStub.order.findMany.mockResolvedValue([
        {
          id: 2,
          deliveredAt: new Date('2026-11-17T05:00:00.000Z'),
          subtotal: new Prisma.Decimal(420_000),
          discountAmount: new Prisma.Decimal(0),
          items: [{ quantity: 1 }],
          paymentMethod: PaymentMethod.COD,
          paymentStatus: PaymentStatus.UNPAID,
          paymentSummary: null,
          syncOutbox: [],
          refundObligations: [],
          payments: [],
        },
      ]);

      const adminToken = signAccessToken(1, UserRole.ADMIN);
      const response = await request(app.getHttpServer())
        .get('/api/v1/admin/reports/summary?from=2026-11-17&to=2026-11-17')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.data).toMatchObject({
        deliveredRevenue: 420_000,
        deliveredOrderCount: 1,
        dataStatus: 'CONFIRMED',
      });
    });

    it('returns RevenueBreakdown with zero-filled days', async () => {
      prismaStub.order.findMany.mockResolvedValue([
        {
          id: 1,
          deliveredAt: new Date('2026-11-17T05:00:00.000Z'),
          subtotal: new Prisma.Decimal(800_000),
          discountAmount: new Prisma.Decimal(0),
          items: [{ quantity: 1 }],
          paymentMethod: PaymentMethod.VNPAY,
          paymentStatus: PaymentStatus.PAID,
          paymentSummary: null,
          syncOutbox: [],
          refundObligations: [],
          payments: [],
        },
      ]);

      const adminToken = signAccessToken(1, UserRole.ADMIN);
      const response = await request(app.getHttpServer())
        .get(
          '/api/v1/admin/reports/revenue-breakdown?from=2026-11-17&to=2026-11-18&groupBy=DAY',
        )
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.data).toMatchObject({
        from: '2026-11-17',
        to: '2026-11-18',
        timezone: 'Asia/Ho_Chi_Minh',
        groupBy: 'DAY',
        dataStatus: 'CONFIRMED',
        items: [
          {
            period: '2026-11-17',
            periodStart: '2026-11-17',
            periodEnd: '2026-11-17',
            deliveredOrderCount: 1,
            deliveredRevenue: 800_000,
            returnedRevenue: 0,
            netRevenue: 800_000,
          },
          {
            period: '2026-11-18',
            periodStart: '2026-11-18',
            periodEnd: '2026-11-18',
            deliveredOrderCount: 0,
            deliveredRevenue: 0,
            returnedRevenue: 0,
            netRevenue: 0,
          },
        ],
      });
    });

    it('returns TopProducts ranked by positive netQuantity', async () => {
      prismaStub.orderItem.findMany.mockResolvedValue([
        {
          quantity: 5,
          productName: 'Áo dài Mộc Tâm',
          variant: { productId: 123, product: { name: 'Áo dài Mộc Tâm' } },
        },
        {
          quantity: 3,
          productName: 'Áo kiểu cổ đức',
          variant: { productId: 124, product: { name: 'Áo kiểu cổ đức' } },
        },
      ]);
      prismaStub.returnReceiptItem.findMany.mockResolvedValue([
        {
          acceptedQuantity: 1,
          requestItem: {
            orderItem: {
              productName: 'Áo dài Mộc Tâm',
              variant: { productId: 123, product: { name: 'Áo dài Mộc Tâm' } },
            },
          },
        },
      ]);

      const adminToken = signAccessToken(1, UserRole.ADMIN);
      const response = await request(app.getHttpServer())
        .get('/api/v1/admin/reports/top-products?from=2026-11-17&to=2026-11-25')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.data).toEqual({
        items: [
          {
            rank: 1,
            productId: '123',
            name: 'Áo dài Mộc Tâm',
            deliveredQuantity: 5,
            returnedQuantity: 1,
            netQuantity: 4,
          },
          {
            rank: 2,
            productId: '124',
            name: 'Áo kiểu cổ đức',
            deliveredQuantity: 3,
            returnedQuantity: 0,
            netQuantity: 3,
          },
        ],
      });
    });

    it('exposes all M14 endpoints in the generated Swagger document', () => {
      const document = createSwaggerDocument(app);
      expect(document.paths['/api/v1/admin/reports/summary']?.get).toBeDefined();
      expect(
        document.paths['/api/v1/admin/reports/revenue-breakdown']?.get,
      ).toBeDefined();
      expect(
        document.paths['/api/v1/admin/reports/top-products']?.get,
      ).toBeDefined();
    });
  });
});
