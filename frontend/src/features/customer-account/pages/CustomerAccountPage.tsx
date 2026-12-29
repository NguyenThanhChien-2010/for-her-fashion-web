import type { ReactElement } from "react";
import { CustomerOrders } from "../components/CustomerOrders";
import { VoucherList } from "@/features/shopping/vouchers/components/VoucherList";
import { TailoringHistory } from "@/features/tailoring/components/TailoringHistory";
import { AddressBook } from "../components/AddressBook";
import { sectionLabels } from "@/features/customer-account/config/sectionLabels";
import { AccountMenu } from "../components/AccountMenu";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { clearAuthSession, getAuthAccount } from "@/features/auth/model/auth.session";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { fetchMyAccount, fetchMyMembership } from "../api/customer-account.api";
import type { AccountDetail, Membership } from "../types/customer-account.types";

const tierLabels: Record<string, string> = {
  UNRANKED: "Thành viên mới",
  LOYAL: "Thân thiết",
  VIP: "VIP",
  SUPER_VIP: "Super VIP",
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "Chưa cập nhật";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Chưa cập nhật";
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "long" }).format(date);
}

function QueryState({ loading, error, onRetry }: { loading: boolean; error: boolean; onRetry: () => void }) {
  if (loading) return <p className="py-10 text-center text-sm text-neutral-500" role="status">Đang tải dữ liệu tài khoản…</p>;
  if (error) return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800" role="alert">
      <p>Chưa thể tải dữ liệu. Vui lòng thử lại.</p>
      <button type="button" onClick={onRetry} className="mt-3 font-semibold underline underline-offset-4">Thử lại</button>
    </div>
  );
  return null;
}

export function CustomerAccountPage({ wishlist }: Readonly<{ wishlist?: ReactElement }>) {
  const [params] = useSearchParams();
  const requested = params.get("section");
  const section = wishlist ? "wishlist" : requested === "orders" || requested === "addresses" || requested === "membership" || requested === "tailoring" || requested === "vouchers" ? requested : "profile";
  const authAccount = getAuthAccount();
  const accountQuery = useQuery({ queryKey: ["customer-account", authAccount?.id, "profile"], queryFn: fetchMyAccount });
  const membershipQuery = useQuery({ queryKey: ["customer-account", authAccount?.id, "membership"], queryFn: fetchMyMembership, enabled: section === "membership" });

  if (authAccount?.role !== "CUSTOMER") {
    return (
      <div className="min-h-screen bg-white text-neutral-900">
        <HomeHeader />
        <main className="site-shell site-gutter py-16">
          <section className="mx-auto max-w-xl rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
            <h1 className="text-2xl font-bold">Khu vực khách hàng</h1>
            <p className="mt-3 text-sm leading-6 text-neutral-600">Hãy đăng nhập bằng tài khoản khách hàng để xem hồ sơ, địa chỉ và quyền lợi thành viên.</p>
            <button type="button" onClick={() => { clearAuthSession(); window.location.reload(); }} className="mt-6 min-h-11 rounded-bl-[16px] rounded-tr-[16px] bg-neutral-900 px-6 text-sm font-semibold text-white hover:bg-[#8f1d38]">Đăng xuất</button>
          </section>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const account = accountQuery.data;
  const displayName = account?.fullName || authAccount.fullName;

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#customer-account-content" className="skip-link">Đi đến nội dung tài khoản</a>
      <HomeHeader breadcrumb={sectionLabels[section]} />
      <main id="customer-account-content" className="content-logo-axis site-shell site-gutter pb-8 pt-[5px] sm:pb-12 sm:pt-[21px]">
        <h1 className="mb-[19px] text-[26px] leading-9 font-bold tracking-tight sm:mb-[27px] sm:text-[32px] sm:leading-10">Xin chào, {displayName}</h1>

        <div className="grid items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-8">
          <AccountMenu active={section} />

          <section className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_10px_36px_rgba(25,20,18,0.04)] sm:p-7 data-[section=addresses]:flex data-[section=addresses]:flex-wrap data-[section=addresses]:items-center data-[section=addresses]:content-start data-[section=addresses]:gap-4 [&_#account-section-title]:capitalize" data-section={section} aria-labelledby="account-section-title">
            {section === "tailoring" ? (
              <TailoringHistory key={authAccount.id} userId={authAccount.id} title={sectionLabels.tailoring} titleId="account-section-title" />
            ) : section === "orders" ? (
              <h2 id="account-section-title" className="flex min-h-11 items-center text-xl font-bold sm:text-2xl">
                {params.get("orderId") ? "Chi tiết đơn hàng" : sectionLabels.orders}
              </h2>
            ) : (
              <h2 id="account-section-title" className="text-xl font-bold sm:text-2xl">{sectionLabels[section]}</h2>
            )}
            {wishlist}
            {section === "profile" && <ProfilePanel query={accountQuery} />}
            {section === "orders" && <CustomerOrders key={authAccount.id} userId={authAccount.id} />}
            {section === "addresses" && <AddressBook key={authAccount.id} userId={authAccount.id} />}
            {section === "membership" && <MembershipPanel membershipQuery={membershipQuery} />}
            {section === "vouchers" && <VoucherList />}
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function ProfilePanel({ query }: { query: UseQueryResult<AccountDetail> }) {
  const rows = [
    ["Họ và tên", query.data?.fullName],
    ["Email", query.data?.email],
    ["Số điện thoại", query.data?.phone],
    ["Ngày sinh", query.data?.dateOfBirth ? formatDate(query.data.dateOfBirth) : undefined],
  ] as const;
  return (
    <div className="mt-6">
      <QueryState loading={query.isLoading} error={query.isError} onRetry={() => void query.refetch()} />
      {!query.isLoading && !query.isError && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="rounded-xl border border-neutral-200 bg-white p-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{label}</dt>
                <dd className="mt-2 break-words text-sm font-semibold">{value || "Chưa cập nhật"}</dd>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function membershipTierName({ tier, milestones }: Membership) {
  return milestones?.find(item => item.tier === tier)?.displayName ?? tierLabels[tier] ?? tier.replaceAll("_", " ");
}

function MembershipProgress({ membership }: Readonly<{ membership: Membership }>) {
  const { tier, accumulatedRevenue: spent, milestones = [], syncStatus } = membership;
  const index = milestones.findIndex(item => item.tier === tier);
  const current = milestones[index];
  const next = milestones[index + 1];
  const highest = Boolean(current && !next);
  const target = next ?? current;
  const goal = target && (target.displayName ?? tierLabels[target.tier] ?? target.tier.replaceAll("_", " "));
  const amount = Math.max(0, spent ?? 0);
  const birthday = membership.unrankedBirthdayThreshold;
  const markers = birthday && birthday < milestones[0]?.threshold
    ? [{ tier: "BIRTHDAY", displayName: "Ưu đãi sinh nhật", threshold: birthday }, ...milestones]
    : milestones;
  const maxThreshold = markers.at(-1)?.threshold ?? 0;
  const position = (value: number) => maxThreshold > 0 ? Math.min(100, value * 100 / maxThreshold) : 100;
  const percent = position(amount);
  const beyondLastMarker = amount > maxThreshold;

  return (
    <div className="rounded-bl-2xl rounded-tr-2xl border border-neutral-200 p-5 sm:p-6">
      <h3 className="text-lg font-bold">Tiến độ tích lũy</h3>
      {spent !== null && target ? (
        <>
          <div className="my-5 overflow-x-auto">
            <div className="pl-2 pb-2 pt-8" style={{ minWidth: markers.length * 112 + 64 }}>
              <div className="relative h-2.5 rounded-full bg-neutral-100 pr-14">
                <div role="progressbar" aria-label="Tiến độ tích lũy thành viên" aria-valuenow={Math.floor(percent)}
                  className="relative h-full rounded-full bg-[#b31f29] motion-safe:transition-[width]"
                  style={{ width: beyondLastMarker ? "calc(100% + 3.5rem)" : percent + "%" }}>
                  <span aria-hidden="true" className={`absolute right-0 top-1/2 z-10 size-4 -translate-y-1/2 rounded-full bg-[#b31f29] ring-2 ring-white ${beyondLastMarker ? "" : "translate-x-1/2"}`} />
                </div>
                <ol className="absolute inset-y-0 left-0 right-14 z-[1]">
                  {markers.map(item => (
                    <li key={item.tier} style={{ left: position(item.threshold) + "%" }}
                      className="absolute top-1/2 flex w-0 -translate-y-1/2 justify-end text-neutral-600 data-[reached=true]:text-[#b31f29]" data-reached={amount >= item.threshold}>
                      <span className="absolute right-0 -top-7 translate-x-1/2 whitespace-nowrap text-xs font-semibold tabular-nums sm:text-sm">
                        <span className="sr-only">{item.displayName ?? tierLabels[item.tier] ?? item.tier} </span>
                        {formatCurrency(item.threshold)}
                      </span>
                      <span className={`size-4 shrink-0 translate-x-1/2 rounded-full border-[3px] ${amount >= item.threshold ? "border-[#b31f29] bg-[#b31f29]" : "border-neutral-300 bg-white"}`} />
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-neutral-600">
            {!highest && (
              <p>{spent < target.threshold ? <>Còn <strong className="text-[#b31f29]">{formatCurrency(target.threshold - spent)}</strong> để đạt hạng </> : "Đã đủ doanh số cho hạng "}<strong>{goal}</strong></p>
            )}
            <p className="ml-auto">Doanh số tích lũy: <strong className="ml-1 text-lg text-neutral-900">{formatCurrency(spent)}</strong></p>
          </div>
        </>
      ) : (
        <p className="mt-3 text-sm text-neutral-500">{syncStatus === "NEEDS_VERIFICATION" ? "Cần xác minh thông tin thành viên." : "Đang cập nhật tiến độ tích lũy."}</p>
      )}
    </div>
  );
}

function MembershipPanel({ membershipQuery }: Readonly<{ membershipQuery: UseQueryResult<Membership> }>) {
  const membership = membershipQuery.data;
  return (
    <div className="mt-6 space-y-6">
      <QueryState loading={membershipQuery.isLoading} error={membershipQuery.isError} onRetry={() => void membershipQuery.refetch()} />
      {membership && !membershipQuery.isError && (
        <>
          <MembershipProgress membership={membership} />
          <div className="grid gap-3 sm:grid-cols-3">
            <BenefitCard label="Hạng thành viên" value={membershipTierName(membership)} />
            <BenefitCard label="Ưu đãi thường" value={`${membership.regularDiscountPercent}%`} />
            <BenefitCard label="Ưu đãi sinh nhật" value={`${membership.birthdayDiscountPercent}%`} />
          </div>
        </>
      )}
    </div>
  );
}

function BenefitCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="mt-2 text-xl font-bold text-black">{value}</p>
    </div>
  );
}
