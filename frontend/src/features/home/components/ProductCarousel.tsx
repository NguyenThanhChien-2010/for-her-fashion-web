import { useRef } from "react";
import type { HomeProduct } from "../model/home.types";
import { CarouselArrows } from "./CarouselArrows";
import { ProductCard } from "./ProductCard";

interface ProductCarouselProps {
  products: HomeProduct[];
  label: string;
  compact?: boolean;
}

export function ProductCarousel({ products, label, compact = false }: ProductCarouselProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const visibleProducts = products.slice(0, 15);

  const moveOneCard = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    const firstCard = viewport?.firstElementChild as HTMLElement | null;
    if (!viewport || !firstCard) return;

    const styles = window.getComputedStyle(viewport);
    const gap = Number.parseFloat(styles.columnGap || styles.gap) || 0;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    viewport.scrollBy({
      left: direction * (firstCard.getBoundingClientRect().width + gap),
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  return (
    <div className="product-carousel-shell">
      <div
        ref={viewportRef}
        className={`product-carousel ${compact ? "product-carousel--compact" : ""}`}
        aria-label={label}
        tabIndex={0}
      >
        {visibleProducts.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      <CarouselArrows
        viewportRef={viewportRef}
        itemCount={visibleProducts.length}
        label={label}
        itemLabel="sản phẩm"
        onMove={moveOneCard}
      />
    </div>
  );
}
