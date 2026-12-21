import type { HomeProduct } from "../model/home.types";
import { ProductCarousel } from "./ProductCarousel";

interface ProductSectionProps {
  id?: string;
  title: string;
  products: HomeProduct[];
  showViewAll?: boolean;
  categorySlug?: string;
  compactTop?: boolean;
}

export function ProductSection({
  id,
  title,
  products,
  showViewAll = true,
  categorySlug,
  compactTop = false,
}: Readonly<ProductSectionProps>) {
  return (
    <section
      id={id}
      className={compactTop ? "pt-10 sm:pt-12" : "section-spacing"}
      aria-labelledby={`${id ?? title}-title`}
    >
      <h2 id={`${id ?? title}-title`} className="section-heading">{title}</h2>
      {products.length ? (
        <ProductCarousel products={products} label={title} />
      ) : (
        <div className="border border-dashed border-neutral-300 bg-neutral-50 px-6 py-10 text-center text-sm text-neutral-600">
          Chưa có sản phẩm đang hiển thị trong mục này.
        </div>
      )}
      {showViewAll && products.length > 0 && (
        <div className="mt-8 text-center">
          <a href={categorySlug ? "/products?category=" + encodeURIComponent(categorySlug) : "/products"} className="outline-button">Xem tất cả</a>
        </div>
      )}
    </section>
  );
}
