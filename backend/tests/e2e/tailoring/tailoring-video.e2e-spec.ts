import type { INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import { mkdtemp, readdir, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import type { App } from "supertest/types";
import { CatalogTestAuthGuard, createCatalogTestApp } from "../../helpers/catalog/catalog-e2e.helper";
import { RolesGuard } from "../../../src/common/guards/roles.guard";
import { TransformResponseInterceptor } from "../../../src/common/interceptors/transform-response.interceptor";
import { PrismaService } from "../../../src/modules/prisma/prisma.service";
import { TailoringVideoController } from "../../../src/modules/tailoring/video/tailoring-video.controller";

describe("Tailoring guide video", () => {
  let app: INestApplication<App>;
  let directory: string;
  const endpoint = "/api/v1/admin/tailoring/guide-video";
  const config = { create: jest.fn(), updateMany: jest.fn(), findUnique: jest.fn(), findMany: jest.fn() };
  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), "guide-test-"));
    const module = await Test.createTestingModule({
      controllers: [TailoringVideoController],
      providers: [
        { provide: PrismaService, useValue: { systemConfig: config } },
        { provide: ConfigService, useValue: { get: () => directory } },
        { provide: APP_GUARD, useClass: CatalogTestAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_INTERCEPTOR, useClass: TransformResponseInterceptor },
      ],
    }).compile();
    app = await createCatalogTestApp(module);
  });
  afterAll(async () => { await app.close(); await rmdir(directory); });
  const save = (action: string, version = "0", role = "admin") => request(app.getHttpServer()).put(endpoint)
    .set("Authorization", "Bearer test-" + role).field("fit", "STRAIGHT").field("version", version).field("action", action);

  it("rejects customer edits, invalid files and stale versions", async () => {
    await save("remove", "0", "customer").expect(403);
    await save("upload").attach("file", Buffer.from("wrong"), "fake.mp4").expect(400);
    await save("youtube").field("youtubeId", "bad/id").expect(400);
    await save("remove", "2").expect(409);
    expect(config.create).not.toHaveBeenCalled();
  });
  it("stores separate videos and removes the old upload on replacement", async () => {
    const boxes = Buffer.from("\x00\x00\x00\x0cftypisom\x00\x00\x00\x0cmoovdata\x00\x00\x00\x0cmdatdata");
    const uploaded = await save("upload").attach("file", boxes, "guide.mp4").expect(200);
    const row = { key: "tailoring.guideVideo.STRAIGHT", version: 1, value: uploaded.body.data.source };
    expect(row.value).toMatch(/^\/uploads\/guide-.*\.mp4$/);
    config.findMany.mockResolvedValueOnce([row]);
    const list = await request(app.getHttpServer()).get("/api/v1/tailoring/guide-videos")
      .set("Authorization", "Bearer test-customer").expect(200);
    expect(list.body.data.STRAIGHT.source).toBe(row.value);
    expect(list.body.data.FITTED.source).toBeNull();
    config.findUnique.mockResolvedValueOnce(row);
    config.updateMany.mockResolvedValue({ count: 1 });
    await save("youtube", "1").field("youtubeId", "AbCde123456").expect(200);
    expect(await readdir(directory)).toHaveLength(0);
    config.findUnique.mockResolvedValueOnce({ ...row, version: 2, value: "AbCde123456" });
    const removed = await save("remove", "2").expect(200);
    expect(removed.body.data).toEqual({ source: null, version: 3 });
  });
});
