import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PolicySidebar } from "@/features/policies/components/PolicySidebar";

const inspectionCriteria = [
  "Đối chiếu các thuộc tính cơ bản của hàng hóa: tên hàng, số lượng và thông tin khách hàng trên các giấy tờ của đơn hàng.",
  "Đối chiếu mẫu mã với ảnh đại diện của sản phẩm được lưu khi đặt hàng và sau khi nhân viên xác nhận đơn hàng.",
  "Không bóc hoặc mở các hộp sản phẩm có tem niêm phong, tem đảm bảo.",
  "Không cào lấy mã của các sản phẩm có tích điểm hoặc đổi quà.",
];

const mismatchSteps = [
  "Khi đồng kiểm, nếu sản phẩm nhận được không giống sản phẩm đã đặt, Quý khách vui lòng liên hệ hotline để bộ phận chăm sóc khách hàng kiểm tra và xác nhận lại đơn hàng.",
  "Trường hợp FOR HER đóng sai đơn hàng, khách hàng có thể từ chối nhận hàng và không thanh toán. Nếu đơn hàng đã được thanh toán, vui lòng liên hệ FOR HER để được hỗ trợ trong thời gian sớm nhất.",
];

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-3">
      {items.map((item) => (
        <li key={item} className="relative pl-6">
          <span className="absolute left-0 top-[0.72rem] size-1.5 rounded-full bg-[#b31f29]" aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function InspectionPolicyPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#inspection-main" className="skip-link">Đi đến nội dung chính</a>
      <HomeHeader breadcrumb="Chính sách kiểm hàng" />

      <main id="inspection-main" className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-16">
        <header className="border-b border-neutral-200 pb-8 text-center">
          <h1 className="text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl">
            Chính sách kiểm hàng
          </h1>
        </header>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          <PolicySidebar currentPath="/policies/inspection" />

          <article className="policy-page-content min-w-0 space-y-10 text-[0.95rem] leading-7 text-neutral-700 sm:text-base sm:leading-8">
            <section aria-labelledby="inspection-section-1">
              <h2 id="inspection-section-1" className="text-lg font-bold text-neutral-950">1. Định nghĩa</h2>
              <p className="mt-4">
                Kiểm hàng là quá trình kiểm tra và đối chiếu các sản phẩm, hàng hóa nhận được trong kiện hàng do <strong className="font-bold text-neutral-950">forhershop.vn</strong> gửi với các sản phẩm trong đơn hàng mà Quý khách đã yêu cầu.
              </p>
            </section>

            <section aria-labelledby="inspection-section-2">
              <h2 id="inspection-section-2" className="text-lg font-bold text-neutral-950">2. Thời điểm kiểm hàng</h2>
              <div className="mt-4 space-y-4">
                <p><strong className="font-bold text-neutral-950">forhershop.vn</strong> chấp nhận cho khách hàng đồng kiểm với nhân viên giao hàng tại thời điểm nhận hàng.</p>
                <p>Sau khi nhận hàng, nếu phát hiện sai sót, khách hàng có thể liên hệ bộ phận chăm sóc khách hàng để được hỗ trợ đổi trả.</p>
                <p className="w-fit max-w-full rounded-bl-[18px] rounded-tr-[18px] border-l-2 border-[#b31f29] bg-[#fff7f7] px-5 py-4 font-bold text-neutral-950">
                  Lưu ý: Quý khách vui lòng quay video khi mở thùng hàng để đối chiếu khi cần thiết.
                </p>
              </div>
            </section>

            <section aria-labelledby="inspection-section-3">
              <h2 id="inspection-section-3" className="text-lg font-bold text-neutral-950">3. Phạm vi kiểm tra hàng hóa</h2>
              <p className="mt-4">Khách hàng được kiểm đếm số lượng sản phẩm thực nhận và đối chiếu với sản phẩm đã đặt theo các tiêu chí sau:</p>
              <BulletList items={inspectionCriteria} />
              <p className="mt-4">Quý khách vui lòng không bóc hoặc sử dụng sản phẩm trong kiện hàng khi vẫn còn vấn đề cần xử lý trong quá trình kiểm tra hàng hóa.</p>
            </section>

            <section aria-labelledby="inspection-section-4">
              <h2 id="inspection-section-4" className="text-lg font-bold text-neutral-950">4. Các bước xử lý khi hàng hóa nhận được không đúng đơn đặt hàng</h2>
              <div className="mt-4 space-y-3">
                {mismatchSteps.map((step) => <p key={step}>{step}</p>)}
              </div>
            </section>

            <section aria-labelledby="inspection-section-5">
              <h2 id="inspection-section-5" className="text-lg font-bold text-neutral-950">5. Kênh tiếp nhận khiếu nại của khách hàng</h2>
              <p className="mt-4">
                Mọi thông tin khiếu nại được tiếp nhận qua hotline{" "}
                <a href="tel:02866561826" className="font-semibold text-[#b31f29] underline underline-offset-4">028 6656 1826</a>, các kênh fanpage của FOR HER hoặc email{" "}
                <a href="mailto:admin@forherstore.vn" className="font-semibold text-[#b31f29] underline underline-offset-4">admin@forherstore.vn</a>.
              </p>
            </section>
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
