import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { getCategories, getProductPage } from "@/features/home/api/home.api";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { ProductCard } from "@/features/home/components/ProductCard";
import { AdminSelect } from "@/features/admin/components/shared/AdminSelect";
import { ProductFilters } from "../components/ProductFilters";
import { shopError } from "@/features/cart/model/customer";

const fields = ["q", "sort", "minPrice", "maxPrice", "minDiscountPercent", "inStock", "isNew", "isBestSeller"];

export function Component() {
  const [params, setParams] = useSearchParams();
  const slug = params.get("category");
  const categories = useQuery({ queryKey: ["categories", "public"], queryFn: getCategories });
  const category = categories.data?.find(item => item.slug === slug);
  const categoryId = category?.id;
  const criteria = Object.fromEntries(fields.flatMap(key => {
    const value = params.get(key)?.trim();
    return value ? [[key, value]] : [];
  }));
  if (criteria.sort !== "PRICE_ASC" && criteria.sort !== "PRICE_DESC") {
    criteria.sort = "NEWEST";
  }
  const colorIds = params.getAll("colorIds");
  const sizeCodes = params.getAll("sizeCodes");
  const products = useInfiniteQuery({
    queryKey: ["collection", slug, categoryId, criteria, colorIds, sizeCodes],
    enabled: !slug || !!category,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => getProductPage({
      ...criteria, colorIds, sizeCodes,
      page: pageParam, ...(categoryId && { categoryId }),
    }),
    getNextPageParam: ({ pagination: { page, limit, total } }) =>
      page * limit < total ? page + 1 : undefined,
  });
  const items = products.data?.pages.flatMap(page => page.items) ?? [];
  const title = criteria.q ? "Kết quả cho “" + criteria.q + "”" : category?.name ?? "Bộ sưu tập";
  return <>
    <HomeHeader breadcrumb={title} />
    <main className="content-logo-axis site-shell site-gutter min-h-[55vh] pb-12 pt-12 sm:pt-[21px]">
      <div className="grid items-start gap-5 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-7">
        <ProductFilters key={params.toString()} categoryId={categoryId} />
        <section aria-label="Danh sách sản phẩm" className="min-w-0">
          <div className="collection-toolbar mb-2.5 grid grid-cols-2 items-center gap-3 border-b border-neutral-300/65 pb-2.5 md:grid-cols-[minmax(0,1fr)_216px_158px]">
            <h1 className="col-span-2 md:col-span-1 mr-auto min-w-0 text-[29px] font-bold uppercase wrap-anywhere">{title}</h1>
            <AdminSelect
              id="collection-category"
              ariaLabel="Danh mục"
              value={slug ?? ""}
              options={[
                { value: "", label: "Tất cả danh mục" },
                ...(categories.data ?? []).map(c => ({ value: c.slug, label: c.name })),
              ]}
              onChange={value => {
                const next = new URLSearchParams();
                if (value) next.set("category", value);
                setParams(next);
              }}
            />
            <AdminSelect
              id="collection-sort"
              ariaLabel="Sắp xếp"
              value={criteria.sort}
              options={[
                { value: "NEWEST", label: "Mới nhất" },
                { value: "PRICE_ASC", label: "Giá tăng dần" },
                { value: "PRICE_DESC", label: "Giá giảm dần" },
              ]}
              onChange={value => {
                const next = new URLSearchParams(params);
                if (value !== "NEWEST") next.set("sort", value);
                else next.delete("sort");
                setParams(next);
              }}
            />
          </div>
          {products.isError || categories.isError ? <p role="alert">{shopError(products.error ?? categories.error)}</p>
            : slug && categories.isSuccess && !category ? <p>Không tìm thấy danh mục.</p>
            : products.isPending ? <p role="status">Đang tải sản phẩm…</p>
            : !items.length && <p role="status" className="grid min-h-[40svh] place-items-center text-center">Không tìm thấy sản phẩm phù hợp.</p>}
          <div className="grid grid-cols-2 gap-x-3 gap-y-9 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
            {items.map(product => <ProductCard key={product.id} product={product} />)}
          </div>
          {products.hasNextPage && <div className="mt-8 text-center">
            <button className="outline-button" disabled={products.isFetchingNextPage}
              onClick={() => void products.fetchNextPage()}>Xem thêm</button>
          </div>}
        </section>
      </div>
    </main>
    <SiteFooter />
  </>;
}
