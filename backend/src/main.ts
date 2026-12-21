import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { NextFunction, Request, Response } from "express";
import { OpenAPIObject, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { load as parseYaml } from "js-yaml";
import { readFileSync } from "node:fs";
import { isIP } from "node:net";
import { join, resolve } from "node:path";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module";
import { PrismaService } from "./modules/prisma/prisma.service";
import { validationExceptionFactory } from "./common/errors/api-error";
import { createSwaggerDocument } from "./common/swagger/swagger.setup";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const proxyIp = config.get<string>("TRUSTED_PROXY_IP")?.trim();
  if (proxyIp) {
    if (!isIP(proxyIp)) throw new Error("TRUSTED_PROXY_IP must be a single IP address");
    app.set("trust proxy", proxyIp);
  }
  const nodeEnv = config.get<string>("NODE_ENV", "development");
  const apiPrefix = config.get<string>("API_PREFIX", "api/v1");
  app.setGlobalPrefix(apiPrefix);
  const prisma = app.get(PrismaService);
  app.use("/uploads", async (req: Request, res: Response, next: NextFunction) => {
    const storageKey = req.path.replace(/^\/+/, "");
    if (!/^kiot-[a-f0-9]{48}\.remote$/.test(storageKey)) return next();
    const file = await prisma.file.findUnique({
      where: { storageKey },
      select: { originalName: true, purpose: true },
    });
    if (!file || file.purpose !== "KIOTVIET_PRODUCT") return next();
    try {
      const target = new URL(file.originalName);
      const allowed = target.hostname === "kiotviet.vn" ||
        target.hostname.endsWith(".kiotviet.vn") ||
        target.hostname === "forherstore.vn" ||
        target.hostname === "www.forherstore.vn";
      if (target.protocol !== "https:" || !allowed) {
        return next();
      }
      return res.redirect(302, target.toString());
    } catch {
      return next();
    }
  });
  app.useStaticAssets(resolve(config.get<string>("UPLOAD_DEST", "./uploads")), {
    prefix: "/uploads/",
  });

  app.use(helmet());
  app.enableCors({
    origin:
      nodeEnv === "production"
        ? config
            .get<string>("ALLOWED_ORIGINS", "")
            .split(",")
            .map((origin) => origin.trim())
            .filter(Boolean)
        : true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationExceptionFactory,
    }),
  );

  if (nodeEnv !== "production") {
    SwaggerModule.setup("docs", app, resolveContractDocument(app));
  }

  await app.listen(config.getOrThrow<number>("PORT"));
}

function resolveContractDocument(
  app: Parameters<typeof createSwaggerDocument>[0],
): OpenAPIObject {
  const contractPath = join(
    process.cwd(),
    "..",
    "docs",
    "for-her-fashion-openapi.yaml",
  );
  try {
    return parseYaml(readFileSync(contractPath, "utf8")) as OpenAPIObject;
  } catch {
    return createSwaggerDocument(app);
  }
}

void bootstrap();
