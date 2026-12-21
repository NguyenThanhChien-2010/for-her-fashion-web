import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PolicySidebar } from "@/features/policies/components/PolicySidebar";

const carrierObligations = [
  "Bảo đảm vận chuyển tài sản đầy đủ, an toàn đến địa điểm đã định và đúng thời hạn.",
  "Giao tài sản cho người có quyền nhận.",
  "Chịu chi phí liên quan đến việc chuyên chở tài sản, trừ trường hợp có thỏa thuận khác.",
  "Mua bảo hiểm trách nhiệm dân sự theo quy định của pháp luật.",
  "Bồi thường thiệt hại cho bên thuê vận chuyển khi để mất hoặc làm hư hỏng tài sản, trừ trường hợp có thỏa thuận khác hoặc pháp luật có quy định khác.",
];

const carrierRights = [
  "Kiểm tra tính xác thực của tài sản, vận đơn hoặc chứng từ vận chuyển tương đương.",
  "Từ chối vận chuyển tài sản không đúng với loại tài sản đã thỏa thuận trong hợp đồng.",
  "Yêu cầu bên thuê vận chuyển thanh toán đầy đủ cước phí đúng thời hạn.",
  "Từ chối vận chuyển tài sản cấm giao dịch hoặc tài sản có tính chất nguy hiểm, độc hại nếu không bảo đảm điều kiện vận chuyển an toàn.",
];

const customerObligations = [
  "Thanh toán đầy đủ cước phí vận chuyển theo đúng thời hạn và phương thức đã thỏa thuận.",
  "Cung cấp thông tin cần thiết liên quan đến tài sản vận chuyển để bảo đảm an toàn.",
  "Trông coi tài sản trên đường vận chuyển nếu có thỏa thuận. Nếu bên thuê vận chuyển trực tiếp trông coi mà tài sản bị mất hoặc hư hỏng thì không được bồi thường.",
];

const customerRights = [
  "Yêu cầu bên vận chuyển chuyên chở tài sản đến đúng địa điểm và thời điểm đã thỏa thuận.",
  "Trực tiếp hoặc chỉ định người thứ ba nhận lại tài sản đã thuê vận chuyển.",
];

const compensationResponsibilities = [
  "Bên vận chuyển phải bồi thường thiệt hại cho bên thuê vận chuyển nếu để tài sản bị mất hoặc hư hỏng.",
  "Bên thuê vận chuyển phải bồi thường cho bên vận chuyển và người thứ ba đối với thiệt hại do tài sản có tính chất nguy hiểm, độc hại mà không được đóng gói hoặc bảo đảm an toàn.",
  "Trong trường hợp bất khả kháng làm tài sản bị mất, hư hỏng hoặc hủy hoại trong quá trình vận chuyển, bên vận chuyển không phải bồi thường, trừ khi có thỏa thuận khác hoặc pháp luật có quy định khác.",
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

export function ShippingPolicyPage() {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#shipping-main" className="skip-link">Đi đến nội dung chính</a>
      <HomeHeader breadcrumb="Chính sách giao nhận, vận chuyển" />

      <main id="shipping-main" className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-16">
        <header className="border-b border-neutral-200 pb-8 text-center">
          <h1 className="text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl">
            Chính sách giao nhận, vận chuyển
          </h1>
        </header>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          <PolicySidebar currentPath="/policies/shipping" />

          <article className="policy-page-content min-w-0 space-y-10 text-[0.95rem] leading-7 text-neutral-700 sm:text-base sm:leading-8">
            <section aria-labelledby="shipping-section-1">
              <h2 id="shipping-section-1" className="text-lg font-bold text-neutral-950">1. Chính sách vận chuyển</h2>
              <div className="mt-4 space-y-4">
                <p>CÔNG TY TNHH SX TM FOR HER FASHION luôn hướng đến việc cung cấp dịch vụ vận chuyển tốt nhất với mức phí cạnh tranh cho mọi đơn hàng. Chúng tôi hỗ trợ giao hàng toàn quốc đối với khách mua qua website, fanpage hoặc điện thoại; không áp dụng cho khách mua trực tiếp tại cửa hàng.</p>
                <p>Đơn hàng được chuyển đến địa chỉ khách hàng cung cấp thông qua đơn vị vận chuyển trung gian.</p>
              </div>

              <h3 className="mt-7 font-bold text-neutral-950">1.1. Phí giao hàng</h3>
              <div className="mt-3 space-y-3">
                <p>FOR HER áp dụng mức phí theo thỏa thuận với đối tác chịu trách nhiệm vận chuyển và giao nhận cho các đơn hàng đặt thành công.</p>
                <p>Đối với khách hàng ở tỉnh, thành phố có cửa hàng của công ty, chúng tôi sẽ tiến hành giao hàng tận nơi.</p>
                <p className="w-fit max-w-full rounded-bl-[18px] rounded-tr-[18px] border-l-2 border-[#b31f29] bg-[#fff7f7] px-5 py-4 font-bold text-neutral-950">Phí vận chuyển dao động từ 25.000₫ đến 30.000₫ tùy khu vực.</p>
              </div>

              <h3 className="mt-7 font-bold text-neutral-950">1.2. Thời gian giao hàng</h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-bl-[18px] rounded-tr-[18px] border border-neutral-200 p-5">
                  <h4 className="font-bold text-neutral-950">Nội và ngoại thành TP.HCM</h4>
                  <p className="mt-2">Dự kiến 2–3 ngày sau khi đặt hàng.</p>
                </div>
                <div className="rounded-bl-[18px] rounded-tr-[18px] border border-neutral-200 p-5">
                  <h4 className="font-bold text-neutral-950">Các tỉnh, thành phố khác</h4>
                  <p className="mt-2">Khoảng 3–5 ngày tại khu vực trung tâm; 3–7 ngày tại ngoại thành, huyện, xã và thị trấn.</p>
                </div>
              </div>
              <div className="mt-4 space-y-4">
                <p>Thời gian vận chuyển thông thường ít nhất 3–5 ngày làm việc, không tính thứ Bảy, Chủ nhật và ngày lễ, Tết.</p>
                <p>Đơn hàng được giao tối đa 2 lần. Nếu lần đầu không thành công, nhân viên sẽ liên hệ để sắp xếp lần giao thứ hai. Chúng tôi sẽ cố gắng liên hệ trong 2 ngày làm việc tiếp theo qua tin nhắn hoặc cuộc gọi. Nếu vẫn không thể liên lạc hoặc không nhận được phản hồi, đơn hàng sẽ không còn hiệu lực.</p>
              </div>
            </section>

            <section aria-labelledby="shipping-section-2">
              <h2 id="shipping-section-2" className="text-lg font-bold text-neutral-950">2. Kiểm tra hàng</h2>
              <div className="mt-4 space-y-4">
                <p>Khách hàng khi nhận hàng chỉ được kiểm tra sản phẩm và không bóc tem.</p>
                <p>Để kiểm tra thông tin hoặc tình trạng đơn hàng, Quý khách vui lòng liên hệ bộ phận Chăm sóc khách hàng.</p>
                <p>Khi hàng được giao, Quý khách vui lòng hoàn tất thanh toán và ký xác nhận với nhân viên giao hàng, sau đó kiểm tra sản phẩm. Nếu phát hiện lỗi hoặc khiếm khuyết, vui lòng giữ lại biên lai vận chuyển để đối chiếu.</p>
              </div>
            </section>

            <section aria-labelledby="shipping-section-3">
              <h2 id="shipping-section-3" className="text-lg font-bold text-neutral-950">3. Phân định trách nhiệm trong quá trình giao nhận</h2>

              <h3 className="mt-6 font-bold text-neutral-950">Nghĩa vụ của bên vận chuyển</h3>
              <BulletList items={carrierObligations} />

              <h3 className="mt-7 font-bold text-neutral-950">Quyền của bên vận chuyển</h3>
              <BulletList items={carrierRights} />

              <h3 className="mt-7 font-bold text-neutral-950">Nghĩa vụ của bên thuê vận chuyển</h3>
              <BulletList items={customerObligations} />

              <h3 className="mt-7 font-bold text-neutral-950">Quyền của bên thuê vận chuyển</h3>
              <BulletList items={customerRights} />

              <h3 className="mt-7 font-bold text-neutral-950">Trách nhiệm bồi thường thiệt hại</h3>
              <BulletList items={compensationResponsibilities} />
            </section>
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
