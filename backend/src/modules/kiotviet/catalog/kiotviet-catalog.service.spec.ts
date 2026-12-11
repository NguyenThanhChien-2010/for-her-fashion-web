import { KiotVietClient } from "../client/kiotviet-client.service";
import { KiotVietCatalogService } from "./kiotviet-catalog.service";

describe("KiotVietCatalogService", () => {
  const get = jest.fn();
  const post = jest.fn();
  const put = jest.fn();
  const service = new KiotVietCatalogService({
    get,
    post,
    put,
  } as unknown as KiotVietClient);

  beforeEach(() => jest.clearAllMocks());

  it("loads branches from the KiotViet branch resource", async () => {
    get.mockResolvedValue({ total: 0, pageSize: 100, data: [] });

    await service.listBranches();

    expect(get).toHaveBeenCalledWith("/branches", {
      pageSize: 100,
      currentItem: 0,
    });
  });

  it("finds the configured branch by its normalized name", async () => {
    get.mockResolvedValue({
      total: 1,
      pageSize: 100,
      data: [{ id: 201681, branchName: "Hậu Giang" }],
    });

    await expect(service.findBranchByName("  hậu giang ")).resolves.toEqual({
      id: 201681,
      branchName: "Hậu Giang",
    });
  });

  it("returns null when the branch does not exist", async () => {
    get.mockResolvedValue({
      total: 1,
      pageSize: 100,
      data: [{ id: 83287, branchName: "For Her Fashion" }],
    });

    await expect(service.findBranchByName("Hậu Giang")).resolves.toBeNull();
  });

  it("finds a category by normalized name", async () => {
    get.mockResolvedValue({
      total: 1,
      pageSize: 100,
      data: [{ categoryId: 20, categoryName: "Áo dài" }],
    });

    await expect(service.findCategoryByName(" áo dài ")).resolves.toEqual({
      categoryId: 20,
      categoryName: "Áo dài",
    });
    expect(get).toHaveBeenCalledWith("/categories", {
      pageSize: 100,
      currentItem: 0,
    });
  });

  it("finds a category by its KiotViet ID", async () => {
    get.mockResolvedValue({
      total: 1,
      pageSize: 100,
      data: [{ categoryId: 20, categoryName: "Áo dài" }],
    });

    await expect(service.findCategoryById(20)).resolves.toEqual({
      categoryId: 20,
      categoryName: "Áo dài",
    });
  });

  it("creates and updates products through the product resource", async () => {
    const input = {
      name: "Áo dài Mộc Tâm",
      code: "AD10005-DO-M",
      fullName: "Áo dài Mộc Tâm - Đỏ - M",
      categoryId: 20,
      allowsSale: true,
      hasVariants: false as const,
      unit: "Cái",
      basePrice: 350000,
      attributes: [],
    };
    post.mockResolvedValue({ id: 123 });
    put.mockResolvedValue(undefined);

    await service.createProduct(input);
    await service.updateProduct(123, input);

    expect(post).toHaveBeenCalledWith("/products", input);
    expect(put).toHaveBeenCalledWith("/products/123", input);
  });
});
