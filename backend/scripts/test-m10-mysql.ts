import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JwtService } from "@nestjs/jwt";
import { ValidationPipe } from "@nestjs/common";
import type { INestApplication } from "@nestjs/common";
import { Prisma, PrismaClient, UserRole } from "@prisma/client";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { validationExceptionFactory } from "../src/common/errors/api-error";
import { PrismaService } from "../src/modules/prisma/prisma.service";

const databaseUrl = process.env.M10_MYSQL_TEST_DATABASE_URL;
const expectedDatabase = process.env.M10_MYSQL_TEST_DATABASE_NAME;
const secret = "m10-mysql-integration-test-secret";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=",
  "base64",
);

interface Account {
  id: number;
  email: string;
  role: UserRole;
  token: string;
}

function assertTestDatabaseConfiguration(): string {
  assert.ok(
    databaseUrl,
    "M10_MYSQL_TEST_DATABASE_URL must point to a dedicated MySQL test database.",
  );
  assert.ok(
    expectedDatabase,
    "M10_MYSQL_TEST_DATABASE_NAME must explicitly name the test database.",
  );
  const parsed = new URL(databaseUrl);
  const urlDatabase = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));
  assert.equal(
    urlDatabase,
    expectedDatabase,
    "The database URL path must match M10_MYSQL_TEST_DATABASE_NAME.",
  );
  assert.match(
    expectedDatabase,
    /(^|[_-])test($|[_-])/i,
    "The configured database name must clearly identify a test database.",
  );
  return databaseUrl;
}

async function assertConnectedDatabase(url: string): Promise<void> {
  const probe = new PrismaClient({ datasources: { db: { url } } });
  try {
    const rows = await probe.$queryRaw<Array<{ databaseName: string }>>`
      SELECT DATABASE() AS databaseName
    `;
    assert.equal(rows[0]?.databaseName, expectedDatabase);
    console.info(`Verified MySQL test database: ${rows[0].databaseName}`);
  } finally {
    await probe.$disconnect();
  }
}

async function main(): Promise<void> {
  const url = assertTestDatabaseConfiguration();
  process.env.DATABASE_URL = url;
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = secret;
  process.env.JWT_ACCESS_SECRET = secret;
  process.env.API_PREFIX = "api/v1";
  process.env.REVIEW_MEDIA_ORIGIN = "http://localhost:3000";
  process.env.KIOT_ENABLED = "false";

  await assertConnectedDatabase(url);

  const nonce = randomUUID().replaceAll("-", "").slice(0, 10);
  const uploadDir = await mkdtemp(join(tmpdir(), "m10-mysql-"));
  process.env.UPLOAD_DEST = uploadDir;

  let app: INestApplication<App> | undefined;
  let prisma: PrismaService | undefined;
  let fixture:
    | {
        userIds: number[];
        customerId: number;
        customerEmail: string;
        orderId: number;
        orderItemIds: number[];
        categoryId: number;
        colorGroupId: number;
        colorId: number;
        sizeCode: string;
        productId: number;
        variantId: number;
        idempotencyKeys: string[];
      }
    | undefined;

  try {
    const { AppModule } = await import("../src/app.module");
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const runningApp = moduleRef.createNestApplication();
    app = runningApp;
    runningApp.setGlobalPrefix("api/v1");
    runningApp.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: validationExceptionFactory,
      }),
    );
    await runningApp.init();
    const connectedPrisma = runningApp.get(PrismaService);
    prisma = connectedPrisma;

    fixture = await createFixtures(connectedPrisma, nonce);
    const accounts = await createAccounts(
      connectedPrisma,
      nonce,
      {
        id: fixture.customerId,
        email: fixture.customerEmail,
      },
      fixture.userIds,
    );
    fixture.userIds = [...new Set(fixture.userIds)];

    await runJourney(runningApp, connectedPrisma, fixture, accounts);
  } finally {
    if (prisma && fixture) await cleanupFixtures(prisma, fixture);
    await app?.close();
    await rm(uploadDir, { recursive: true, force: true });
  }
}

async function createFixtures(prisma: PrismaService, nonce: string) {
  const category = await prisma.category.create({
    data: {
      name: `M10 test category ${nonce}`,
      slug: `m10-test-${nonce}`,
    },
    select: { id: true },
  });
  const colorGroup = await prisma.colorGroup.create({
    data: { name: `M10 ${nonce}` },
    select: { id: true },
  });
  const color = await prisma.color.create({
    data: {
      groupId: colorGroup.id,
      name: `M10 ${nonce}`,
      skuSuffix: `C${nonce.slice(0, 8)}`,
    },
    select: { id: true },
  });
  const sizeCode = `M${nonce.slice(0, 8)}`;
  await prisma.size.create({
    data: {
      code: sizeCode,
      name: `M10 ${nonce}`,
      skuSuffix: `Z${nonce.slice(0, 8)}`,
    },
  });
  const product = await prisma.product.create({
    data: {
      categoryId: category.id,
      name: `M10 test product ${nonce}`,
      slug: `m10-product-${nonce}`,
      baseCode: `M10${nonce}`,
      price: new Prisma.Decimal(10000),
      status: "ACTIVE",
    },
    select: { id: true },
  });
  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      colorId: color.id,
      sizeCode,
      sku: `M10-${nonce}`,
    },
    select: { id: true },
  });
  const customer = await prisma.user.create({
    data: {
      email: `m10-${nonce}@example.test`,
      fullName: `M10 customer ${nonce}`,
      role: UserRole.CUSTOMER,
      emailVerifiedAt: new Date(),
    },
    select: { id: true },
  });
  const order = await prisma.order.create({
    data: {
      code: `M10${nonce}`,
      userId: customer.id,
      status: "DELIVERED",
      paymentMethod: "COD",
      subtotal: new Prisma.Decimal(30000),
      total: new Prisma.Decimal(30000),
      shipName: `M10 customer ${nonce}`,
      shipPhone: "0900000000",
      shipEmail: `m10-${nonce}@example.test`,
      shipAddress: "M10 integration test address",
      shipProvince: "Test province",
    },
    select: { id: true },
  });
  const orderItems = await Promise.all(
    [1, 2].map((index) =>
      prisma.orderItem.create({
        data: {
          orderId: order.id,
          variantId: variant.id,
          productName: `M10 test product ${nonce}`,
          sku: `M10-${nonce}-${index}`,
          colorName: `M10 ${nonce}`,
          sizeCode,
          unitPrice: new Prisma.Decimal(10000),
          quantity: 1,
          lineTotal: new Prisma.Decimal(10000),
          netAmount: new Prisma.Decimal(10000),
        },
        select: { id: true },
      }),
    ),
  );

  return {
    userIds: [customer.id],
    customerId: customer.id,
    customerEmail: `m10-${nonce}@example.test`,
    orderId: order.id,
    orderItemIds: orderItems.map(({ id }) => id),
    categoryId: category.id,
    colorGroupId: colorGroup.id,
    colorId: color.id,
    sizeCode,
    productId: product.id,
    variantId: variant.id,
    idempotencyKeys: [
      `m10-submit-${nonce}`,
      `m10-submit-race-a-${nonce}`,
      `m10-submit-race-b-${nonce}`,
      `m10-moderate-approve-${nonce}`,
      `m10-moderate-hide-${nonce}`,
      `m10-admin-race-approve-${nonce}`,
      `m10-admin-race-hide-${nonce}`,
    ],
  };
}

async function createAccounts(
  prisma: PrismaService,
  nonce: string,
  customer: { id: number; email: string },
  trackedUserIds: number[],
): Promise<Account[]> {
  const jwt = new JwtService();
  const roleAccounts = await Promise.all(
    [UserRole.STAFF, UserRole.ADMIN].map(async (role) => {
    const email = `m10-${role.toLowerCase()}-${nonce}@example.test`;
    const user = await prisma.user.create({
      data: {
        email,
        fullName: `M10 ${role} ${nonce}`,
        role,
        emailVerifiedAt: new Date(),
      },
      select: { id: true },
    });
    const session = await prisma.authSession.create({
      data: {
        userId: user.id,
        refreshTokenHash: randomBytes(64).toString("hex"),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
      select: { id: true },
    });
    return {
      id: user.id,
      email,
      role,
      token: jwt.sign(
        {
          sub: String(user.id),
          sid: String(session.id),
          type: "access",
          role,
          email,
        },
        { secret, expiresIn: "15m" },
      ),
    };
    }),
  );
  trackedUserIds.push(...roleAccounts.map(({ id }) => id));
  const accounts: Account[] = [...roleAccounts];
  const session = await prisma.authSession.create({
    data: {
      userId: customer.id,
      refreshTokenHash: randomBytes(64).toString("hex"),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
    select: { id: true },
  });
  accounts.push({
    id: customer.id,
    email: customer.email,
    role: UserRole.CUSTOMER,
    token: jwt.sign(
      {
        sub: String(customer.id),
        sid: String(session.id),
        type: "access",
        role: UserRole.CUSTOMER,
        email: customer.email,
      },
      { secret, expiresIn: "15m" },
    ),
  });
  return accounts;
}

function api(
  app: INestApplication<App>,
  method: "get" | "post" | "delete",
  path: string,
  account?: Account,
  body?: Record<string, unknown>,
  idempotencyKey?: string,
) {
  let call = request(app.getHttpServer())
    [method](path)
    .set("X-Request-ID", `m10-${randomUUID()}`);
  if (account) call = call.set("Authorization", `Bearer ${account.token}`);
  if (idempotencyKey) call = call.set("Idempotency-Key", idempotencyKey);
  if (body) call = call.send(body);
  return call;
}

async function expectStatus(
  call: request.Test,
  expected: number,
  label: string,
) {
  const response = await call;
  assert.ok(
    response.status < 500,
    `${label} returned unexpected server error ${response.status}: ${JSON.stringify(response.body)}`,
  );
  assert.equal(
    response.status,
    expected,
    `${label} returned ${response.status}: ${JSON.stringify(response.body)}`,
  );
  const traceId = response.headers["x-request-id"];
  if (expected !== 204 && !Buffer.isBuffer(response.body)) {
    assert.equal(response.body?.traceId, traceId);
  }
  console.info(`[PASS] ${label}: ${response.status} traceId=${traceId}`);
  return response;
}

async function runJourney(
  app: INestApplication<App>,
  prisma: PrismaService,
  fixture: Awaited<ReturnType<typeof createFixtures>>,
  accounts: Account[],
): Promise<void> {
  const customer = accounts.find(({ role }) => role === UserRole.CUSTOMER)!;
  const staff = accounts.find(({ role }) => role === UserRole.STAFF)!;
  const admin = accounts.find(({ role }) => role === UserRole.ADMIN)!;
  const firstItemId = fixture.orderItemIds[0];
  const secondItemId = fixture.orderItemIds[1];
  const [submitKey, raceKeyA, raceKeyB, approveKey, hideKey] =
    fixture.idempotencyKeys;

  const uploaded = await expectStatus(
    request(app.getHttpServer())
      .post("/api/v1/uploads")
      .set("Authorization", `Bearer ${customer.token}`)
      .set("X-Request-ID", `m10-${randomUUID()}`)
      .field("purpose", "REVIEW")
      .attach("file", png, {
        filename: "m10-review.png",
        contentType: "image/png",
      }),
    201,
    "POST /api/v1/uploads (REVIEW)",
  );
  const fileId = String(uploaded.body.data.id);
  assert.equal(uploaded.body.data.purpose, "REVIEW");

  const submission = {
    orderItemId: String(firstItemId),
    rating: 5,
    comment: "M10 MySQL integration review.",
    imageFileIds: [fileId],
  };
  const created = await expectStatus(
    api(app, "post", "/api/v1/me/reviews", customer, submission, submitKey),
    201,
    "POST /api/v1/me/reviews",
  );
  const reviewId = String(created.body.data.id);
  assert.equal(created.body.data.status, "PENDING");
  const replay = await expectStatus(
    api(app, "post", "/api/v1/me/reviews", customer, submission, submitKey),
    201,
    "POST /api/v1/me/reviews (idempotent replay)",
  );
  assert.equal(replay.body.data.id, reviewId);

  const adminList = await expectStatus(
    api(app, "get", "/api/v1/admin/reviews", staff),
    200,
    "GET /api/v1/admin/reviews (STAFF)",
  );
  assert.ok(
    adminList.body.data.items.some(
      (item: { id: string }) => item.id === reviewId,
    ),
  );
  const adminDetail = await expectStatus(
    api(app, "get", `/api/v1/admin/reviews/${reviewId}`, staff),
    200,
    "GET /api/v1/admin/reviews/:reviewId (STAFF)",
  );
  assert.equal(adminDetail.body.data.status, "PENDING");
  const signedAdminImageUrl = new URL(adminDetail.body.data.images[0].url);
  await expectStatus(
    request(app.getHttpServer()).get(signedAdminImageUrl.pathname),
    404,
    "GET unsigned review image while PENDING",
  );
  const adminImage = await expectStatus(
    request(app.getHttpServer()).get(
      signedAdminImageUrl.pathname + signedAdminImageUrl.search,
    ),
    200,
    "GET signed review image while PENDING (STAFF)",
  );
  assert.deepEqual(adminImage.body, png);

  const moderationPath = `/api/v1/admin/reviews/${reviewId}/moderation`;
  const approvalBody = {
    version: 1,
    action: "APPROVE",
    reason: "Đã xác minh đơn hàng và nội dung.",
  };
  const approved = await expectStatus(
    api(app, "post", moderationPath, admin, approvalBody, approveKey),
    200,
    "POST /api/v1/admin/reviews/:reviewId/moderation (APPROVE)",
  );
  assert.equal(approved.body.data.version, 2);
  const auditCount = await prisma.auditLog.count({
    where: { entityType: "Review", entityId: reviewId },
  });
  const approvalReplay = await expectStatus(
    api(app, "post", moderationPath, admin, approvalBody, approveKey),
    200,
    "POST moderation (idempotent replay)",
  );
  assert.equal(approvalReplay.body.data.version, 2);
  assert.equal(
    await prisma.auditLog.count({
      where: { entityType: "Review", entityId: reviewId },
    }),
    auditCount,
  );

  const publicList = await expectStatus(
    api(app, "get", `/api/v1/products/${fixture.productId}/reviews`),
    200,
    "GET /api/v1/products/:productId/reviews",
  );
  assert.equal(publicList.body.data.pagination.total, 1);
  assert.equal(publicList.body.data.items[0].id, reviewId);
  const imageUrl = new URL(publicList.body.data.items[0].images[0].url);
  const image = await expectStatus(
    request(app.getHttpServer()).get(imageUrl.pathname),
    200,
    "GET /api/v1/review-media/:reviewId/:fileId (public)",
  );
  assert.deepEqual(image.body, png);
  const statistics = await expectStatus(
    api(app, "get", `/api/v1/products/${fixture.productId}/review-statistics`),
    200,
    "GET /api/v1/products/:productId/review-statistics",
  );
  assert.deepEqual(statistics.body.data, {
    averageRating: 5,
    total: 1,
    byRating: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 1 },
  });

  const hidden = await expectStatus(
    api(
      app,
      "post",
      moderationPath,
      admin,
      { version: 2, action: "HIDE", reason: "Ẩn để kiểm tra vòng đời." },
      hideKey,
    ),
    200,
    "POST /api/v1/admin/reviews/:reviewId/moderation (HIDE)",
  );
  assert.equal(hidden.body.data.version, 3);
  await expectStatus(
    request(app.getHttpServer()).get(imageUrl.pathname),
    404,
    "GET old public review image after HIDE",
  );
  const hiddenList = await expectStatus(
    api(app, "get", `/api/v1/products/${fixture.productId}/reviews`),
    200,
    "GET public reviews after HIDE",
  );
  assert.equal(hiddenList.body.data.pagination.total, 0);
  assert.deepEqual(hiddenList.body.data.items, []);
  const hiddenStatistics = await expectStatus(
    api(app, "get", `/api/v1/products/${fixture.productId}/review-statistics`),
    200,
    "GET review statistics after HIDE",
  );
  assert.equal(hiddenStatistics.body.data.total, 0);

  const deleted = await expectStatus(
    api(app, "delete", `/api/v1/admin/reviews/${reviewId}`, admin, {
      version: 3,
      reason: "Đã hoàn tất kiểm tra xóa.",
    }),
    204,
    "DELETE /api/v1/admin/reviews/:reviewId",
  );
  assert.equal(deleted.text, "");
  assert.equal(
    await prisma.auditLog.count({
      where: { entityType: "Review", entityId: reviewId },
    }),
    3,
  );
  await expectStatus(
    request(app.getHttpServer()).get(
      signedAdminImageUrl.pathname + signedAdminImageUrl.search,
    ),
    404,
    "GET signed review image after DELETE",
  );
  const deletedDetail = await expectStatus(
    api(app, "get", `/api/v1/admin/reviews/${reviewId}`, admin),
    404,
    "GET deleted review detail",
  );
  assert.equal(deletedDetail.body.error.code, "NOT_FOUND");
  const afterDelete = await expectStatus(
    api(
      app,
      "post",
      "/api/v1/me/reviews",
      customer,
      { ...submission, imageFileIds: [] },
      `m10-resubmit-${randomUUID()}`,
    ),
    409,
    "POST review again after soft delete",
  );
  assert.equal(afterDelete.body.error.code, "CONFLICT");

  const submitRaceCases: Array<{
    payload: Record<string, unknown>;
    key: string;
    label: string;
  }> = [
    {
      payload: {
        orderItemId: String(secondItemId),
        rating: 4,
        comment: "Concurrent create A.",
      },
      key: raceKeyA,
      label: "Concurrent customer review create A",
    },
    {
      payload: {
        orderItemId: String(secondItemId),
        rating: 4,
        comment: "Concurrent create B.",
      },
      key: raceKeyB,
      label: "Concurrent customer review create B",
    },
  ];
  const submitRace = await Promise.all(
    submitRaceCases.map(async ({ payload, key, label }) => {
      const response = await api(
        app,
        "post",
        "/api/v1/me/reviews",
        customer,
        payload,
        key,
      );
      assert.ok(response.status < 500, `${label} returned ${response.status}`);
      assert.ok(
        [201, 409].includes(response.status),
        `${label}: ${response.status}`,
      );
      console.info(
        `[PASS] ${label}: ${response.status} traceId=${response.headers["x-request-id"]}`,
      );
      return response;
    }),
  );
  const submitStatuses = submitRace.map(({ status }) => status);
  assert.deepEqual(
    [...submitStatuses].sort((a, b) => a - b),
    [201, 409],
    `Concurrent submission statuses were ${submitStatuses.join(", ")}`,
  );
  const racedReview = await prisma.review.findUniqueOrThrow({
    where: { orderItemId: secondItemId },
    select: { id: true, version: true },
  });
  assert.equal(racedReview.version, 1);

  const adminRacePath = `/api/v1/admin/reviews/${racedReview.id}/moderation`;
  const adminRace = await Promise.all(
    [
      api(
        app,
        "post",
        adminRacePath,
        admin,
        { version: 1, action: "APPROVE", reason: "Concurrent approve." },
        fixture.idempotencyKeys[5],
      ),
      api(
        app,
        "post",
        adminRacePath,
        staff,
        { version: 1, action: "HIDE", reason: "Concurrent hide." },
        fixture.idempotencyKeys[6],
      ),
    ].map(async (call, index) => {
      const label =
        index === 0 ? "Concurrent admin APPROVE" : "Concurrent STAFF HIDE";
      const response = await call;
      assert.ok(response.status < 500, `${label} returned ${response.status}`);
      assert.ok(
        [200, 409].includes(response.status),
        `${label}: ${response.status}`,
      );
      console.info(
        `[PASS] ${label}: ${response.status} traceId=${response.headers["x-request-id"]}`,
      );
      return response;
    }),
  );
  assert.deepEqual(
    adminRace.map(({ status }) => status).sort((a, b) => a - b),
    [200, 409],
  );
  const winner = adminRace.find(({ status }) => status === 200)!;
  const finalConcurrentReview = await prisma.review.findUniqueOrThrow({
    where: { id: racedReview.id },
    select: { version: true, status: true },
  });
  assert.equal(finalConcurrentReview.version, 2);
  assert.equal(finalConcurrentReview.status, winner.body.data.status);
  assert.equal(
    await prisma.auditLog.count({
      where: {
        entityType: "Review",
        entityId: String(racedReview.id),
      },
    }),
    1,
  );
}

async function cleanupFixtures(
  prisma: PrismaService,
  fixture: Awaited<ReturnType<typeof createFixtures>>,
): Promise<void> {
  const reviews = await prisma.review.findMany({
    where: { orderItemId: { in: fixture.orderItemIds } },
    select: { id: true },
  });
  const reviewIds = reviews.map(({ id }) => String(id));
  if (reviewIds.length) {
    await prisma.auditLog.deleteMany({
      where: { entityType: "Review", entityId: { in: reviewIds } },
    });
  }
  await prisma.review.deleteMany({
    where: { orderItemId: { in: fixture.orderItemIds } },
  });
  await prisma.idempotencyKey.deleteMany({
    where: {
      subjectKey: { in: fixture.userIds.map(String) },
      scope: { in: ["reviews.create", "admin.reviews.moderate"] },
    },
  });
  await prisma.file.deleteMany({
    where: { uploadedBy: { in: fixture.userIds }, purpose: "REVIEW" },
  });
  await prisma.orderItem.deleteMany({
    where: { id: { in: fixture.orderItemIds } },
  });
  await prisma.order.deleteMany({ where: { id: fixture.orderId } });
  await prisma.productVariant.deleteMany({
    where: { id: fixture.variantId },
  });
  await prisma.product.deleteMany({ where: { id: fixture.productId } });
  await prisma.category.deleteMany({ where: { id: fixture.categoryId } });
  await prisma.color.deleteMany({ where: { id: fixture.colorId } });
  await prisma.colorGroup.deleteMany({
    where: { id: fixture.colorGroupId },
  });
  await prisma.size.deleteMany({ where: { code: fixture.sizeCode } });
  await prisma.authSession.deleteMany({
    where: { userId: { in: fixture.userIds } },
  });
  await prisma.user.deleteMany({ where: { id: { in: fixture.userIds } } });
}

main().catch((error: unknown) => {
  console.error("M10 MySQL integration failed:", error);
  process.exitCode = 1;
});
