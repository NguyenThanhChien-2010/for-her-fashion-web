import { useRef, useState, type PointerEvent } from "react";
import { ProductCarousel } from "./ProductCarousel";
import type { HomeBanner, HomeProduct } from "../model/home.types";
import { CroppedBannerImage } from "./CroppedBannerImage";

interface AoDaiFeatureProps {
  banners: HomeBanner[];
  products: HomeProduct[];
  categorySlug?: string;
}

export function AoDaiFeature({ banners, products, categorySlug }: Readonly<AoDaiFeatureProps>) {
  const aoDaiBanners = banners;
  const drag = useRef({ active: false, x: 0, scroll: 0, moved: false });
  const [isDragging, setIsDragging] = useState(false);
  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0 || event.currentTarget.scrollWidth <= event.currentTarget.clientWidth) return;
    drag.current = { active: true, x: event.clientX, scroll: event.currentTarget.scrollLeft, moved: false };
  }
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current.active) return;
    const distance = event.clientX - drag.current.x;
    if (!drag.current.moved && Math.abs(distance) < 5) return;
    drag.current.moved = true;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.scrollLeft = drag.current.scroll - distance;
    event.preventDefault();
  }
  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current.active) return;
    drag.current.active = false;
    setIsDragging(false);
    const viewport = event.currentTarget;
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    if (!drag.current.moved) return;
    const first = viewport.firstElementChild as HTMLElement | null;
    const next = first?.nextElementSibling as HTMLElement | null;
    const step = first && next ? next.offsetLeft - first.offsetLeft : first?.offsetWidth ?? 0;
    if (!step) return;
    const direction = event.clientX < drag.current.x ? 1 : -1;
    const index = Math.round(drag.current.scroll / step) + direction;
    viewport.scrollTo({ left: Math.max(0, Math.min(viewport.scrollWidth - viewport.clientWidth, index * step)),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  return (
    <section
      id="collections"
      className="pt-10 sm:pt-12"
      aria-labelledby="ao-dai-title"
    >
      <h2
        id="ao-dai-title"
        className="mb-6 text-center text-[clamp(14px,4.4vw,20px)] font-extrabold uppercase tracking-[0.02em] text-balance sm:text-2xl"
      >
        For Her Fashion | Dấu ấn áo dài
      </h2>

      {aoDaiBanners.length ? (
        <div
          className={`ao-dai-banner-carousel${isDragging ? " is-dragging" : ""}`}
          aria-label="Banner áo dài For Her, kéo để xem thêm"
          tabIndex={0}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onLostPointerCapture={() => { drag.current.active = false; setIsDragging(false); }}
          onDragStart={(event) => event.preventDefault()}
          onClickCapture={(event) => {
            if (drag.current.moved) { event.preventDefault(); event.stopPropagation(); drag.current.moved = false; }
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const first = event.currentTarget.firstElementChild as HTMLElement | null;
            const second = first?.nextElementSibling as HTMLElement | null;
            const step = first && second ? second.offsetLeft - first.offsetLeft : first?.offsetWidth ?? event.currentTarget.clientWidth;
            event.currentTarget.scrollBy({ left: (event.key === "ArrowRight" ? 1 : -1) * step,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
          }}
        >
          {aoDaiBanners.map((banner, index) => {
            const image = (
              <CroppedBannerImage
                banner={banner}
                alt={`Dấu ấn áo dài For Her ${index + 1}`}
                loading="eager"
              />
            );
            const className =
              "block aspect-[3/2] w-full overflow-hidden rounded-bl-[28px] rounded-tr-[28px] bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-4 sm:rounded-bl-[48px] sm:rounded-tr-[48px]";

            return banner.linkUrl ? (
              <a key={banner.id} href={banner.linkUrl} className={className} draggable={false}>
                {image}
              </a>
            ) : (
              <div key={banner.id} className={className}>
                {image}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex aspect-[12/3] items-center justify-center border border-dashed border-neutral-300 bg-neutral-50 px-6 text-center text-sm font-semibold text-neutral-500">
          Chưa có banner hiển thị.
        </div>
      )}
      {products.length > 0 && (
        <div className="mt-8 sm:mt-10">
          <ProductCarousel products={products} label="Sản phẩm áo dài For Her" />
          <div className="mt-8 text-center">
            <a
              href={categorySlug ? "/products?category=" + encodeURIComponent(categorySlug) : "/products"}
              className="outline-button"
              aria-label="Xem tất cả áo dài"
            >
              Xem tất cả
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
