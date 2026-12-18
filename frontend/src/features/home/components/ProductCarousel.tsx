import { useCallback, useEffect, useRef, useState } from "react";
import type { HomeProduct } from "../model/home.types";
import { ChevronRightIcon } from "./home.icons";
import { ProductCard } from "./ProductCard";

interface ProductCarouselProps {
  products: HomeProduct[];
  label: string;
  compact?: boolean;
}

export function ProductCarousel({ products, label, compact = false }: ProductCarouselProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const visibleProducts = products.slice(0, 15);

  const updateControls = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    setCanGoBack(viewport.scrollLeft > 2);
    setCanGoForward(viewport.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    updateControls();
    const resizeObserver = new ResizeObserver(updateControls);
    resizeObserver.observe(viewport);
    viewport.addEventListener("scroll", updateControls, { passive: true });

    return () => {
      resizeObserver.disconnect();
      viewport.removeEventListener("scroll", updateControls);
    };
  }, [updateControls, visibleProducts.length]);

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

      <button
        type="button"
        className="product-carousel-arrow product-carousel-arrow--previous"
        aria-label={`Xem sản phẩm trước trong ${label}`}
        disabled={!canGoBack}
        onClick={() => moveOneCard(-1)}
      >
        <ChevronRightIcon className="size-6 rotate-180" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="product-carousel-arrow product-carousel-arrow--next"
        aria-label={`Xem sản phẩm tiếp theo trong ${label}`}
        disabled={!canGoForward}
        onClick={() => moveOneCard(1)}
      >
        <ChevronRightIcon className="size-6" aria-hidden="true" />
      </button>
    </div>
  );
}
