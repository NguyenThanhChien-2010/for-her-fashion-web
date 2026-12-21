import { useQuery } from "@tanstack/react-query";
import { getBanners } from "@/features/home/api/home.api";
import { CroppedBannerImage } from "@/features/home/components/CroppedBannerImage";
import { useEffect, useState } from "react";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";

export function AboutPage() {
  const { data: aboutSlides = [], isPending } = useQuery({
    queryKey: ["about", "banners"],
    queryFn: () => getBanners("ABOUT"),
  });
  const [slideIndex, setActiveSlide] = useState(0);
  const activeSlide = slideIndex % (aboutSlides.length || 1);
  const hasGallery = isPending || aboutSlides.length > 0;
  const [slideshowPaused, setSlideshowPaused] = useState(false);
  const [interactionPaused, setInteractionPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotionPreference = () => setReduceMotion(mediaQuery.matches);
    syncMotionPreference();
    mediaQuery.addEventListener("change", syncMotionPreference);
    return () => mediaQuery.removeEventListener("change", syncMotionPreference);
  }, []);

  useEffect(() => {
    if (aboutSlides.length < 2 || slideshowPaused || interactionPaused || reduceMotion) return;
    const intervalId = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % aboutSlides.length);
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, [slideshowPaused, interactionPaused, reduceMotion, aboutSlides.length]);

  const showPreviousSlide = () => {
    setActiveSlide((current) => (current - 1 + aboutSlides.length) % aboutSlides.length);
  };

  const showNextSlide = () => {
    setActiveSlide((current) => (current + 1) % aboutSlides.length);
  };

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#about-main" className="skip-link">Đi đến nội dung chính</a>
      <HomeHeader breadcrumb="Về chúng tôi" />

      <main id="about-main" className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-20">
        <section className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16" aria-labelledby="about-title">
          <div className={hasGallery ? "lg:col-span-5 lg:-translate-y-[35px]" : "lg:col-span-12 mx-auto max-w-3xl"}>
            <div className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-[#b31f29]">
              <span className="h-px w-8 bg-[#b31f29]" aria-hidden="true" />
              Thành lập tháng 7/2015
            </div>

            <h1 id="about-title" className="mt-6 text-4xl font-bold leading-[1.08] tracking-[-0.025em] sm:text-5xl lg:text-[3.4rem]">
              Thiết kế cho nét đẹp <span className="text-[#b31f29]">dịu dàng</span>
            </h1>

            <div className="mt-7 space-y-4 text-justify text-sm leading-7 text-neutral-600 sm:text-base sm:leading-8">
              <p>
                <strong className="font-bold text-neutral-950">FOR HER</strong> là thương hiệu Thời Trang Thiết Kế thành lập tháng 7/2015, nổi bật với phong cách giản đơn nhưng tinh tế và tôn dáng, làm cho các chị em thêm xinh đẹp, dịu dàng mà vẫn luôn năng động.
              </p>
              <p>
                <strong className="font-bold text-neutral-950">FOR HER</strong> định hình và mở rộng nhiều dòng sản phẩm, trong đó nổi bật như Thời trang Công sở, Áo dài, Thêu tay và Đầm thiết kế. Với mong muốn luôn đem lại cho khách hàng nét đẹp Dịu dàng, Tinh tế theo phong cách Giản đơn.
              </p>
            </div>

            <a
              href="/#collections"
              className="mt-8 inline-flex min-h-12 items-center justify-center rounded-bl-[20px] rounded-tr-[20px] border border-neutral-900 bg-neutral-900 px-6 text-xs font-bold uppercase tracking-[0.1em] text-white transition-colors duration-200 hover:bg-white hover:text-neutral-900"
            >
              Khám phá bộ sưu tập
            </a>
          </div>

          {aboutSlides.length > 0 && <div
            className="relative lg:col-span-7 lg:-translate-y-[50px] lg:pl-4"
            onMouseEnter={() => setInteractionPaused(true)}
            onMouseLeave={() => setInteractionPaused(false)}
            onFocusCapture={() => setInteractionPaused(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setInteractionPaused(false);
            }}
          >
            <div className="relative rounded-bl-[58px] rounded-tr-[58px] border border-neutral-300 bg-white p-3 pb-12 shadow-[0_18px_45px_rgba(0,0,0,0.1)] sm:p-4 sm:pb-14">
              <span className="absolute -right-px top-16 z-20 h-24 w-[3px] bg-[#b31f29]" aria-hidden="true" />
              <span className="absolute -bottom-px left-16 z-20 h-[3px] w-24 bg-[#b31f29]" aria-hidden="true" />

              <div className="relative aspect-[4/3] overflow-hidden rounded-bl-[46px] rounded-tr-[46px] bg-neutral-100" aria-live="polite">
              {aboutSlides.map((slide, index) => (
                <div key={slide.id} aria-hidden={index !== activeSlide}
                  className={`absolute inset-0 transition-opacity duration-700 ${index === activeSlide ? "opacity-100" : "pointer-events-none opacity-0"}`}>
                  <CroppedBannerImage banner={slide} alt={slide.buttonText || `For Her – Ảnh ${index + 1}`}
                    fetchPriority={index === 0 ? "high" : "auto"} loading={index === 0 ? "eager" : "lazy"} />
                </div>
              ))}

              {aboutSlides[activeSlide].buttonText && <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-5 pb-5 pt-16 text-xs font-semibold uppercase tracking-[0.12em] text-white sm:px-7 sm:pb-7">
                {aboutSlides[activeSlide].buttonText}
              </div>}

              {aboutSlides.length > 1 && <>
              <button
                type="button"
                className="absolute left-3 top-1/2 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/70 bg-white/85 text-neutral-900 opacity-70 shadow-sm backdrop-blur-sm transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100"
                aria-label="Xem ảnh trước"
                onClick={showPreviousSlide}
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
              </button>
              <button
                type="button"
                className="absolute right-3 top-1/2 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/70 bg-white/85 text-neutral-900 opacity-70 shadow-sm backdrop-blur-sm transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100"
                aria-label="Xem ảnh tiếp theo"
                onClick={showNextSlide}
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
              </button>

              <button
                type="button"
                className="absolute right-3 top-3 flex size-9 cursor-pointer items-center justify-center rounded-full border border-white/70 bg-white/85 text-neutral-900 shadow-sm backdrop-blur-sm"
                aria-label={slideshowPaused ? "Tiếp tục trình chiếu" : "Tạm dừng trình chiếu"}
                aria-pressed={slideshowPaused}
                onClick={() => setSlideshowPaused((paused) => !paused)}
              >
                {slideshowPaused ? (
                  <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true"><path d="m8 5 11 7-11 7V5Z" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7V5Zm6 0h4v14h-4V5Z" /></svg>
                )}
              </button>
              </>}
              </div>

              {aboutSlides.length > 1 && <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 sm:bottom-5" aria-label={`Ảnh ${activeSlide + 1} trên ${aboutSlides.length}`}>
                {aboutSlides.map((slide, index) => (
                  <button
                    key={slide.id}
                    type="button"
                    className={`size-2.5 cursor-pointer rounded-full border border-neutral-500 transition-colors duration-200 ${index === activeSlide ? "bg-neutral-900" : "bg-white"}`}
                    aria-label={`Xem ảnh ${index + 1}`}
                    aria-pressed={index === activeSlide}
                    onClick={() => setActiveSlide(index)}
                  />
                ))}
              </div>}
            </div>
          </div>}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
