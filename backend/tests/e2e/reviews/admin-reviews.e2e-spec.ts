import { INestApplication, ValidationPipe } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import {
  Prisma,
  ProductStatus,
  ReviewStatus,
  UserRole,
  UserStatus,
} from "@prisma/client";
import { mkdtemp, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import type { App } from "supertest/types";
import { validationExceptionFactory } from "../../../src/common/errors/api-error";
import { createSwaggerDocument } from "../../../src/common/swagger/swagger.setup";
import { PrismaService } from "../../../src/modules/prisma/prisma.service";

const endpoint = "/api/v1/admin/reviews";
const origin = "https://media.example.test";
const secret = "m10-admin-reviews-test-secret";
const pngKey = "d4a06aba-e5c8-4268-a33f-117622da647c.png";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=",
  "base64",
);
const users: Record<number, UserRole> = {
  1: UserRole.ADMIN,
  2: UserRole.STAFF,
  3: UserRole.CUSTOMER,
};

function review(
  id: number,
  status: ReviewStatus,
  deletedAt: Date | null = null,
) {
  return {
    id,
    productId: 21,
    userId: 3,
    orderItemId: 41 + id,
    rating: 4,
    content: "Sản phẩm đẹp.",
    status,
    deletedAt,
    moderationReason: status === ReviewStatus.PENDING ? null : "Đã kiểm duyệt.",
    version: status === ReviewStatus.PENDING ? 1 : 2,
    createdAt: new Date("2026-12-11T01:00:00Z"),
    user: { fullName: "Khách thử nghiệm", email: "customer@example.test" },
    orderItem: {
      variantId: 31,
      productName: "Áo dài lúc đặt",
      sku: "AD-DO-M",
      colorName: "Đỏ",
      sizeCode: "M",
      order: {
        id: 51, code: "FH-51", status: "DELIVERED",
        kiotvietLink: { kiotvietCode: "DH099492" },
      },
    },
    images: id === 13 ? [{ fileId: 61, file: { mimeType: "image/png" } }] : [],
  };
}

type ReviewFixtures = ReturnType<typeof review>[];

describe("M10 admin reviews (HTTP)", () => {
  let app: INestApplication<App>;
  let uploadDir: string;
  let rows: ReviewFixtures;
  const originalEnv = process.env;
  const jwt = new JwtService();
  const tx = {
    review: {
      count: jest.fn(
        ({ where }: { where: { deletedAt: Date | null } }) =>
          rows.filter((row) => row.deletedAt === where.deletedAt).length,
      ),
      findMany: jest.fn(
        ({
          where,
          skip,
          take,
        }: {
          where: { deletedAt: Date | null };
          skip: number;
          take: number;
        }) =>
          rows
            .filter((row) => row.deletedAt === where.deletedAt)
            .sort(
              (a, b) =>
                b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
            )
            .slice(skip, skip + take),
      ),
      findFirst: jest.fn(
        ({ where }: { where: { id: number; deletedAt: Date | null } }) => {
          const row = rows.find(
            (candidate) =>
              candidate.id === where.id &&
              candidate.deletedAt === where.deletedAt,
          );
          return row ? { ...row } : null;
        },
      ),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: {
            id: number;
            deletedAt: Date | null;
            version: number;
            status?: ReviewStatus;
          };
          data: {
            status?: ReviewStatus;
            moderationReason?: string;
            deletedAt?: Date;
            version: { increment: number };
          };
        }) => {
          const current = rows.find(
            (row) =>
              row.id === where.id &&
              row.deletedAt === where.deletedAt &&
              row.version === where.version &&
              (where.status === undefined || row.status === where.status),
          );
          if (!current) return { count: 0 };
          if (data.status !== undefined) current.status = data.status;
          if (data.moderationReason !== undefined)
            current.moderationReason = data.moderationReason;
          if (data.deletedAt !== undefined) current.deletedAt = data.deletedAt;
          current.version += data.version.increment;
          return { count: 1 };
        },
      ),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 1n }) },
    idempotencyKey: {
      deleteMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const idempotencyRows = new Map<string, Record<string, unknown>>();
  const transaction = jest.fn((run: (client: typeof tx) => unknown) => run(tx));

  function getAs(url: string, id: number) {
    const token = jwt.sign(
      {
        sub: String(id),
        sid: String(id),
        type: "access",
        role: users[id],
        email: "review@example.test",
      },
      { secret, expiresIn: "15m" },
    );
    return request(app.getHttpServer())
      .get(url)
      .set("Authorization", "Bearer " + token);
  }

  function writeAs(
    method: "post" | "delete",
    url: string,
    id: number,
    payload: Record<string, unknown>,
    key?: string,
  ) {
    const token = jwt.sign(
      {
        sub: String(id),
        sid: String(id),
        type: "access",
        role: users[id],
        email: "review@example.test",
      },
      { secret, expiresIn: "15m" },
    );
    const call = request(app.getHttpServer())
      [method](url)
      .set("Authorization", "Bearer " + token)
      .send(payload);
    if (key) call.set("Idempotency-Key", key);
    return call;
  }

  beforeAll(async () => {
    uploadDir = await mkdtemp(join(tmpdir(), "m10-admin-reviews-"));
    await writeFile(join(uploadDir, pngKey), png);
    process.env = {
      ...originalEnv,
      NODE_ENV: "test",
      DATABASE_URL: "mysql://test:test@localhost:3306/forher_test_db",
      JWT_SECRET: secret,
      JWT_ACCESS_SECRET: secret,
      API_PREFIX: "api/v1",
      UPLOAD_DEST: uploadDir,
      REVIEW_MEDIA_ORIGIN: origin,
      KIOT_ENABLED: "false",
    };
    const { AppModule } = await import("../../../src/app.module");
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({
        ...tx,
        $transaction: transaction,
        idempotencyKey: tx.idempotencyKey,
        reviewImage: {
          findFirst: jest.fn().mockResolvedValue({
            file: { mimeType: "image/png", storageKey: pngKey },
            review: {
              status: ReviewStatus.REJECTED,
              product: { status: ProductStatus.DRAFT },
            },
          }),
        },
        user: {
          findUnique: jest.fn(
            ({ where: { id } }: { where: { id: number } }) => ({
              id,
              status: UserStatus.ACTIVE,
              emailVerifiedAt: new Date(),
              email: "review@example.test",
              role: users[id],
            }),
          ),
        },
        authSession: {
          findUnique: jest.fn(
            ({ where: { id } }: { where: { id: number } }) => ({
              userId: id,
              revokedAt: null,
              expiresAt: new Date(Date.now() + 900_000),
            }),
          ),
        },
      })
      .compile();
    app = fixture.createNestApplication();
    app.setGlobalPrefix("api/v1");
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

  beforeEach(() => {
    jest.clearAllMocks();
    idempotencyRows.clear();
    rows = [
      review(11, ReviewStatus.PENDING),
      review(12, ReviewStatus.APPROVED),
      review(13, ReviewStatus.REJECTED),
      review(14, ReviewStatus.APPROVED, new Date("2026-12-11T01:30:00Z")),
      review(15, ReviewStatus.HIDDEN),
    ];
    tx.idempotencyKey.findUnique.mockImplementation(
      ({
        where,
      }: {
        where: {
          subjectKey_scope_key: {
            subjectKey: string;
            scope: string;
            key: string;
          };
        };
      }) =>
        idempotencyRows.get(
          [
            where.subjectKey_scope_key.subjectKey,
            where.subjectKey_scope_key.scope,
            where.subjectKey_scope_key.key,
          ].join(":"),
        ) ?? null,
    );
    tx.idempotencyKey.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => {
        const row = { ...data, id: 1n };
        idempotencyRows.set(
          [data.subjectKey, data.scope, data.key].join(":"),
          row,
        );
        return Promise.resolve(row);
      },
    );
    tx.idempotencyKey.update.mockImplementation(
      ({
        where,
        data,
      }: {
        where: { id: bigint };
        data: Record<string, unknown>;
      }) => {
        const row = [...idempotencyRows.values()].find(
          (entry) => entry.id === where.id,
        );
        if (row) Object.assign(row, data);
        return row;
      },
    );
  });

  it("registers admin review reads and moderation on the live Nest application", () => {
    const { paths } = createSwaggerDocument(app);
    expect(paths[endpoint]?.get).toMatchObject({
      operationId: "m10_get_admin_reviews",
      responses: { 200: expect.any(Object) },
      security: [{ BearerAuth: [] }],
    });
    expect(paths[endpoint + "/{reviewId}"]?.get).toMatchObject({
      operationId: "m10_get_admin_reviews_reviewId",
      responses: { 200: expect.any(Object) },
      security: [{ BearerAuth: [] }],
    });
    expect(paths[endpoint + "/{reviewId}"]?.delete).toMatchObject({
      operationId: "m10_delete_admin_reviews_reviewId",
      responses: { 204: expect.any(Object) },
      security: [{ BearerAuth: [] }],
    });
    expect(paths[endpoint + "/{reviewId}/moderation"]?.post).toMatchObject({
      operationId: "m10_post_admin_reviews_reviewId_moderation",
      responses: { 200: expect.any(Object) },
      security: [{ BearerAuth: [] }],
    });
  });

  it.each([1, 2])(
    "allows role account %i to list and read reviews",
    async (id) => {
      const list = await getAs(endpoint, id)
        .set("X-Request-ID", "sprint4-queue")
        .expect(200);
      expect(list.headers["x-request-id"]).toBe("sprint4-queue");
      expect(list.body.traceId).toBe("sprint4-queue");
      expect(list.body.data.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 4,
      });
      expect(
        list.body.data.items.map(
          ({ id, status }: { id: string; status: string }) => [id, status],
        ),
      ).toEqual([
        ["15", "HIDDEN"],
        ["13", "HIDDEN"],
        ["12", "APPROVED"],
        ["11", "PENDING"],
      ]);

      const detail = await getAs(endpoint + "/11", id).expect(200);
      expect(detail.body.data).toEqual({
        id: "11",
        productId: "21",
        customerId: "3",
        customerName: "Khách thử nghiệm",
        orderId: "51",
        orderCode: "DH099492",
        orderStatus: "DELIVERED",
        orderItemId: "52",
        variantId: "31",
        productName: "Áo dài lúc đặt",
        sku: "AD-DO-M",
        colorName: "Đỏ",
        sizeCode: "M",
        rating: 4,
        comment: "Sản phẩm đẹp.",
        imageFileIds: [],
        images: [],
        status: "PENDING",
        moderationReason: null,
        version: 1,
        createdAt: "2026-12-11T01:00:00.000Z",
      });
    },
  );

  it("accepts admin search, status and rating filters before pagination", async () => {
    await getAs(endpoint + "?q=AD&status=HIDDEN&rating=4", 1).expect(200);
    expect(tx.review.count).toHaveBeenCalledWith({ where: expect.objectContaining({
      deletedAt: null, status: { in: [ReviewStatus.HIDDEN, ReviewStatus.REJECTED] }, rating: 4,
      OR: expect.arrayContaining([{ orderItem: { sku: { contains: "AD" } } }]),
    }) });
  });

  it("returns a stable page with matching total and excludes deleted rows", async () => {
    const response = await getAs(endpoint, 1)
      .query({ page: 2, limit: 2 })
      .expect(200);
    expect(response.body.data.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 4,
    });
    expect(
      response.body.data.items.map(({ id }: { id: string }) => id),
    ).toEqual(["12", "11"]);
    expect(tx.review.count).toHaveBeenCalledWith({
      where: { deletedAt: null },
    });
    expect(tx.review.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { deletedAt: null },
        skip: 2,
        take: 2,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
    );
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    });
  });

  it("returns an empty list or out-of-range page without an oversized query", async () => {
    const outOfRange = await getAs(endpoint, 1)
      .query({ page: 2147483647, limit: 100 })
      .expect(200);
    expect(outOfRange.body.data).toEqual({
      items: [],
      pagination: { page: 2147483647, limit: 100, total: 4 },
    });
    rows = [];
    const empty = await getAs(endpoint, 1).expect(200);
    expect(empty.body.data).toEqual({
      items: [],
      pagination: { page: 1, limit: 20, total: 0 },
    });
    expect(tx.review.findMany).not.toHaveBeenCalled();
  });

  it("lets staff open the signed image of an unpublished review", async () => {
    const response = await getAs(endpoint + "/13", 2).expect(200);
    expect(response.body.data).toMatchObject({
      status: "HIDDEN",
      version: 2,
      moderationReason: "Đã kiểm duyệt.",
      imageFileIds: ["61"],
    });
    const image = response.body.data.images[0];
    const signed = new URL(image.url);
    expect(image).toMatchObject({ fileId: "61", mimeType: "image/png" });
    expect(signed.origin).toBe(origin);
    expect(signed.pathname).toBe("/api/v1/review-media/13/61");
    expect(signed.searchParams.has("token")).toBe(true);
    await request(app.getHttpServer()).get(signed.pathname).expect(404);
    const media = await request(app.getHttpServer())
      .get(signed.pathname + signed.search)
      .expect(200);
    expect(media.body).toEqual(png);
  });

  it.each([endpoint, endpoint + "/11"])(
    "denies guests and customers before querying the review (%s)",
    async (url) => {
      await request(app.getHttpServer()).get(url).expect(401);
      await getAs(url, 3).expect(403);
      expect(tx.review.count).not.toHaveBeenCalled();
      expect(tx.review.findFirst).not.toHaveBeenCalled();
    },
  );

  it("moderates with an optimistic version and replays the same operation once", async () => {
    const payload = {
      version: 1,
      action: "APPROVE",
      reason: "Đã xác minh đánh giá từ đơn hàng.",
    };
    const url = endpoint + "/11/moderation";
    const response = await writeAs(
      "post",
      url,
      1,
      payload,
      "m10-moderation-approve-001",
    )
      .set("X-Request-ID", "sprint5-moderate")
      .expect(200);
    expect(response.headers["x-request-id"]).toBe("sprint5-moderate");
    expect(response.body.traceId).toBe("sprint5-moderate");
    expect(response.body.data).toMatchObject({
      id: "11",
      status: "APPROVED",
      moderationReason: payload.reason,
      version: 2,
    });
    expect(tx.review.updateMany).toHaveBeenCalledWith({
      where: {
        id: 11,
        deletedAt: null,
        version: 1,
        status: ReviewStatus.PENDING,
      },
      data: {
        status: ReviewStatus.APPROVED,
        moderationReason: payload.reason,
        version: { increment: 1 },
      },
    });
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);

    await writeAs("post", url, 1, payload, "m10-moderation-approve-001")
      .expect(200)
      .then(({ body }) =>
        expect(body.data).toMatchObject({ status: "APPROVED", version: 2 }),
      );
    expect(tx.review.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);

    const reused = await writeAs(
      "post",
      url,
      1,
      { ...payload, reason: "Lý do khác." },
      "m10-moderation-approve-001",
    ).expect(409);
    expect(reused.body.error.code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect(tx.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it("allows hiding and restoring a review while rejecting same-state and stale writes", async () => {
    const url = endpoint + "/12/moderation";
    const hidden = await writeAs(
      "post",
      url,
      2,
      { version: 2, action: "HIDE", reason: "Nội dung cần ẩn." },
      "m10-moderation-hide-001",
    ).expect(200);
    expect(hidden.body.data).toMatchObject({ status: "HIDDEN", version: 3 });

    const sameState = await writeAs(
      "post",
      url,
      1,
      { version: 3, action: "HIDE", reason: "Ẩn lần nữa." },
      "m10-moderation-hide-002",
    ).expect(409);
    expect(sameState.body.error.code).toBe("CONFLICT");

    const restored = await writeAs(
      "post",
      url,
      1,
      { version: 3, action: "APPROVE", reason: "Đã xử lý xong." },
      "m10-moderation-restore-001",
    ).expect(200);
    expect(restored.body.data).toMatchObject({
      status: "APPROVED",
      version: 4,
    });

    const stale = await writeAs(
      "post",
      url,
      1,
      { version: 3, action: "HIDE", reason: "Phiên bản cũ." },
      "m10-moderation-stale-001",
    ).expect(409);
    expect(stale.body.error.code).toBe("VERSION_CONFLICT");
  });

  it("requires an idempotency key and rejects invalid moderation input", async () => {
    await writeAs("post", endpoint + "/11/moderation", 1, {
      version: 1,
      action: "APPROVE",
      reason: "Hợp lệ.",
    }).expect(400);
    await writeAs(
      "post",
      endpoint + "/11/moderation",
      1,
      { version: 0, action: "DELETE", reason: "" },
      "m10-moderation-invalid-001",
    ).expect(400);
    expect(tx.review.updateMany).not.toHaveBeenCalled();
  });

  it("lets only ADMIN soft-delete with a version, preserving an empty 204 response and audit", async () => {
    const url = endpoint + "/12";
    await writeAs("delete", url, 2, {
      version: 2,
      reason: "Đánh giá vi phạm chính sách.",
    }).expect(403);
    expect(tx.review.updateMany).not.toHaveBeenCalled();

    await writeAs("delete", url, 1, { version: 2 }).expect(400);
    const stale = await writeAs("delete", url, 1, {
      version: 1,
      reason: "Yêu cầu trên version cũ.",
    }).expect(409);
    expect(stale.body.error.code).toBe("VERSION_CONFLICT");
    expect(tx.review.updateMany).not.toHaveBeenCalled();

    const deleted = await writeAs("delete", url, 1, {
      version: 2,
      reason: "Đánh giá vi phạm chính sách.",
    })
      .set("X-Request-ID", "sprint6-delete")
      .expect(204);
    expect(deleted.headers["x-request-id"]).toBe("sprint6-delete");
    expect(deleted.text).toBe("");
    expect(rows.find(({ id }) => id === 12)).toMatchObject({
      deletedAt: expect.any(Date),
      version: 3,
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 1,
        action: "REVIEW_DELETE",
        entityType: "Review",
        entityId: "12",
        before: {
          status: ReviewStatus.APPROVED,
          moderationReason: "Đã kiểm duyệt.",
          version: 2,
        },
        after: expect.objectContaining({
          version: 3,
          reason: "Đánh giá vi phạm chính sách.",
          deletedAt: expect.any(String),
        }),
      },
    });

    const list = await getAs(endpoint, 1).expect(200);
    expect(list.body.data.pagination.total).toBe(3);
    await getAs(url, 1).expect(404);
  });

  it.each([14, 99])(
    "returns 404 for a deleted or missing review (%i)",
    async (id) => {
      const response = await getAs(endpoint + "/" + id, 1).expect(404);
      expect(response.body.error.code).toBe("NOT_FOUND");
      expect(tx.review.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id, deletedAt: null },
        }),
      );
    },
  );

  it.each(["/0", "/2147483648", "?page=0", "?limit=101", "?status=INVALID", "?rating=6"])(
    "rejects invalid path or query %s",
    async (suffix) => {
      await getAs(endpoint + suffix, 1).expect(400);
      expect(tx.review.count).not.toHaveBeenCalled();
      expect(tx.review.findFirst).not.toHaveBeenCalled();
    },
  );
});
