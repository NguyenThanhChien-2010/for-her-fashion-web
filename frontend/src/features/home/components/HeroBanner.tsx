import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import type { HomeBanner } from "../model/home.types";
import { CroppedBannerImage } from "./CroppedBannerImage";

const AUTO_PLAY_DELAY = 5_000;

interface HeroBannerProps {
  banners: HomeBanner[];
}

export function HeroBanner({ banners }: HeroBannerProps) {
  const slides = banners.map((banner) => ({
    id: banner.id,
    banner,
    alt: banner.buttonText?.trim() || "Bộ sưu tập nổi bật của For Her",
    linkUrl: banner.linkUrl,
  }));
  const carouselSlides = slides.length
    ? [slides[slides.length - 1], ...slides, slides[0]]
    : [];
  const [activeIndex, setActiveIndex] = useState(0);
  const [trackIndex, setTrackIndex] = useState(1);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragStartX = useRef<number | null>(null);
  const dragOffsetRef = useRef(0);
  const didDragRef = useRef(false);
  const activePointerId = useRef<number | null>(null);

  const showPrevious = () => {
    if (isAnimating) {
      return;
    }

    setActiveIndex((current) => (current - 1 + slides.length) % slides.length);
    setTrackIndex((current) => current - 1);
    setIsAnimating(true);
  };

  const showNext = () => {
    if (isAnimating) {
      return;
    }

    setActiveIndex((current) => (current + 1) % slides.length);
    setTrackIndex((current) => current + 1);
    setIsAnimating(true);
  };

  const showSlide = (index: number) => {
    if (index === activeIndex || isAnimating) {
      return;
    }

    setActiveIndex(index);
    setTrackIndex(index + 1);
    setIsAnimating(true);
  };

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReduceMotion(mediaQuery.matches);

    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (
      !slides.length ||
      isPaused ||
      isHovered ||
      isFocusWithin ||
      isDragging ||
      isAnimating ||
      reduceMotion
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
      setTrackIndex((current) => current + 1);
      setIsAnimating(true);
    }, AUTO_PLAY_DELAY);
    return () => window.clearTimeout(timer);
  }, [
    activeIndex,
    isAnimating,
    isDragging,
    isFocusWithin,
    isHovered,
    isPaused,
    reduceMotion,
    slides.length,
  ]);

  useEffect(() => {
    const handleWindowPointerMove = (event: globalThis.PointerEvent) => {
      if (
        dragStartX.current === null ||
        event.pointerId !== activePointerId.current
      ) {
        return;
      }

      const nextOffset = event.clientX - dragStartX.current;
      dragOffsetRef.current = nextOffset;
      didDragRef.current = Math.abs(nextOffset) >= 5;
      setDragOffset(nextOffset);
      event.preventDefault();
    };

    const finishWindowDrag = (event: globalThis.PointerEvent) => {
      if (
        dragStartX.current === null ||
        event.pointerId !== activePointerId.current
      ) {
        return;
      }

      const frameWidth = frameRef.current?.clientWidth ?? window.innerWidth;
      const threshold = Math.min(60, Math.max(30, frameWidth * 0.06));
      const finalOffset = dragOffsetRef.current;

      if (finalOffset <= -threshold) {
        setActiveIndex((current) => (current + 1) % slides.length);
        setTrackIndex((current) => current + 1);
        setIsAnimating(true);
      } else if (finalOffset >= threshold) {
        setActiveIndex(
          (current) => (current - 1 + slides.length) % slides.length,
        );
        setTrackIndex((current) => current - 1);
        setIsAnimating(true);
      }

      dragStartX.current = null;
      dragOffsetRef.current = 0;
      activePointerId.current = null;
      setDragOffset(0);
      setIsDragging(false);

      if (frameRef.current?.hasPointerCapture(event.pointerId)) {
        frameRef.current.releasePointerCapture(event.pointerId);
      }
    };

    window.addEventListener("pointermove", handleWindowPointerMove, {
      passive: false,
    });
    window.addEventListener("pointerup", finishWindowDrag);
    window.addEventListener("pointercancel", finishWindowDrag);

    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", finishWindowDrag);
      window.removeEventListener("pointercancel", finishWindowDrag);
    };
  }, [slides.length]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (
      slides.length < 2 ||
      isAnimating ||
      event.button !== 0 ||
      (event.target as HTMLElement).closest("button")
    ) {
      return;
    }

    dragStartX.current = event.clientX;
    dragOffsetRef.current = 0;
    didDragRef.current = false;
    activePointerId.current = event.pointerId;
    setDragOffset(0);
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (!didDragRef.current) return;

    event.preventDefault();
    event.stopPropagation();
    didDragRef.current = false;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      showPrevious();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      showNext();
    }
  };

  const handleTransitionEnd = () => {
    let normalizedIndex: number | null = null;

    if (trackIndex === 0) {
      normalizedIndex = slides.length;
    } else if (trackIndex === slides.length + 1) {
      normalizedIndex = 1;
    }

    if (normalizedIndex !== null) {
      setTransitionEnabled(false);
      setTrackIndex(normalizedIndex);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setTransitionEnabled(true));
      });
    }

    setIsAnimating(false);
  };

  const trackStyle = {
    transform: `translate3d(calc(-${trackIndex * 100}% + ${dragOffset}px), 0, 0)`,
    transition: isDragging || !transitionEnabled ? "none" : undefined,
  };

  if (!slides.length) {
    return (
      <section className="hero-banner-shell" aria-label="Banner trang chủ">
        <div className="flex aspect-[2/1] items-center justify-center border border-dashed border-neutral-300 bg-neutral-50 px-6 text-center text-sm font-semibold text-neutral-500">
          Chưa có banner hiển thị.
        </div>
      </section>
    );
  }

  return (
    <section
      className="hero-banner-shell"
      aria-label="Bộ sưu tập áo dài nổi bật"
    >
      <div
        ref={frameRef}
        className={`hero-banner-frame${isDragging ? " hero-banner-frame--dragging" : ""}`}
        role="region"
        aria-roledescription="carousel"
        aria-label="Banner bộ sưu tập áo dài"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onClickCapture={handleClickCapture}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocusCapture={() => setIsFocusWithin(true)}
        onBlurCapture={() => setIsFocusWithin(false)}
      >
        <div
          className="hero-banner-track"
          style={trackStyle}
          aria-live="off"
          onTransitionEnd={handleTransitionEnd}
        >
          {carouselSlides.map((slide, index) => {
            const image = (
              <CroppedBannerImage
                banner={slide.banner}
                alt={index === trackIndex ? slide.alt : ""}
                fetchPriority={index === 1 ? "high" : "auto"}
              />
            );

            return (
              <div
                key={`${slide.id}-${index}`}
                className="hero-banner-slide"
                aria-hidden={index !== trackIndex}
              >
                {slide.linkUrl ? (
                  <a
                    href={slide.linkUrl}
                    tabIndex={index === trackIndex ? 0 : -1}
                    draggable="false"
                    onDragStart={(event) => event.preventDefault()}
                  >
                    {image}
                  </a>
                ) : (
                  image
                )}
              </div>
            );
          })}
        </div>

        <div className="hero-banner-controls">
          <div className="hero-banner-dots" aria-label="Chọn banner">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                className={`hero-banner-dot${index === activeIndex ? " hero-banner-dot--active" : ""}`}
                aria-label={`Hiển thị banner ${index + 1}`}
                aria-current={index === activeIndex ? "true" : undefined}
                onClick={() => showSlide(index)}
              >
                <span />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="hero-banner-playback"
            aria-label={
              isPaused ? "Tiếp tục trình chiếu" : "Tạm dừng trình chiếu"
            }
            aria-pressed={isPaused}
            onClick={() => setIsPaused((paused) => !paused)}
          >
            {isPaused ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m8 5 11 7-11 7Z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14M16 5v14" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
