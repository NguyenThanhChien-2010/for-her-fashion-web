import { useCallback, useEffect, useState, type RefObject } from "react";
import { ChevronRightIcon } from "./home.icons";

interface CarouselArrowsProps {
  viewportRef: RefObject<HTMLDivElement | null>;
  itemCount: number;
  label: string;
  itemLabel: string;
  onMove: (direction: -1 | 1) => void;
}

export function CarouselArrows({
  viewportRef, itemCount, label, itemLabel, onMove,
}: Readonly<CarouselArrowsProps>) {
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  const updateControls = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    setCanGoBack(viewport.scrollLeft > 2);
    setCanGoForward(viewport.scrollLeft < maxScroll - 2);
  }, [viewportRef]);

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
  }, [updateControls, itemCount, viewportRef]);

  return (
    <>
      <button
        type="button"
        className="carousel-arrow product-carousel-arrow product-carousel-arrow--previous"
        aria-label={`Xem ${itemLabel} trước trong ${label}`}
        disabled={!canGoBack}
        onClick={() => onMove(-1)}
      >
        <ChevronRightIcon className="size-6 rotate-180" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="carousel-arrow product-carousel-arrow product-carousel-arrow--next"
        aria-label={`Xem ${itemLabel} tiếp theo trong ${label}`}
        disabled={!canGoForward}
        onClick={() => onMove(1)}
      >
        <ChevronRightIcon className="size-6" aria-hidden="true" />
      </button>
    </>
  );
}
