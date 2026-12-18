import { Injectable } from "@nestjs/common";

import { KiotVietClient } from "../client/kiotviet-client.service";
import { KiotVietApiError } from "../client/kiotviet-api.error";
import { KIOT_ENDPOINTS } from "../kiotviet.constants";
import type {
  KiotVietBranch,
  KiotVietCategory,
  KiotVietCustomer,
  KiotVietPage,
  KiotVietProduct,
  KiotVietProductUpsertRequest,
  KiotVietQuery,
} from "../kiotviet.types";

@Injectable()
export class KiotVietCatalogService {
  constructor(private readonly client: KiotVietClient) {}

  listBranches(): Promise<KiotVietPage<KiotVietBranch>> {
    return this.client.get(KIOT_ENDPOINTS.branches, {
      pageSize: 100,
      currentItem: 0,
    });
  }

  async findBranchByName(name: string): Promise<KiotVietBranch | null> {
    const expected = this.normalizeName(name);
    const page = await this.listBranches();
    return (
      page.data.find(
        (branch) => this.normalizeName(branch.branchName) === expected,
      ) ?? null
    );
  }

  listProducts(
    query: KiotVietQuery = {},
  ): Promise<KiotVietPage<KiotVietProduct>> {
    return this.client.get(KIOT_ENDPOINTS.products, {
      includeInventory: true,
      pageSize: 100,
      currentItem: 0,
      ...query,
    });
  }

  async listAllProducts(): Promise<KiotVietProduct[]> {
    const pageSize = 100;
    const firstPage = await this.listProducts({ pageSize, currentItem: 0 });
    if (firstPage.total <= firstPage.data.length) return firstPage.data;

    const effectivePageSize = firstPage.pageSize || pageSize;
    const offsets = Array.from(
      { length: Math.ceil(firstPage.total / effectivePageSize) - 1 },
      (_, index) => (index + 1) * effectivePageSize,
    );
    const pages = new Map<number, KiotVietProduct[]>();
    let nextOffset = 0;

    const worker = async (): Promise<void> => {
      while (nextOffset < offsets.length) {
        const offset = offsets[nextOffset++];
        const page = await this.listProducts({ pageSize, currentItem: offset });
        pages.set(offset, page.data);
      }
    };

    await Promise.all(Array.from({ length: Math.min(4, offsets.length) }, worker));
    return [
      ...firstPage.data,
      ...offsets.flatMap((offset) => pages.get(offset) ?? []),
    ];
  }

  async getInventoryProduct(sku: string, sourceId: string | null): Promise<KiotVietProduct | null> {
    const path = sourceId ? encodeURIComponent(sourceId) : `code/${encodeURIComponent(sku)}`;
    try {
      return await this.client.get<KiotVietProduct>(`${KIOT_ENDPOINTS.products}/${path}`);
    } catch (error) {
      // KiotViet also returns 420 for a missing or deleted product code.
      if (error instanceof KiotVietApiError && (error.status === 404 || error.status === 420)) {
        return null;
      }
      throw error;
    }
  }

  async findProductByCode(code: string): Promise<KiotVietProduct | null> {
    const expected = code.trim().toLocaleUpperCase("vi-VN");
    const page = await this.listProducts({ code: code.trim(), pageSize: 20 });
    return (
      page.data.find(
        (product) =>
          product.code.trim().toLocaleUpperCase("vi-VN") === expected,
      ) ?? null
    );
  }

  listCategories(): Promise<KiotVietPage<KiotVietCategory>> {
    return this.client.get(KIOT_ENDPOINTS.categories, {
      pageSize: 100,
      currentItem: 0,
    });
  }

  async findCategoryByName(name: string): Promise<KiotVietCategory | null> {
    const expected = this.normalizeName(name);
    const page = await this.listCategories();
    return (
      page.data.find(
        (category) => this.normalizeName(category.categoryName) === expected,
      ) ?? null
    );
  }

  async findCategoryById(categoryId: number): Promise<KiotVietCategory | null> {
    const page = await this.listCategories();
    return (
      page.data.find((category) => category.categoryId === categoryId) ?? null
    );
  }

  createProduct(input: KiotVietProductUpsertRequest): Promise<KiotVietProduct> {
    return this.client.post(KIOT_ENDPOINTS.products, input);
  }

  updateProduct(
    productId: number,
    input: KiotVietProductUpsertRequest,
  ): Promise<unknown> {
    return this.client.put(`${KIOT_ENDPOINTS.products}/${productId}`, input);
  }

  listCustomers(
    query: KiotVietQuery = {},
  ): Promise<KiotVietPage<KiotVietCustomer>> {
    return this.client.get(KIOT_ENDPOINTS.customers, {
      pageSize: 100,
      currentItem: 0,
      ...query,
    });
  }

  listInvoices(query: KiotVietQuery = {}): Promise<KiotVietPage<unknown>> {
    return this.client.get(KIOT_ENDPOINTS.invoices, {
      pageSize: 100,
      currentItem: 0,
      ...query,
    });
  }

  listReturns(query: KiotVietQuery = {}): Promise<KiotVietPage<unknown>> {
    return this.client.get(KIOT_ENDPOINTS.returns, {
      pageSize: 100,
      currentItem: 0,
      ...query,
    });
  }

  private normalizeName(value: string): string {
    return value.trim().normalize("NFC").toLocaleLowerCase("vi-VN");
  }
}
