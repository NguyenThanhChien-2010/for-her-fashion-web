import { Injectable } from "@nestjs/common";

import { KiotVietClient } from "../client/kiotviet-client.service";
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
