import { httpClient } from "@/shared/api/httpClient";
import type { ApiEnvelope, HomeProduct, PaginatedResponse } from "@/features/home/types/home.types";
import type { ProductDetail, ProductSizeChart } from "../types/products.types";

export async function fetchProductBySlug(slug: string): Promise<ProductDetail> {
  const listResponse = await httpClient.get<ApiEnvelope<PaginatedResponse<HomeProduct>>>(
    "/products",
    {
      params: {
        page: 1,
        limit: 100,
        q: slug,
      },
    },
  );
  const product = listResponse.data.data.items.find((item) => item.slug === slug);

  if (!product) {
    throw new Error("PRODUCT_NOT_FOUND");
  }

  const detailResponse = await httpClient.get<ApiEnvelope<ProductDetail>>(
    `/products/${product.id}`,
  );
  return detailResponse.data.data;
}

export async function fetchProductSizeChart(productId: string): Promise<ProductSizeChart> {
  const response = await httpClient.get<ApiEnvelope<ProductSizeChart>>(
    `/products/${encodeURIComponent(productId)}/size-chart`,
  );
  return response.data.data;
}
