import { useQuery } from "@tanstack/react-query";
import { httpClient } from "@/shared/api/httpClient";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PolicySidebar } from "@/features/policies/components/PolicySidebar";

function RuleList({ items }: { items: string[] }) {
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

interface PublicPolicy {
  version: number;
  tiers: { displayName?: string; tier: string; threshold: number; regularDiscountPercent: number; birthdayDiscountPercent: number }[];
  inactivityDowngradeEnabled: boolean; inactivityDowngradeMonths: number;
  birthdayWindowDaysBefore: number; birthdayWindowDaysAfter: number;
  unrankedBirthdayThreshold: number; unrankedBirthdayDiscountPercent: number;
}
export function BenefitsPolicyPage() {
  const policy = useQuery({ queryKey: ["public", "membership-policy"], queryFn: async () => (await httpClient.get<{ data: PublicPolicy }>("/membership-policy")).data.data, staleTime: 0, refetchInterval: 30000 });
  const data = policy.data;
  const labels: Record<string, string> = { LOYAL: "KH Thân thiết", VIP: "KH VIP", SUPER_VIP: "KH Super VIP" };
  const membershipTiers = data?.tiers.map((tier) => ({ name: tier.displayName ?? labels[tier.tier] ?? tier.tier, spending: `${tier.threshold.toLocaleString("vi-VN")}₫`, discount: `${tier.regularDiscountPercent}%`, birthday: `${tier.birthdayDiscountPercent}%` })) ?? [];
  const membershipRules = [
    "Áp dụng tích điểm đối với hóa đơn mua hàng offline và online.",
    "Không áp dụng đối với đơn hàng qua các sàn thương mại điện tử như Shopee, Lazada và các nền tảng tương tự.",
    ...(data?.inactivityDowngradeEnabled ? [`Trong vòng ${data.inactivityDowngradeMonths} tháng, nếu không phát sinh thêm doanh số mới, hạng khách hàng sẽ tự động được cập nhật xuống một bậc so với hạng ban đầu.`] : []),
  ];
  const birthdayRules = data ? [
    `Khách hàng chưa có hạng được giảm ${data.unrankedBirthdayDiscountPercent}% khi có doanh số tích điểm từ ${data.unrankedBirthdayThreshold.toLocaleString("vi-VN")}₫. Khách hàng có hạng áp dụng mức ưu đãi sinh nhật theo bảng trên.`,
    "Ưu đãi sử dụng một lần đối với sản phẩm nguyên giá và không giới hạn số lượng.",
    "Không áp dụng đồng thời với các voucher hoặc chương trình khuyến mãi khác.",
    `Ưu đãi chỉ áp dụng trong tháng sinh nhật, từ ${data.birthdayWindowDaysBefore} ngày trước đến ${data.birthdayWindowDaysAfter} ngày sau ngày sinh nhật.`,
  ] : [];
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#benefits-main" className="skip-link">Đi đến nội dung chính</a>
      <HomeHeader breadcrumb="Chính sách ưu đãi" />

      <main id="benefits-main" className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-16">
        <header className="border-b border-neutral-200 pb-8 text-center">
          <h1 className="text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl">
            Chính sách ưu đãi
          </h1>
        </header>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-14">
          <PolicySidebar currentPath="/policies/benefits" />

          <article className="policy-page-content min-w-0 space-y-10 text-[0.95rem] leading-7 text-neutral-700 sm:text-base sm:leading-8">
            <section aria-labelledby="benefits-membership-title">
              <h2 id="benefits-membership-title" className="text-xl font-bold uppercase text-neutral-950">Chính sách tích điểm thành viên</h2>
              <p className="mt-4">
                Khi mua sắm tại hệ thống cửa hàng FOR HER, khách hàng chỉ cần cung cấp số điện thoại để trở thành thành viên và tham gia chương trình tích điểm. Nhằm tri ân khách hàng, mỗi hạng thành viên được hưởng mức ưu đãi tương ứng với doanh số tích lũy như sau:
              </p>

              <div className="mt-7 overflow-x-auto rounded-bl-[24px] rounded-tr-[24px] border border-neutral-300">
                <table className="w-full min-w-[620px] border-collapse text-center">
                  <caption className="sr-only">Mức tích lũy và ưu đãi theo hạng thành viên</caption>
                  <thead className="bg-neutral-950 text-white">
                    <tr>
                      <th scope="col" className="border-r border-white/20 px-4 py-4 text-sm uppercase tracking-[0.06em]">Thành viên</th>
                      <th scope="col" className="border-r border-white/20 px-4 py-4 text-sm uppercase tracking-[0.06em]">Mức tích lũy</th>
                      <th scope="col" className="border-r border-white/20 px-4 py-4 text-sm uppercase tracking-[0.06em]">Chiết khấu</th>
                      <th scope="col" className="px-4 py-4 text-sm uppercase tracking-[0.06em]">Sinh nhật</th>
                    </tr>
                  </thead>
                  <tbody>
                    {policy.isPending && <tr><td colSpan={4} className="px-4 py-6" role="status">Đang tải chính sách...</td></tr>}
                    {policy.isError && <tr><td colSpan={4} className="px-4 py-6" role="alert">Không thể tải chính sách. <button className="underline" onClick={() => void policy.refetch()}>Thử lại</button></td></tr>}
                    {membershipTiers.map((tier) => (
                      <tr key={membershipTiers.indexOf(tier)} className="border-t border-neutral-300 even:bg-neutral-50">
                        <th scope="row" className="border-r border-neutral-300 px-4 py-4 font-bold text-neutral-950">{tier.name}</th>
                        <td className="border-r border-neutral-300 px-4 py-4 tabular-nums">{tier.spending}</td>
                        <td className="border-r border-neutral-300 px-4 py-4 font-bold text-[#b31f29]">{tier.discount}</td>
                        <td className="px-4 py-4 font-bold text-[#b31f29]">{tier.birthday}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section aria-labelledby="benefits-usage-title">
              <h2 id="benefits-usage-title" className="text-lg font-bold uppercase text-neutral-950">Quy định sử dụng ưu đãi thành viên</h2>
              <RuleList items={membershipRules} />
            </section>

            <section aria-labelledby="benefits-birthday-title">
              <h2 id="benefits-birthday-title" className="text-lg font-bold uppercase text-neutral-950">Quy định sử dụng ưu đãi sinh nhật</h2>
              <RuleList items={birthdayRules} />
            </section>
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
