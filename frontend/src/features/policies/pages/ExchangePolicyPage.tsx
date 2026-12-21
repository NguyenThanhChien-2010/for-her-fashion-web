import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PolicySidebar } from "@/features/policies/components/PolicySidebar";

const exchangeConditions = [
  "Sản phẩm bị rách bao bì hoặc hư hỏng trong quá trình vận chuyển.",
  "Sản phẩm bị giao sai hoặc thiếu so với đơn đặt hàng.",
  "Sản phẩm bị chuyển nhầm mẫu hoặc nhầm màu so với đơn đặt hàng.",
];

const validReturnConditions = [
  "Sản phẩm còn nguyên tình trạng ban đầu khi nhận hàng và chưa qua chỉnh sửa.",
  "Sản phẩm không bị lỗi hình thức như rách, ố, có mùi hoặc các hư hại khác.",
  "Mỗi đơn hàng chỉ có thể yêu cầu trả hàng tối đa 01 lần.",
];

const invalidReturnConditions = [
  "Sản phẩm hoàn trả không đúng hoặc không đủ so với thông tin đã cung cấp.",
  "Không có hóa đơn mua hàng.",
  "Nhãn mác không còn nguyên vẹn; phụ kiện sản phẩm không còn đầy đủ hoặc bị hư hại do đã qua sử dụng.",
];

const returnSteps = [
  "Quý khách vui lòng thông báo cho forhershop.vn trong vòng 7 ngày, không tính các ngày lễ theo quy định, kể từ thời điểm nhận hàng. Chúng tôi có quyền từ chối hỗ trợ khiếu nại nếu Quý khách thông báo sau thời hạn này.",
  "Liên hệ qua hotline trên website forhershop.vn hoặc hệ thống fanpage để được bộ phận chăm sóc khách hàng hỗ trợ.",
  "Sau 7 ngày kể từ ngày đơn hàng được xác nhận hoàn trả, nếu forhershop.vn chưa nhận được hàng hóa hoàn về, chúng tôi sẽ từ chối giải quyết khiếu nại và xem như khách hàng không còn nhu cầu hoàn trả đối với đơn hàng.",
  "Khi nhận được đơn hàng hoàn trả, forhershop.vn sẽ kiểm tra để bảo đảm đơn hàng thỏa mãn các điều kiện tại mục 2.1.",
  "Nếu đơn hàng hoàn về hợp lệ, forhershop.vn sẽ tiến hành đóng gói đơn hàng đổi.",
  "Nếu đơn hàng hoàn về không hợp lệ, forhershop.vn sẽ liên hệ với Quý khách để đề xuất hướng giải quyết tiếp theo.",
];

const otherConditions = [
  "Các sản phẩm thuộc danh mục giảm giá đặc biệt hoặc được nhà sản xuất quy định không đổi trả sẽ không được áp dụng chính sách này. FOR HER sẽ thông tin và thống nhất rõ với khách hàng trước khi xác nhận đơn hàng.",
  "Sản phẩm đổi phải có giá trị bằng hoặc cao hơn sản phẩm ban đầu. Khách hàng thanh toán phần chênh lệch nếu sản phẩm mới có giá trị cao hơn; FOR HER không hoàn lại phần tiền thừa nếu sản phẩm mới có giá trị thấp hơn.",
  "Chúng tôi chỉ giao hàng cho đúng người nhận mà Quý khách đã đăng ký khi mua hàng. Nếu người nhận thay đổi không rõ ràng trong quá trình giao hàng, chúng tôi có quyền từ chối giao và yêu cầu Quý khách nhận hàng tại địa điểm bán hàng của FOR HER.",
  "Trong trường hợp bất khả kháng như thiên tai, lũ lụt, hỏng hóc cầu phà hoặc các sự kiện ngoài khả năng kiểm soát, chúng tôi không chịu trách nhiệm bồi thường thiệt hại phát sinh do giao hàng không đúng thời gian hoặc không thể vận chuyển đến địa điểm đã thỏa thuận.",
];

function BulletList({ items, showBullets = false }: { items: string[]; showBullets?: boolean }) {
  if (showBullets) {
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

  return (
    <div className="mt-4 space-y-3">
      {items.map((item) => (
        <p key={item}>{item}</p>
      ))}
    </div>
  );
}

function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="mt-4 space-y-4">
      {items.map((item, index) => (
        <li key={item} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2">
          <span className="font-bold text-neutral-950">Bước {index + 1}:</span>
          <span>{item}</span>
        </li>
      ))}
    </ol>
  );
}

export function ExchangePolicyPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#exchange-main" className="skip-link">Đi đến nội dung chính</a>
      <HomeHeader breadcrumb="Chính sách đổi trả hàng" />

      <main id="exchange-main" className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-16">
        <header className="border-b border-neutral-200 pb-8 text-center">
          <h1 className="text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl">
            Chính sách đổi trả hàng
          </h1>
        </header>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          <PolicySidebar currentPath="/policies/exchange" />

          <article className="policy-page-content min-w-0 space-y-10 text-[0.95rem] leading-7 text-neutral-700 sm:text-base sm:leading-8">
            <section aria-labelledby="exchange-section-1">
              <h2 id="exchange-section-1" className="text-lg font-bold text-neutral-950">1. Điều kiện đổi hàng</h2>
              <p className="mt-4">Sau khi nhận hàng và thanh toán cho đơn vị vận chuyển, Quý khách có quyền yêu cầu đổi hàng khi mở kiện và phát hiện một trong các lỗi sau:</p>
              <BulletList items={exchangeConditions} showBullets />
            </section>

            <section aria-labelledby="exchange-section-2">
              <h2 id="exchange-section-2" className="text-lg font-bold text-neutral-950">2. Đơn hàng trả về hợp lệ</h2>
              <p className="mt-4">Phương án đổi hoặc hoàn trả sẽ được xác định theo từng trường hợp. Quý khách vui lòng cung cấp đầy đủ, chính xác thông tin để <strong className="font-bold text-neutral-950">forhershop.vn</strong> hỗ trợ trong thời gian ngắn nhất.</p>

              <h3 className="mt-6 font-bold text-neutral-950">2.1. Tình trạng đơn hàng hoàn về</h3>
              <BulletList items={validReturnConditions} />

              <h3 className="mt-7 font-bold text-neutral-950">2.2. Đơn hàng trả về không hợp lệ nếu</h3>
              <BulletList items={invalidReturnConditions} />
            </section>

            <section aria-labelledby="exchange-section-3">
              <h2 id="exchange-section-3" className="text-lg font-bold text-neutral-950">3. Cách thức trả hàng</h2>
              <NumberedList items={returnSteps} />
            </section>

            <section aria-labelledby="exchange-section-4">
              <h2 id="exchange-section-4" className="text-lg font-bold text-neutral-950">4. Các điều kiện khác</h2>
              <NumberedList items={otherConditions} />
            </section>
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
