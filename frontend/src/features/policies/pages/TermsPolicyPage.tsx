import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PolicySidebar } from "@/features/policies/components/PolicySidebar";

const customerRules = [
  "Khách hàng phải đủ 18 tuổi hoặc truy cập dưới sự giám sát của cha mẹ hay người giám hộ hợp pháp; đồng thời có đầy đủ năng lực hành vi dân sự để thực hiện giao dịch theo pháp luật Việt Nam.",
  "FOR HER Shop có quyền yêu cầu bổ sung thông tin khi xác nhận đơn hàng để bảo đảm mọi liên lạc liên quan được xử lý chính xác.",
  "Nghiêm cấm sử dụng bất kỳ phần nào của website cho mục đích thương mại hoặc nhân danh bên thứ ba nếu chưa được FOR HER Shop cho phép bằng văn bản. Tài khoản vi phạm có thể bị hủy mà không cần báo trước.",
];

const orderTerms = [
  "Trong trường hợp xảy ra sai sót, FOR HER Shop sẽ liên hệ để hướng dẫn hoặc thông báo hủy đơn. Chúng tôi có quyền từ chối hoặc hủy bất kỳ đơn hàng nào, dù đơn hàng chưa hoặc đã được xác nhận hay thanh toán. Nếu khách hàng đã thanh toán nhưng chưa nhận sản phẩm, FOR HER Shop có trách nhiệm hoàn lại khoản tiền tương ứng.",
  "FOR HER Shop không chịu trách nhiệm nếu quy trình mua hàng bị ảnh hưởng bởi sự kiện bất khả kháng như tai nạn, thiên tai, hành động của bên thứ ba, tin tặc, nhà cung cấp, cơ quan nhà nước, bạo loạn, chiến tranh, tình trạng khẩn cấp, khủng bố, dịch bệnh, hỏa hoạn, bão lụt, sự cố kỹ thuật, gián đoạn điện, viễn thông, Internet hoặc thiếu hụt sản phẩm, vật liệu, thiết bị và phương tiện vận chuyển.",
];

function NumberedRules({ items }: { items: string[] }) {
  return (
    <ol className="mt-4 space-y-4">
      {items.map((item, index) => (
        <li key={item} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2">
          <span className="font-bold text-neutral-950">{index + 1}.</span>
          <span>{item}</span>
        </li>
      ))}
    </ol>
  );
}

export function TermsPolicyPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#terms-main" className="skip-link">Đi đến nội dung chính</a>
      <HomeHeader breadcrumb="Thông tin điều khoản giao dịch chung" />

      <main id="terms-main" className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-16">
        <header className="border-b border-neutral-200 pb-8 text-center">
          <h1 className="text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl">Thông tin điều khoản giao dịch chung</h1>
        </header>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          <PolicySidebar currentPath="/policies/terms" />

          <article className="policy-page-content min-w-0 space-y-10 text-[0.95rem] leading-7 text-neutral-700 sm:text-base sm:leading-8">
            <section aria-labelledby="terms-introduction">
              <h2 id="terms-introduction" className="sr-only">Giới thiệu điều khoản</h2>
              <div className="space-y-4">
                <p>Khi truy cập <strong className="font-bold text-neutral-950">forhershop.vn</strong> với tư cách khách ghé thăm hoặc thành viên đã đăng ký, Quý khách vui lòng đọc kỹ Điều khoản sử dụng của FOR HER Shop.</p>
                <p>FOR HER Shop có quyền thay đổi, chỉnh sửa, bổ sung hoặc lược bỏ nội dung điều khoản vào bất kỳ thời điểm nào. Thay đổi có hiệu lực ngay khi được đăng trên website mà không cần thông báo trước. Việc tiếp tục sử dụng website sau thời điểm đăng thay đổi đồng nghĩa Quý khách chấp nhận nội dung sửa đổi.</p>
                <p>FOR HER Shop không chịu trách nhiệm đối với chất lượng đường truyền Internet ảnh hưởng đến tốc độ truy cập website.</p>
              </div>
            </section>

            <section aria-labelledby="terms-section-1">
              <h2 id="terms-section-1" className="text-lg font-bold uppercase text-neutral-950">I. Quy định và hướng dẫn liên quan đến khách hàng</h2>
              <NumberedRules items={customerRules} />
            </section>

            <section aria-labelledby="terms-section-2">
              <h2 id="terms-section-2" className="text-lg font-bold uppercase text-neutral-950">II. Chấp nhận đơn hàng, giá cả và điều khoản bất khả kháng</h2>
              <p className="mt-4">FOR HER Shop luôn nỗ lực bảo đảm thông tin và tài liệu trên website chính xác. Tuy nhiên, trong phạm vi pháp luật cho phép, chúng tôi không cam kết mọi nội dung luôn hoàn thiện, mới nhất hoặc phù hợp với mọi mục đích cụ thể.</p>
              <NumberedRules items={orderTerms} />
            </section>

            <section aria-labelledby="terms-section-3">
              <h2 id="terms-section-3" className="text-lg font-bold uppercase text-neutral-950">III. Thay đổi hoặc hủy bỏ giao dịch</h2>
              <div className="mt-4 space-y-4">
                <p>Khách hàng có trách nhiệm cung cấp thông tin đầy đủ và chính xác khi giao dịch tại <strong className="font-bold text-neutral-950">forhershop.vn</strong>. Nếu thông tin không chính xác, FOR HER Shop có quyền từ chối thực hiện giao dịch.</p>
                <p>Khách hàng có thể đơn phương chấm dứt giao dịch bằng cách thông báo qua hotline <a href="tel:02866561826" className="font-semibold text-[#b31f29] underline underline-offset-4">028 6656 1826</a> hoặc email <a href="mailto:admin@forherstore.vn" className="font-semibold text-[#b31f29] underline underline-offset-4">admin@forherstore.vn</a>.</p>
                <p>Khi khiếu nại về sản phẩm, Quý khách vui lòng cung cấp thông tin chi tiết về tình trạng sản phẩm cùng mã đơn hàng, xác nhận đơn hàng hoặc hóa đơn mua hàng.</p>
              </div>
            </section>

            <section aria-labelledby="terms-section-4">
              <h2 id="terms-section-4" className="text-lg font-bold uppercase text-neutral-950">IV. Quảng cáo trên trang</h2>
              <p className="mt-4">FOR HER Shop tuân thủ các quy định hiện hành về hoạt động quảng cáo trên website.</p>
            </section>

            <section aria-labelledby="terms-section-5">
              <h2 id="terms-section-5" className="text-lg font-bold uppercase text-neutral-950">V. Thông báo</h2>
              <p className="mt-4">Mọi thông báo liên quan đến việc mua hàng sẽ được gửi đến khách hàng bằng email, tin nhắn hoặc điện thoại.</p>
            </section>

            <section aria-labelledby="terms-section-6">
              <h2 id="terms-section-6" className="text-lg font-bold uppercase text-neutral-950">VI. Thương hiệu và bản quyền sở hữu trí tuệ</h2>
              <div className="mt-4 space-y-4">
                <p>Mọi quyền sở hữu trí tuệ, nội dung, logo, biểu tượng thiết kế, văn bản, đồ họa, phần mềm, hình ảnh, video, âm nhạc, âm thanh và mã nguồn trên website là tài sản của FOR HER Shop hoặc bên cấp phép. Nội dung được bảo vệ theo pháp luật Việt Nam và các công ước quốc tế.</p>
                <p>Quý khách không được sử dụng tài liệu trên <strong className="font-bold text-neutral-950">forhershop.vn</strong> cho mục đích thương mại nếu chưa được cho phép. Nếu in, sao chép hoặc tải nội dung trái với chính sách, Quý khách phải hoàn trả hoặc hủy bỏ các bản sao đã tạo.</p>
              </div>
            </section>

            <section aria-labelledby="terms-section-7">
              <h2 id="terms-section-7" className="text-lg font-bold uppercase text-neutral-950">VII. Giải quyết tranh chấp</h2>
              <p className="mt-4">Khiếu nại hoặc tranh chấp phát sinh từ giao dịch tại FOR HER Shop hoặc từ Điều khoản sử dụng này sẽ được giải quyết bằng thương lượng, hòa giải, trọng tài và/hoặc Tòa án theo pháp luật hiện hành.</p>
            </section>

            <section aria-labelledby="terms-section-8">
              <h2 id="terms-section-8" className="text-lg font-bold uppercase text-neutral-950">VIII. Luật pháp và thẩm quyền tại Việt Nam</h2>
              <p className="mt-4">Điều khoản sử dụng được điều chỉnh và giải thích theo pháp luật Việt Nam. Nếu phát sinh tranh chấp, Quý khách có quyền gửi khiếu nại cho FOR HER Shop hoặc khởi kiện tại Tòa án có thẩm quyền ở Việt Nam.</p>
            </section>

            <section aria-labelledby="terms-section-9">
              <h2 id="terms-section-9" className="text-lg font-bold uppercase text-neutral-950">IX. Ngoại lệ</h2>
              <p className="mt-4">Nếu một điều khoản bị xác định là trái luật, không hợp pháp hoặc không có hiệu lực tại một khu vực tài phán, điều khoản đó sẽ bị loại trừ trong phạm vi cần thiết. Các điều khoản còn lại vẫn giữ nguyên hiệu lực.</p>
            </section>
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
