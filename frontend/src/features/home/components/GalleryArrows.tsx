import { ChevronRightIcon } from "./home.icons";

interface GalleryArrowsProps {
  onMove: (direction: -1 | 1) => void;
}

export function GalleryArrows({ onMove }: Readonly<GalleryArrowsProps>) {
  return (
    <>
      <button
        type="button"
        className="carousel-arrow absolute left-3 top-1/2 z-20 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/85 text-neutral-900 opacity-40 shadow-[0_4px_18px_rgba(0,0,0,0.18)] backdrop-blur-sm transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 sm:left-4"
        aria-label="Xem ảnh trước"
        onClick={() => onMove(-1)}
      >
        <ChevronRightIcon className="size-6 rotate-180" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="carousel-arrow absolute right-3 top-1/2 z-20 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/85 text-neutral-900 opacity-40 shadow-[0_4px_18px_rgba(0,0,0,0.18)] backdrop-blur-sm transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 sm:right-4"
        aria-label="Xem ảnh tiếp theo"
        onClick={() => onMove(1)}
      >
        <ChevronRightIcon className="size-6" aria-hidden="true" />
      </button>
    </>
  );
}
