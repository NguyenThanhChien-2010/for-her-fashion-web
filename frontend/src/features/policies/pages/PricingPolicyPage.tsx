import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PolicySidebar } from "@/features/policies/components/PolicySidebar";

export function PricingPolicyPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#pricing-main" className="skip-link">Đi đến nội dung chính</a>
      <HomeHeader breadcrumb="Chính sách giá" />

      <main id="pricing-main" className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-16">
        <header className="border-b border-neutral-200 pb-8 text-center">
          <h1 className="text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl">Chính sách giá</h1>
        </header>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          <PolicySidebar currentPath="/policies/pricing" />

          <article className="policy-page-content min-w-0 space-y-10 text-[0.95rem] leading-7 text-neutral-700 sm:text-base sm:leading-8">
            <section aria-labelledby="pricing-section-1">
              <h2 id="pricing-section-1" className="text-lg font-bold text-neutral-950">1. Giá bán</h2>
              <p className="mt-4">
                Giá bán sản phẩm được thể hiện chi tiết trên hóa đơn mua hàng. Giá có hiệu lực tại thời điểm khách hàng đặt hàng, đã bao gồm thuế giá trị gia tăng (GTGT) theo quy định của pháp luật và chưa bao gồm chi phí giao hàng cùng các chi phí phát sinh khác, nếu có.
              </p>
            </section>

            <section aria-labelledby="pricing-section-2">
              <h2 id="pricing-section-2" className="text-lg font-bold text-neutral-950">2. Chi phí giao hàng</h2>
              <p className="mt-4">
                Chi phí giao hàng được áp dụng cho tất cả đơn hàng, ngoại trừ những đơn đủ điều kiện miễn phí giao hàng theo chính sách của CÔNG TY TNHH SX TM FOR HER FASHION.
              </p>
            </section>
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
