import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import type { HomeBanner } from "../model/home.types";
import { CroppedBannerImage } from "./CroppedBannerImage";

interface CollectionSectionProps {
  banners: HomeBanner[];
}

export function CollectionSection({ banners }: CollectionSectionProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragStartX = useRef(0);
  const dragStartScrollLeft = useRef(0);
  const didDrag = useRef(false);
  const draggingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || banners.length < 3) return;

    dragStartX.current = event.clientX;
    dragStartScrollLeft.current = event.currentTarget.scrollLeft;
    didDrag.current = false;
    draggingRef.current = true;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;

    const distance = event.clientX - dragStartX.current;
    didDrag.current = Math.abs(distance) >= 5;
    event.currentTarget.scrollLeft = dragStartScrollLeft.current - distance;
    event.preventDefault();
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;

    const viewport = event.currentTarget;
    const distance = event.clientX - dragStartX.current;
    draggingRef.current = false;
    setIsDragging(false);
    if (viewport.hasPointerCapture(event.pointerId)) {
      viewport.releasePointerCapture(event.pointerId);
    }

    const firstItem = viewport.firstElementChild as HTMLElement | null;
    const secondItem = firstItem?.nextElementSibling as HTMLElement | null;
    const itemStep =
      secondItem && firstItem
        ? secondItem.offsetLeft - firstItem.offsetLeft
        : (firstItem?.offsetWidth ?? 0);

    if (!itemStep) return;

    const startIndex = Math.round(dragStartScrollLeft.current / itemStep);
    const direction = distance < 0 ? 1 : distance > 0 ? -1 : 0;
    const maxIndex = Math.max(0, banners.length - 2);
    const targetIndex = Math.min(
      maxIndex,
      Math.max(0, startIndex + (Math.abs(distance) >= 5 ? direction : 0)),
    );

    viewport.scrollTo({
      left: targetIndex * itemStep,
      behavior: "smooth",
    });

    if (Math.abs(distance) >= 5) {
      didDrag.current = true;
    }
  };

  const preventClickAfterDrag = (event: MouseEvent<HTMLDivElement>) => {
    if (!didDrag.current) return;
    event.preventDefault();
    event.stopPropagation();
    didDrag.current = false;
  };

  return (
    <section className="pt-10 sm:pt-12" aria-labelledby="collection-title">
      <h2 id="collection-title" className="section-heading">
        Collection
      </h2>
      {banners.length ? (
        <div
          ref={viewportRef}
          className={`collection-carousel${isDragging ? " collection-carousel--dragging" : ""}`}
          aria-label="Danh sách bộ sưu tập For Her"
          tabIndex={0}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onClickCapture={preventClickAfterDrag}
        >
          {banners.map((banner, index) => {
            const image = (
              <CroppedBannerImage
                banner={banner}
                alt={
                  banner.buttonText?.trim() || `Bộ sưu tập For Her ${index + 1}`
                }
                loading="eager"
              />
            );
            const className =
              "group block aspect-[12/5] w-full overflow-hidden rounded-bl-[28px] rounded-tr-[28px] bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-4 sm:rounded-bl-[48px] sm:rounded-tr-[48px]";

            return banner.linkUrl ? (
              <a
                key={banner.id}
                href={banner.linkUrl}
                className={className}
                draggable="false"
                onDragStart={(event) => event.preventDefault()}
              >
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
        <div className="flex aspect-[12/5] items-center justify-center border border-dashed border-neutral-300 bg-neutral-50 px-6 text-center text-sm font-semibold text-neutral-500">
          Chưa có banner hiển thị.
        </div>
      )}
    </section>
  );
}
