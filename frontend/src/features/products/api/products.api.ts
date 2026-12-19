import { httpClient } from "@/shared/api/httpClient";
import type {
  ApiEnvelope,
  HomeProduct,
  PaginatedResponse,
} from "@/features/home/model/home.types";

export interface ProductDetail extends HomeProduct {
  additionalSkus?: string[];
  description?: string;
  productDetails?: string;
  status: string;
  version: number;
}

export async function fetchProductBySlug(slug: string): Promise<ProductDetail> {
  const listResponse = await httpClient.get<ApiEnvelope<PaginatedResponse<HomeProduct>>>(
    "/products",
    {
      params: {
        page: 1,
        limit: 100,
        q: slug,
        inStock: true,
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

export interface ProductSizeChart {
  id: string;
  name: string;
  unit: string;
  instructions?: string;
  rows: { sizeCode: string; measurements: Record<string, number> }[];
}

export async function fetchProductSizeChart(productId: string): Promise<ProductSizeChart> {
  const response = await httpClient.get<ApiEnvelope<ProductSizeChart>>(
    `/products/${encodeURIComponent(productId)}/size-chart`,
  );
  return response.data.data;
}
