import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PolicySidebar } from "@/features/policies/components/PolicySidebar";

const warrantyTerms = [
  "Chúng tôi tiếp nhận sửa đồ cho khách hàng khi mua hàng tại thương hiệu thời trang FOR HER.",
  "Thời gian sửa đồ tùy thuộc vào mức độ phức tạp của sản phẩm.",
  "Chi phí sửa đồ tùy thuộc vào mức độ phức tạp của sản phẩm.",
  "Mọi chi phí vận chuyển phát sinh do khách hàng chi trả.",
];

export function WarrantyPolicyPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#warranty-main" className="skip-link">Đi đến nội dung chính</a>
      <HomeHeader breadcrumb="Chính sách bảo hành sản phẩm" />

      <main id="warranty-main" className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-16">
        <header className="border-b border-neutral-200 pb-8 text-center">
          <h1 className="text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl">
            Chính sách bảo hành sản phẩm
          </h1>
        </header>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          <PolicySidebar currentPath="/policies/warranty" />

          <article className="policy-page-content min-w-0 text-[0.95rem] leading-7 text-neutral-700 sm:text-base sm:leading-8">
            <p>
              FOR HER cam kết cung cấp chính sách bảo hành cho sản phẩm mà khách hàng mua từ chúng tôi. Chính sách này chỉ áp dụng cho các sản phẩm mới và không bao gồm các sản phẩm đã được sửa chữa trước đó.
            </p>

            <ul className="mt-7 space-y-4">
              {warrantyTerms.map((term) => (
                <li key={term} className="relative pl-6">
                  <span className="absolute left-0 top-[0.72rem] size-1.5 rounded-full bg-[#b31f29]" aria-hidden="true" />
                  {term}
                </li>
              ))}
            </ul>
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
