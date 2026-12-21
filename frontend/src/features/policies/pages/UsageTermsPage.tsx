import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PolicySidebar } from "@/features/policies/components/PolicySidebar";

const customerRules = [
  "Khách hàng phải đủ 18 tuổi hoặc truy cập dưới sự giám sát của cha mẹ hay người giám hộ hợp pháp; đồng thời có đầy đủ năng lực hành vi dân sự để thực hiện giao dịch theo pháp luật Việt Nam.",
  "CÔNG TY TNHH SX TM FOR HER FASHION có quyền yêu cầu bổ sung thông tin khi xác nhận đơn hàng nhằm bảo đảm việc liên lạc và xử lý đơn hàng chính xác.",
  "Nghiêm cấm sử dụng website cho mục đích thương mại hoặc nhân danh bên thứ ba khi chưa được công ty cho phép bằng văn bản.",
  "Nếu có cơ sở xác định thông tin khách hàng không chính xác, sai lệch hoặc không đầy đủ, công ty có quyền từ chối, tạm ngừng hoặc xóa tài khoản.",
  "Công ty có thể chấm dứt quyền sử dụng đối với hành vi lừa đảo, giả mạo, gây rối loạn thị trường hoặc vi phạm pháp luật. Điểm thưởng và quyền lợi liên quan sẽ chấm dứt theo.",
  "Khách hàng có quyền ngừng sử dụng dịch vụ, yêu cầu xóa tài khoản hoặc dữ liệu cá nhân. Phản hồi và hoàn tiền, nếu có, được xử lý trong vòng 3 ngày kể từ khi nhận yêu cầu.",
];

const complaintSteps = [
  { title: "Tiếp nhận và phân loại thông tin", detail: "Ghi nhận tình trạng sản phẩm, mã đơn hàng, xác nhận đơn hàng hoặc hóa đơn; thu thập biên lai, hình ảnh, video và phân loại mức độ nghiêm trọng." },
  { title: "Xác thực và tìm nguyên nhân", detail: "Bộ phận liên quan kiểm tra hàng hóa và xác định lỗi phát sinh từ nhà sản xuất, đơn vị vận chuyển hay người mua." },
  { title: "Đề xuất giải pháp khắc phục", detail: "Đưa ra phương án phù hợp như đổi sản phẩm, hoàn tiền, sửa chữa miễn phí hoặc bồi thường theo chính sách và thỏa thuận." },
  { title: "Thống nhất với khách hàng", detail: "Trình bày phương án, tiếp nhận phản hồi và xác nhận sự đồng thuận bằng văn bản hoặc tin nhắn chính thức." },
  { title: "Theo dõi sau khiếu nại", detail: "Thực hiện đổi trả hoặc hoàn tiền và liên hệ lại sau 3–7 ngày để xác nhận kết quả xử lý." },
];

export function UsageTermsPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#usage-terms-main" className="skip-link">Đi đến nội dung chính</a>
      <HomeHeader breadcrumb="Điều khoản sử dụng" />

      <main id="usage-terms-main" className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-16">
        <header className="border-b border-neutral-200 pb-8 text-center">
          <h1 className="text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl">Điều khoản sử dụng</h1>
        </header>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          <PolicySidebar currentPath="/policies/usage-terms" />

          <article className="policy-page-content min-w-0 space-y-10 text-[0.95rem] leading-7 text-neutral-700 sm:text-base sm:leading-8">
            <section aria-labelledby="usage-introduction">
              <h2 id="usage-introduction" className="sr-only">Giới thiệu điều khoản sử dụng</h2>
              <div className="space-y-4">
                <p>Khi truy cập <a href="https://forhershop.vn/" target="_blank" rel="noreferrer" className="font-semibold text-[#b31f29] underline underline-offset-4">forhershop.vn</a> với tư cách khách viếng thăm hoặc thành viên, Quý khách vui lòng đọc kỹ Điều khoản sử dụng và các chính sách liên quan để bảo đảm quyền lợi người tiêu dùng.</p>
                <p>Khách hàng có quyền nhận thông tin đầy đủ về hàng hóa, lựa chọn phương thức thanh toán và giao hàng, được bảo vệ dữ liệu cá nhân và được tiếp nhận, giải quyết phản ánh hoặc khiếu nại theo quy định.</p>
                <p>CÔNG TY TNHH SX TM FOR HER FASHION bảo đảm vận hành nền tảng an toàn, ổn định; công khai hàng hóa, giá bán, chính sách khuyến mại, điều kiện giao dịch và tiêu chuẩn dịch vụ theo pháp luật.</p>
                <p>Công ty có thể sửa đổi điều khoản vào bất kỳ thời điểm nào. Thay đổi có hiệu lực ngay khi được đăng trên website. Việc tiếp tục sử dụng website đồng nghĩa Quý khách chấp nhận nội dung sửa đổi.</p>
                <p>Công ty không chịu trách nhiệm đối với chất lượng đường truyền Internet ảnh hưởng đến tốc độ truy cập.</p>
              </div>
            </section>

            <section aria-labelledby="usage-section-1">
              <h2 id="usage-section-1" className="text-lg font-bold uppercase text-neutral-950">I. Quy định và hướng dẫn liên quan đến khách hàng</h2>
              <div className="mt-4 space-y-4">
                {customerRules.map((rule) => <p key={rule}>{rule}</p>)}
              </div>
            </section>

            <section aria-labelledby="usage-section-2">
              <h2 id="usage-section-2" className="text-lg font-bold uppercase text-neutral-950">II. Chấp nhận đơn hàng, giá cả và điều khoản bất khả kháng</h2>
              <div className="mt-4 space-y-4">
                <p>Công ty thu phí dịch vụ theo chính sách giá đã công khai và luôn nỗ lực bảo đảm thông tin trên website chính xác.</p>
                <p>Khi xảy ra sai sót, công ty sẽ liên hệ hướng dẫn hoặc thông báo hủy đơn và hoàn trả tiền đối với đơn đã thanh toán nhưng bị hủy.</p>
                <p>Công ty không chịu trách nhiệm nếu giao dịch bị ảnh hưởng bởi sự kiện bất khả kháng như thiên tai, dịch bệnh, hỏa hoạn, chiến tranh, hành động của bên thứ ba, sự cố kỹ thuật, gián đoạn điện, viễn thông, Internet hoặc thiếu hụt sản phẩm và phương tiện vận chuyển.</p>
              </div>
            </section>

            <section aria-labelledby="usage-section-3">
              <h2 id="usage-section-3" className="text-lg font-bold uppercase text-neutral-950">III. Thay đổi, hủy bỏ giao dịch và khiếu nại</h2>
              <div className="mt-4 space-y-4">
                <p>Khách hàng phải cung cấp thông tin đầy đủ, chính xác. Công ty có quyền từ chối giao dịch nếu thông tin sai và khách hàng có quyền yêu cầu hủy qua hotline <a href="tel:02866561826" className="font-semibold text-[#b31f29] underline underline-offset-4">028 6656 1826</a> hoặc email <a href="mailto:admin@forherstore.vn" className="font-semibold text-[#b31f29] underline underline-offset-4">admin@forherstore.vn</a>.</p>
                <p>Phản hồi ban đầu đối với vấn đề phổ biến thường được thực hiện trong 2–4 giờ làm việc. Thời gian giải quyết dự kiến từ 3–7 ngày tùy mức độ phức tạp.</p>
              </div>
              <ol className="mt-6 space-y-5">
                {complaintSteps.map((step, index) => (
                  <li key={step.title} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
                    <span className="font-bold text-neutral-950">Bước {index + 1}:</span>
                    <span><strong className="font-bold text-neutral-950">{step.title}.</strong> {step.detail}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section aria-labelledby="usage-section-4">
              <h2 id="usage-section-4" className="text-lg font-bold uppercase text-neutral-950">IV. Quảng cáo và thông báo</h2>
              <div className="mt-4 space-y-4">
                <p>Công ty tuân thủ các quy định hiện hành về quảng cáo trên website.</p>
                <p>Mọi thông báo liên quan đến việc mua hàng sẽ được gửi đến khách hàng qua email, tin nhắn hoặc điện thoại.</p>
              </div>
            </section>

            <section aria-labelledby="usage-section-5">
              <h2 id="usage-section-5" className="text-lg font-bold uppercase text-neutral-950">V. Thương hiệu và bản quyền sở hữu trí tuệ</h2>
              <div className="mt-4 space-y-4">
                <p>Mọi nội dung, logo, biểu tượng, văn bản, đồ họa, phần mềm, hình ảnh, video, âm thanh và mã nguồn trên website là tài sản của CÔNG TY TNHH SX TM FOR HER FASHION hoặc bên cấp phép và được pháp luật bảo vệ.</p>
                <p>Không được sử dụng tài liệu trên website cho mục đích thương mại nếu chưa được cho phép. Các bản sao tạo ra trái chính sách phải được hoàn trả hoặc hủy bỏ.</p>
              </div>
            </section>

            <section aria-labelledby="usage-section-6">
              <h2 id="usage-section-6" className="text-lg font-bold uppercase text-neutral-950">VI. Giải quyết tranh chấp</h2>
              <p className="mt-4">Khiếu nại hoặc tranh chấp phát sinh từ giao dịch hoặc Điều khoản sử dụng được giải quyết bằng thương lượng, hòa giải, trọng tài và/hoặc Tòa án theo pháp luật hiện hành.</p>
            </section>

            <section aria-labelledby="usage-section-7">
              <h2 id="usage-section-7" className="text-lg font-bold uppercase text-neutral-950">VII. Luật pháp và thẩm quyền tại Việt Nam</h2>
              <div className="mt-4 space-y-4">
                <p>Công ty tuân thủ pháp luật, giám sát và ngăn chặn hành vi vi phạm, đồng thời phối hợp cung cấp thông tin theo yêu cầu của cơ quan nhà nước có thẩm quyền.</p>
                <p>Điều khoản được điều chỉnh theo pháp luật Việt Nam. Tranh chấp có thể được gửi đến công ty hoặc Tòa án có thẩm quyền tại Việt Nam.</p>
              </div>
            </section>

            <section aria-labelledby="usage-section-8">
              <h2 id="usage-section-8" className="text-lg font-bold uppercase text-neutral-950">VIII. Ngoại lệ</h2>
              <p className="mt-4">Nếu một điều khoản bị xác định là trái luật, không hợp pháp hoặc không có hiệu lực, điều khoản đó sẽ bị loại trừ trong phạm vi cần thiết; các điều khoản còn lại vẫn giữ nguyên hiệu lực.</p>
            </section>
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
