import { AoDaiFeature } from "../components/AoDaiFeature";
import { CollectionSection } from "../components/CollectionSection";
import { HeroBanner } from "../components/HeroBanner";
import { HomeHeader } from "../components/HomeHeader";
import { ProductSection } from "../components/ProductSection";
import { SiteFooter } from "../components/SiteFooter";
import { useHomeData } from "../hooks/useHomeData";
import { useHomeReveal } from "../hooks/useHomeReveal";
import "../styles/reveal.css";

function HomeSkeleton() {
  return (
    <div
      className="animate-pulse"
      aria-label="Đang tải trang chủ"
      role="status"
    >
      <div className="mt-6 aspect-[2/1] bg-neutral-100" />
      {[0, 1, 2].map((section) => (
        <section key={section} className="pt-12" aria-hidden="true">
          <div className="mx-auto mb-7 h-7 w-48 bg-neutral-100" />
          <div className="product-grid">
            {[0, 1, 2, 3, 4].map((card) => (
              <div key={card}>
                <div className="aspect-[3/4] bg-neutral-100" />
                <div className="mt-4 h-4 w-3/4 bg-neutral-100" />
                <div className="mt-3 h-5 w-1/2 bg-neutral-100" />
              </div>
            ))}
          </div>
        </section>
      ))}
      <span className="sr-only">Đang tải dữ liệu từ máy chủ.</span>
    </div>
  );
}

export function HomePage() {
  const homeQuery = useHomeData();
  const home = homeQuery.data;
  const pageRef = useHomeReveal(Boolean(home));

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#main-content" className="skip-link">
        Đi đến nội dung chính
      </a>
      <div ref={pageRef} className="min-h-screen bg-white">
        <HomeHeader />

        <main
          id="main-content"
          className="content-logo-axis site-shell site-gutter pb-12"
        >
          {homeQuery.isLoading && <HomeSkeleton />}

          {homeQuery.isError && (
            <div
              className="mt-8 flex flex-wrap items-center justify-between gap-3 border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-900"
              role="alert"
            >
              <span>Không thể tải dữ liệu trang chủ từ máy chủ.</span>
              <button
                type="button"
                className="cursor-pointer font-semibold underline"
                onClick={() => void homeQuery.refetch()}
              >
                Thử lại
              </button>
            </div>
          )}

          {home && (
            <>
              <HeroBanner banners={home.heroBanners} />
              <ProductSection
                id="new-arrivals"
                title="New Arrival"
                products={home.newArrivals}
                compactTop
              />
              <AoDaiFeature banners={home.aoDaiBanners} products={home.aoDaiProducts} categorySlug={home.aoDaiCategorySlug} />
              <ProductSection
                id="office-outfits"
                title="Outfits công sở"
                products={home.officeProducts}
                showViewAll={false}
                compactTop
              />
              <ProductSection
                id="design-dresses"
                title="Đầm thiết kế"
                products={home.dressProducts}
                categorySlug={home.dressCategorySlug}
                compactTop
              />
              <CollectionSection banners={home.collectionBanners} />
            </>
          )}
        </main>

        <SiteFooter />
      </div>
    </div>
  );
}
