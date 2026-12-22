import { Link } from "react-router-dom";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { HomeBanner } from "../model/home.types";
import { CroppedBannerImage } from "./CroppedBannerImage";
import { GalleryArrows } from "./GalleryArrows";

const articleNames = new Map([
  ["van-ha", "Vân Hạ"],
  ["nang-tho", "Nàng Thơ"],
  ["diem-xuan", "Diễm Xuân"],
  ["van-an", "Vân An"],
  ["moc-tam", "Mộc Tâm"],
  ["cach-tao-dang-ao-dai", "10+ cách tạo dáng chụp ảnh áo dài"],
]);

interface BlogSectionProps {
  banners: HomeBanner[];
}

export function BlogSection({ banners }: BlogSectionProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; index: number; distance: number } | null>(null);
  const dragged = useRef(false);
  const [position, setPosition] = useState(0);
  const [visible, setVisible] = useState(() => window.matchMedia("(min-width: 768px)").matches ? 2 : 1);
  const canMove = banners.length > visible;
  const slides = canMove ? [...banners, ...banners.slice(0, visible)] : banners;

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => {
      setVisible(media.matches ? 2 : 1);
      setPosition(0);
      viewportRef.current?.scrollTo({ left: 0, behavior: "instant" });
    };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const slideWidth = (viewport: HTMLDivElement) =>
    (viewport.scrollWidth - viewport.clientWidth) / banners.length;

  // Repeat the visible slides at the end for seamless wrapping.
  const loopStart = (index: number, direction: number) => {
    const current = index % banners.length;
    return current === 0 && direction < 0 ? banners.length : current;
  };

  const goTo = (viewport: HTMLDivElement, index: number) => {
    setPosition(index);
    viewport.scrollTo({ left: index * slideWidth(viewport), behavior: "smooth" });
  };

  const moveOne = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    if (!viewport || !canMove) return;
    const start = loopStart(position, direction);
    if (start !== position) {
      viewport.scrollTo({ left: start * slideWidth(viewport), behavior: "instant" });
    }
    goTo(viewport, start + direction);
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    dragged.current = false;
    if (!event.isPrimary || event.button !== 0 || !canMove) return;
    const viewport = event.currentTarget;
    const index = Math.round(viewport.scrollLeft / slideWidth(viewport));
    drag.current = { id: event.pointerId, x: event.clientX, index, distance: 0 };
    const link = (event.target as Element).closest("a");
    (link ?? event.currentTarget).setPointerCapture(event.pointerId);
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const distance = start.x - event.clientX;
    if (!dragged.current && Math.abs(distance) < 5) return;
    const viewport = event.currentTarget;
    dragged.current = true;
    viewport.dataset.dragging = "true";
    start.distance = distance;
    const step = slideWidth(viewport);
    viewport.scrollLeft = loopStart(start.index, distance) * step + Math.max(-step, Math.min(step, distance));
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    if (!dragged.current) return;
    const viewport = event.currentTarget;
    delete viewport.dataset.dragging;
    const advance = event.type === "pointerup" && Math.abs(start.distance) >= 36;
    goTo(viewport, loopStart(start.index, start.distance) + (advance ? Math.sign(start.distance) : 0));
  };

  return (
    <section className="pt-10 sm:pt-12" aria-labelledby="blog-title">
      <h2 id="blog-title" className="section-heading max-md:text-xl">
        BLOG | NÉT ĐẸP ÁO DÀI
      </h2>
      {banners.length ? (
        <div className="relative">
          <div
            ref={viewportRef}
            className="blog-carousel"
            data-draggable={canMove}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onLostPointerCapture={finishDrag}
            role="region"
            aria-label="Blog For Her"
          >
            {slides.map((banner, index) => {
              const duplicate = index >= banners.length;
              const key = duplicate ? `repeat-${banner.id}` : banner.id;
              const articleName = articleNames.get(banner.articleSlug ?? "");
              const className = "group block aspect-[2.05] w-full overflow-hidden rounded-bl-[24px] rounded-tr-[24px] bg-neutral-100 md:rounded-bl-[48px] md:rounded-tr-[48px]";
              const image = (
                <CroppedBannerImage
                  banner={banner}
                  alt={articleName ? `Đọc bài viết về ${articleName}` : banner.buttonText?.trim() || `Blog For Her ${index % banners.length + 1}`}
                  loading="eager"
                />
              );
              return articleName ? (
                <Link
                  key={key}
                  tabIndex={index >= position && index < position + visible ? 0 : -1}
                  to={`/blog/${banner.articleSlug}`}
                  className={className + " focus-visible:-outline-offset-4"}
                  draggable={false}
                  onClick={(event) => {
                    if (event.detail && dragged.current) event.preventDefault();
                  }}
                >
                  {image}
                </Link>
              ) : <div key={key} className={className}>{image}</div>;
            })}
          </div>
          {canMove && <GalleryArrows onMove={moveOne} />}
        </div>
      ) : (
        <div className="flex aspect-[2.05] items-center justify-center border border-dashed border-neutral-300 bg-neutral-50 px-6 text-center text-sm font-semibold text-neutral-500">
          Chưa có banner blog hiển thị.
        </div>
      )}
    </section>
  );
}
