import { httpClient } from "@/shared/api/httpClient";
import type {
  ApiEnvelope,
  BannerPosition,
  Category,
  HomeBanner,
  HomeData,
  HomeProduct,
  PaginatedResponse,
} from "../types/home.types";

const HOME_PRODUCT_LIMIT = 15;

export async function getBanners(position?: BannerPosition): Promise<HomeBanner[]> {
  const response = await httpClient.get<ApiEnvelope<HomeBanner[]>>("/banners", { params: { position } });
  return response.data.data;
}

export async function getCategories(): Promise<Category[]> {
  const categories: Category[] = [];
  for (let page = 1; ; page++) {
    const response = await httpClient.get<
      ApiEnvelope<PaginatedResponse<Category>>
    >("/categories", { params: { page, limit: 100 } });
    const { items, pagination } = response.data.data;
    categories.push(...items);
    if (!items.length || categories.length >= pagination.total) return categories;
  }
}

export async function getProductPage(
  params: Record<string, string | number | boolean | string[]>,
  signal?: AbortSignal,
): Promise<PaginatedResponse<HomeProduct>> {
  const response = await httpClient.get<
    ApiEnvelope<PaginatedResponse<HomeProduct>>
  >("/products", {
    signal,
    params: { page: 1, limit: HOME_PRODUCT_LIMIT, ...params },
    paramsSerializer: { indexes: null },
  });
  return response.data.data;
}

async function getProducts(catalog: HomeProduct[] | undefined, skuPrefix?: string[], categoryId?: string) {
  if (!catalog) {
    return (await getProductPage({
      sort: "NEWEST",
      ...(skuPrefix && { skuPrefix }),
      ...(categoryId && { categoryId }),
    })).items;
  }
  return catalog.filter(product =>
    (!categoryId || product.categoryId === categoryId) &&
    (!skuPrefix || product.variants.some(variant => skuPrefix.some(prefix => variant.sku.toUpperCase().startsWith(prefix))))
  );
}

function normalizeCategory(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase("vi")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function findCategory(
  categories: Category[],
  names: string[],
): Category | undefined {
  const normalizedNames = names.map(normalizeCategory);

  return categories
    .map((category) => {
      const categoryName = normalizeCategory(category.name);
      const categorySlug = normalizeCategory(category.slug);
      const score = normalizedNames.reduce((best, name) => {
        if (categoryName === name || categorySlug === name)
          return Math.max(best, 3);
        if (categoryName.startsWith(name) || categorySlug.startsWith(name))
          return Math.max(best, 2);
        if (categoryName.includes(name) || categorySlug.includes(name))
          return Math.max(best, 1);
        return best;
      }, 0);

      return { category, score };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)[0]?.category;
}

export async function fetchHomeData(): Promise<HomeData> {
  const [banners, categories, page] = await Promise.all([
    getBanners(),
    getCategories(),
    getProductPage({ sort: "NEWEST" }),
  ]);

  const aoDaiCategory = findCategory(categories, ["Áo dài"]);
  const dressCategory = findCategory(categories, ["Đầm Thiết Kế"]);

  const newArrivals = page.items;
  // Only filter locally when the first page contains the entire catalog.
  const catalog = page.pagination.total === newArrivals.length ? newArrivals : undefined;
  const [aoDaiProducts, officeProducts, dressProducts] = await Promise.all([
    Promise.all([
      getProducts(catalog, ["AD"]),
      getProducts(catalog, ["QUA"]),
    ]).then((groups) => [...new Map(groups.flat().map((product) => [product.id, product])).values()]),
    getProducts(catalog, ["VA", "QUA", "AO"]),
    dressCategory ? getProducts(catalog, undefined, dressCategory.id) : [],
  ]);

  const heroBanners = banners.filter(
    (banner) => banner.position === "HOME_HERO",
  );
  const aoDaiBanners = banners.filter(
    (banner) => banner.position === "HOME_AO_DAI",
  );
  const blogBanners = banners.filter(
    (banner) => banner.position === "HOME_BLOG",
  );

  return {
    heroBanners,
    aoDaiBanners,
    blogBanners,
    newArrivals,
    aoDaiProducts,
    aoDaiCategorySlug: aoDaiCategory?.slug,
    officeProducts,
    dressProducts,
    dressCategorySlug: dressCategory?.slug,
  };
}
