import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";
import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import { AppController } from "./app.controller";
import { AppService } from "./app.service";

import { appConfigValidationSchema } from "./common/config/app.config";
import { CommonModule } from "./common/common.module";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { RolesGuard } from "./common/guards/roles.guard";
import { TransformResponseInterceptor } from "./common/interceptors/transform-response.interceptor";

import { AuthModule } from "./modules/auth/auth.module";
import { ShoppingModule } from "./modules/shopping/shopping.module";
import { CategoriesModule } from "./modules/categories/categories.module";
import { ProductsModule } from "./modules/products/products.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { MembershipModule } from "./modules/membership/membership.module";
import { PrismaModule } from "./modules/prisma/prisma.module";
import { UploadsModule } from "./modules/uploads/uploads.module";
import { BannersModule } from "./modules/banners/banners.module";
import { CareersModule } from "./modules/careers/careers.module";
import { VouchersModule } from "./modules/vouchers/vouchers.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { KiotVietModule } from "./modules/kiotviet/kiotviet.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { PaymentsModule } from "./modules/payments/payments.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { ReturnsModule } from "./modules/returns/returns.module";
import { ReviewsModule } from "./modules/reviews/reviews.module";
import { TailoringModule } from "./modules/tailoring/tailoring.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: appConfigValidationSchema,
    }),

    LoggerModule.forRoot({
      pinoHttp: {
        // Không ghi token hoặc cookie vào log.
        redact: ["req.headers.authorization", "req.headers.cookie", "req.query.token"],
        serializers: {
          req: (request: { url?: string }) => ({
            ...request,
            url: request.url?.split("?", 1)[0],
          }),
        },

        autoLogging: false,

        genReqId: (req: IncomingMessage, res: ServerResponse) => {
          // Dùng cùng một mã cho header và log để lần theo request.
          const header = req.headers["x-request-id"];

          const incoming = Array.isArray(header) ? header[0] : header;

          const id =
            typeof incoming === "string" && incoming.trim()
              ? incoming.trim()
              : randomUUID();

          res.setHeader("X-Request-ID", id);

          return id;
        },
      },
    }),

    EventEmitterModule.forRoot({
      wildcard: true,
      delimiter: ".",
      maxListeners: 20,
    }),

    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100,
      },
    ]),

    // Database
    PrismaModule,

    // Shared Services
    CommonModule,

    // BE-01: Authentication
    AuthModule,

    // BE-02: Categories
    CategoriesModule,

    // BE-02: Products
    ProductsModule,

    // BE-02: Inventory (M03)
    InventoryModule,

    // BE-03: Cart (M04)
    ShoppingModule,

    // BE-03: Vouchers (M05)
    VouchersModule,

    // BE-03: Membership (M09)
    MembershipModule,

    // M06: checkout, order creation and order tracking
    OrdersModule,

    // M08: KiotViet adapter and reliable synchronization
    KiotVietModule,

    // M07: MoMo payment attempts, IPN and COD fallback
    PaymentsModule,

    // M10: Product reviews and review media
    ReviewsModule,

    // M11: Returns and exchanges
    ReturnsModule,

    // M12: Tailoring consultation requests
    TailoringModule,

    // M13: email operations and in-app notifications
    NotificationsModule,

    // M14: admin revenue, order summary and top products reports
    ReportsModule,

    // Shared: Uploads
    UploadsModule,

    // M15: Homepage banners
    BannersModule,
    CareersModule,
  ],

  controllers: [AppController],

  providers: [
    AppService,

    // Global Authentication Guard
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },

    // Global Authorization Guard
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },

    // Global Rate Limiting
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },

    // Global Exception Filter
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },

    // Global Response Interceptor
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformResponseInterceptor,
    },
  ],
})
export class AppModule {}
