import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { getCategories, getProductPage } from "@/features/home/api/home.api";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { ProductCard } from "@/features/home/components/ProductCard";

export function Component() {
  const [params] = useSearchParams();
  const slug = params.get("category");
  const categories = useQuery({ queryKey: ["categories", "public"], queryFn: getCategories });
  const category = categories.data?.find(item => item.slug === slug);
  const categoryId = category?.id;
  const products = useInfiniteQuery({
    queryKey: ["collection", slug, categoryId],
    enabled: !slug || !!category,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => getProductPage({
      page: pageParam, ...(categoryId && { categoryId }),
    }),
    getNextPageParam: ({ pagination: { page, limit, total } }) =>
      page * limit < total ? page + 1 : undefined,
  });
  const items = products.data?.pages.flatMap(page => page.items) ?? [];
  return <>
    <HomeHeader />
    <main className="content-logo-axis site-shell site-gutter min-h-[55vh] py-12">
      <h1 className="section-heading">{category?.name ?? "Bộ sưu tập"}</h1>
      {products.isError || (slug && categories.isError) ? <p role="alert">Không thể tải bộ sưu tập.</p>
        : slug && categories.isSuccess && !category ? <p>Không tìm thấy danh mục.</p>
        : products.isPending ? <p role="status">Đang tải sản phẩm…</p>
        : !items.length && <p className="text-center">Chưa có sản phẩm trong danh mục này.</p>}
      <div className="product-grid">
        {items.map(product => <ProductCard key={product.id} product={product} />)}
      </div>
      {products.hasNextPage && <div className="mt-8 text-center">
        <button className="outline-button" disabled={products.isFetchingNextPage}
          onClick={() => void products.fetchNextPage()}>Xem thêm</button>
      </div>}
    </main>
    <SiteFooter />
  </>;
}
