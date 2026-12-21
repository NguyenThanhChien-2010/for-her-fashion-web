import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PolicySidebar } from "@/features/policies/components/PolicySidebar";

const informationUses = [
  "Hỗ trợ khách hàng.",
  "Cung cấp thông tin liên quan đến dịch vụ.",
  "Xử lý đơn đặt hàng, cung cấp dịch vụ và thông tin qua trang web theo yêu cầu của khách hàng.",
  "Gửi thông tin sản phẩm, dịch vụ mới, các sự kiện sắp tới hoặc thông tin tuyển dụng nếu Quý khách đăng ký nhận email thông báo.",
];

const complaintPurposes = [
  "Nâng cao chất lượng dịch vụ cho khách hàng.",
  "Giải quyết các tranh chấp, khiếu nại.",
  "Thực hiện theo yêu cầu của cơ quan pháp luật.",
];

function PolicyList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="relative pl-5">
          <span className="absolute left-0 top-[0.7rem] size-1.5 rounded-full bg-[#b31f29]" aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#privacy-main" className="skip-link">Đi đến nội dung chính</a>
      <HomeHeader breadcrumb="Chính sách bảo mật thông tin" />

      <main id="privacy-main" className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-16">
        <header className="border-b border-neutral-200 pb-8 text-center">
          <h1 className="text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl">
            Chính sách bảo mật thông tin
          </h1>
        </header>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          <PolicySidebar currentPath="/policies/privacy" />

          <article className="policy-page-content min-w-0">
            <div className="space-y-10 text-[0.95rem] leading-7 text-neutral-700 sm:text-base sm:leading-8">
              <section aria-labelledby="privacy-section-1">
                <h3 id="privacy-section-1" className="text-lg font-bold text-neutral-950">1. Mục đích và phạm vi thu thập thông tin</h3>
                <div className="mt-4 space-y-4">
                  <p>Website không bán, chia sẻ hay trao đổi thông tin cá nhân của khách hàng thu thập trên trang web cho bất kỳ bên thứ ba nào khác.</p>
                  <p>Thông tin cá nhân thu thập được chỉ được sử dụng để công ty cung cấp sản phẩm và dịch vụ đến khách hàng.</p>
                  <p>Khi bạn liên hệ đăng ký nhận thông tin, chat với nhân viên, gửi bình luận hoặc nhập thông tin để mua hàng, thông tin cá nhân website có thể thu thập bao gồm: họ và tên, địa chỉ, số điện thoại và email.</p>
                  <p>Ngoài thông tin cá nhân, website thu thập các thông tin về dịch vụ gồm: tên sản phẩm, số lượng và thời gian giao nhận sản phẩm.</p>
                </div>
              </section>

              <section aria-labelledby="privacy-section-2">
                <h3 id="privacy-section-2" className="text-lg font-bold text-neutral-950">2. Phạm vi sử dụng thông tin</h3>
                <p className="mt-4">Thông tin cá nhân thu thập được chỉ được website sử dụng trong nội bộ công ty cho một hoặc tất cả các mục đích sau:</p>
                <div className="mt-4"><PolicyList items={informationUses} /></div>
              </section>

              <section aria-labelledby="privacy-section-3">
                <h3 id="privacy-section-3" className="text-lg font-bold text-neutral-950">3. Thời gian lưu trữ thông tin</h3>
                <p className="mt-4">
                  Đối với thông tin cá nhân, website chỉ xóa dữ liệu khi khách hàng có yêu cầu. Khách hàng có thể gửi yêu cầu về email{" "}
                  <a href="mailto:admin@forherstore.vn" className="font-semibold text-[#b31f29] underline underline-offset-4">admin@forherstore.vn</a>.
                </p>
              </section>

              <section aria-labelledby="privacy-section-4">
                <h3 id="privacy-section-4" className="text-lg font-bold text-neutral-950">4. Những người hoặc tổ chức có thể được tiếp cận với thông tin cá nhân</h3>
                <p className="mt-4">
                  Đối tượng được tiếp cận thông tin cá nhân của khách hàng gồm Công ty TNHH SX TM FOR HER FASHION và các đối tác có ký hợp đồng thực hiện một phần dịch vụ của công ty. Các đối tác chỉ nhận những thông tin theo thỏa thuận hợp đồng, có thể là một phần hoặc toàn bộ thông tin tùy điều khoản, để hỗ trợ người dùng sử dụng dịch vụ do công ty cung cấp.
                </p>
              </section>

              <section aria-labelledby="privacy-section-5">
                <h3 id="privacy-section-5" className="text-lg font-bold text-neutral-950">5. Biện pháp bảo mật thông tin</h3>
                <p className="mt-4">
                  Chúng tôi thực hiện các biện pháp bảo mật cần thiết để bảo đảm an toàn thông tin liên quan đến bí mật kinh doanh và thông tin cá nhân của người tiêu dùng. Dữ liệu cá nhân được lưu trữ sau các mạng bảo mật và chỉ một số nhân viên có quyền truy cập đặc biệt mới có thể tiếp cận hệ thống.
                </p>
              </section>

              <section aria-labelledby="privacy-section-6">
                <h3 id="privacy-section-6" className="text-lg font-bold text-neutral-950">6. Địa chỉ của đơn vị thu thập và quản lý thông tin cá nhân</h3>
                <div className="mt-4 rounded-bl-[24px] rounded-tr-[24px] border border-neutral-200 bg-neutral-50 p-5 sm:p-6">
                  <p className="font-bold text-neutral-950">Công Ty TNHH SX TM FOR HER FASHION</p>
                  <dl className="mt-4 grid gap-3 sm:grid-cols-[110px_minmax(0,1fr)]">
                    <dt className="font-semibold text-neutral-950">Địa chỉ</dt>
                    <dd>Số 152 Hậu Giang, Phường Bình Tây, TP. Hồ Chí Minh, Việt Nam</dd>
                    <dt className="font-semibold text-neutral-950">Email</dt>
                    <dd><a href="mailto:admin@forherstore.vn" className="text-[#b31f29] underline underline-offset-4">admin@forherstore.vn</a></dd>
                    <dt className="font-semibold text-neutral-950">Điện thoại</dt>
                    <dd><a href="tel:02866561826" className="text-[#b31f29] underline underline-offset-4">028 6656 1826</a> (Miễn phí)</dd>
                    <dt className="font-semibold text-neutral-950">Website</dt>
                    <dd><a href="https://forhershop.vn/" target="_blank" rel="noreferrer" className="text-[#b31f29] underline underline-offset-4">https://forhershop.vn/</a></dd>
                  </dl>
                </div>
              </section>

              <section aria-labelledby="privacy-section-7">
                <h3 id="privacy-section-7" className="text-lg font-bold text-neutral-950">7. Phương tiện và công cụ để người dùng tiếp cận, chỉnh sửa dữ liệu cá nhân</h3>
                <div className="mt-4 space-y-4">
                  <p>
                    Website <a href="https://forhershop.vn/" target="_blank" rel="noreferrer" className="font-semibold text-[#b31f29] underline underline-offset-4">forhershop.vn</a> không trực tiếp thu thập thông tin khách hàng qua trang web. Thông tin cá nhân được tiếp nhận qua email đặt mua sản phẩm tại <a href="mailto:admin@forherstore.vn" className="font-semibold text-[#b31f29] underline underline-offset-4">admin@forherstore.vn</a> hoặc hotline <a href="tel:02866561826" className="font-semibold text-[#b31f29] underline underline-offset-4">028 6656 1826</a> (Miễn phí).
                  </p>
                  <p>Khách hàng có thể liên hệ qua email hoặc số điện thoại trên để yêu cầu website chỉnh sửa dữ liệu cá nhân của mình.</p>
                </div>
              </section>

              <section aria-labelledby="privacy-section-8">
                <h3 id="privacy-section-8" className="text-lg font-bold text-neutral-950">8. Cơ chế tiếp nhận và giải quyết khiếu nại</h3>
                <div className="mt-4 space-y-4">
                  <p>
                    Tại website <a href="https://forhershop.vn/" target="_blank" rel="noreferrer" className="font-semibold text-[#b31f29] underline underline-offset-4">forhershop.vn</a>, việc bảo vệ thông tin cá nhân của bạn là rất quan trọng. Chúng tôi cam kết không chia sẻ, bán hoặc cho thuê thông tin cá nhân cho bất kỳ người nào khác và chỉ sử dụng thông tin trong các trường hợp sau:
                  </p>
                  <PolicyList items={complaintPurposes} />
                  <p>
                    Nếu có thắc mắc hoặc góp ý liên quan đến chính sách bảo mật, hoặc phát hiện thông tin cá nhân bị sử dụng sai mục đích hay phạm vi đã thông báo, vui lòng liên hệ hotline <a href="tel:02866561826" className="font-semibold text-[#b31f29] underline underline-offset-4">028 6656 1826</a> (Miễn phí) hoặc email <a href="mailto:admin@forherstore.vn" className="font-semibold text-[#b31f29] underline underline-offset-4">admin@forherstore.vn</a>.
                  </p>
                </div>
              </section>
            </div>
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
