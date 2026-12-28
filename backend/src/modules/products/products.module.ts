import { Module } from "@nestjs/common";
import { ProductsService } from "./catalog/services/products.service";
import { AdminProductsController } from "./catalog/admin/admin-products.controller";
import { PublicProductsService } from "./catalog/public/public-products.service";
import { PublicProductsController } from "./catalog/public/public-products.controller";

import { PublicProductsFiltersService } from "./search/public-products-filters.service";
import { PublicProductVariantsController } from "./variants/public/public-product-variants.controller";
import { PublicProductVariantsService } from "./variants/public/public-product-variants.service";
import { RecentlyViewedProductsController } from "./recently-viewed/recently-viewed-products.controller";
import { RecentlyViewedProductsService } from "./recently-viewed/recently-viewed-products.service";
import { ProductOptionsService } from "./options/services/product-options.service";
import {
  AdminColorsController,
  AdminSizesController,
} from "./options/admin/admin-product-options.controller";
import { ProductVariantsService } from "./variants/services/product-variants.service";
import { AdminProductVariantsController } from "./variants/admin/admin-product-variants.controller";
import { AdminVariantsController } from "./variants/admin/admin-variants.controller";
import { VariantPatchService } from "./variants/services/variant-patch.service";
import { SizeChartsService } from "./size-charts/services/size-charts.service";
import { AdminSizeChartsController } from "./size-charts/admin/admin-size-charts.controller";
import { PublicSizeChartService } from "./size-charts/public/public-size-chart.service";
import { PublicSizeChartController } from "./size-charts/public/public-size-chart.controller";
import { KiotVietCatalogModule } from "../kiotviet/catalog/kiotviet-catalog.module";
import { ProductKiotVietSyncService } from "./integrations/kiotviet/services/product-kiotviet-sync.service";
@Module({
  imports: [KiotVietCatalogModule],
  controllers: [
    // Admin Products
    AdminProductsController,

    // Public Products
    PublicProductsController,
    PublicProductVariantsController,
    RecentlyViewedProductsController,

    // Colors & Sizes
    AdminColorsController,
    AdminSizesController,

    // Product Variants
    AdminProductVariantsController,
    AdminVariantsController,

    // Admin Size Charts
    AdminSizeChartsController,

    // Public Size Charts
    PublicSizeChartController,
  ],

  providers: [
    // Admin Products
    ProductsService,
    ProductKiotVietSyncService,

    // Public Products
    PublicProductsService,
    PublicProductsFiltersService,
    PublicProductVariantsService,
    RecentlyViewedProductsService,

    // Colors & Sizes
    ProductOptionsService,

    // Product Variants
    ProductVariantsService,
    VariantPatchService,

    // Admin Size Charts
    SizeChartsService,

    // Public Size Charts
    PublicSizeChartService,
  ],

  exports: [
    ProductsService,
    PublicProductsService,
    PublicProductsFiltersService,
    ProductOptionsService,
    ProductVariantsService,
    SizeChartsService,
    PublicSizeChartService,
  ],
})
export class ProductsModule {}
