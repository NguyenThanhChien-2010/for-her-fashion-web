import type { INestApplication } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { CatalogTestAuthGuard, createCatalogTestApp } from "../../helpers/catalog/catalog-e2e.helper";
import { RolesGuard } from "../../../src/common/guards/roles.guard";
import { TransformResponseInterceptor } from "../../../src/common/interceptors/transform-response.interceptor";
import { FileUploadService } from "../../../src/common/services/file-upload.service";
import { PrismaService } from "../../../src/modules/prisma/prisma.service";
import { TailoringPriceController } from "../../../src/modules/tailoring/pricing/tailoring-price.controller";

describe("Tailoring price sheet", () => {
  let app: INestApplication<App>;
  const endpoint = "/api/v1/admin/tailoring/price-sheet";
  const config = { create: jest.fn(), updateMany: jest.fn(), findUnique: jest.fn() };
  const tx = { systemConfig: config, file: { create: jest.fn() } };
  const files = { validateAndSave: jest.fn(), remove: jest.fn() };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [TailoringPriceController],
      providers: [
        { provide: PrismaService, useValue: { ...tx, $transaction: (fn: (db: typeof tx) => unknown) => fn(tx) } },
        { provide: FileUploadService, useValue: files },
        { provide: APP_GUARD, useClass: CatalogTestAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_INTERCEPTOR, useClass: TransformResponseInterceptor },
      ],
    }).compile();
    app = await createCatalogTestApp(module);
  });
  afterAll(async () => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    files.validateAndSave.mockResolvedValue({ url: "/uploads/new.png", storedPath: "new.png",
      storageKey: "new.png", mimeType: "image/png", sizeBytes: 10 });
  });
  const upload = (role: string, version: string) => request(app.getHttpServer()).put(endpoint)
    .set("Authorization", "Bearer test-" + role).field("version", version)
    .attach("file", Buffer.alloc(10), "price.png");
  it("supports the initial image and rejects uploads from customers", async () => {
    const result = await request(app.getHttpServer()).get("/api/v1/tailoring/price-sheet")
      .set("Authorization", "Bearer test-customer").expect(200);
    expect(result.body.data).toEqual({ url: null, version: 0 });
    await upload("customer", "0").expect(403);
    expect(files.validateAndSave).not.toHaveBeenCalled();
  });
  it("publishes an uploaded image and exposes its URL", async () => {
    const result = await upload("admin", "0").expect(200);
    expect(result.body.data).toEqual({ version: 1, url: "/uploads/new.png" });
    expect(config.create).toHaveBeenCalledWith({ data: { key: "tailoring.priceSheet", value: "/uploads/new.png", updatedBy: 1 } });
    config.findUnique.mockResolvedValueOnce({ value: "/uploads/new.png", version: 1 });
    const read = await request(app.getHttpServer()).get("/api/v1/tailoring/price-sheet")
      .set("Authorization", "Bearer test-customer").expect(200);
    expect(read.body.data).toEqual(result.body.data);
  });
  it("increments version and removes the pending upload on conflict", async () => {
    config.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    const result = await upload("staff", "1").expect(200);
    expect(result.body.data.version).toBe(2);
    await upload("admin", "1").expect(409);
    expect(files.remove).toHaveBeenCalledTimes(1);
    expect(files.remove).toHaveBeenCalledWith("new.png");
  });
  it("requires a version and enforces the file size limit", async () => {
    await upload("admin", "invalid").expect(400);
    await request(app.getHttpServer()).put(endpoint).set("Authorization", "Bearer test-admin")
      .field("version", "0").attach("file", Buffer.alloc(5 * 1024 * 1024 + 1), "big.png").expect(413);
    expect(files.validateAndSave).not.toHaveBeenCalled();
  });
});
