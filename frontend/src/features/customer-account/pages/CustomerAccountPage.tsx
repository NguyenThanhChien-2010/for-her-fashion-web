import { useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { clearAuthSession, getAuthAccount } from "@/features/auth/model/auth.session";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import {
  fetchMyAccount,
  fetchMyAddresses,
  fetchMyMembership,
  fetchMyMembershipHistory,
  type AccountDetail,
  type Membership,
  type MembershipHistoryEntry,
  type UserAddress,
} from "../api/customer-account.api";

type AccountSection = "profile" | "addresses" | "membership";

const sectionLabels: Record<AccountSection, string> = {
  profile: "Thông tin tài khoản",
  addresses: "Sổ địa chỉ",
  membership: "Hạng thành viên",
};

const tierLabels: Record<string, string> = {
  UNRANKED: "Thành viên mới",
  LOYAL: "Thân thiết",
  VIP: "VIP",
  SUPER_VIP: "Super VIP",
};

const historyLabels: Record<MembershipHistoryEntry["type"], string> = {
  ACCRUAL: "Tích lũy từ hóa đơn",
  RETURN_ADJUSTMENT: "Điều chỉnh đổi trả",
  TIER_CHANGE: "Thay đổi hạng",
  BIRTHDAY_USAGE: "Ưu đãi sinh nhật",
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "Chưa cập nhật";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Chưa cập nhật";
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "long" }).format(date);
}

function formatAmount(value: number | undefined): string {
  if (value === undefined) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatCurrency(value)}`;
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

export function CustomerAccountPage() {
  const [section, setSection] = useState<AccountSection>("profile");
  const authAccount = getAuthAccount();
  const accountQuery = useQuery({ queryKey: ["customer-account", "profile"], queryFn: fetchMyAccount });
  const addressesQuery = useQuery({ queryKey: ["customer-account", "addresses"], queryFn: fetchMyAddresses });
  const membershipQuery = useQuery({ queryKey: ["customer-account", "membership"], queryFn: fetchMyMembership });
  const historyQuery = useQuery({
    queryKey: ["customer-account", "membership-history"],
    queryFn: fetchMyMembershipHistory,
    enabled: section === "membership",
  });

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
    <div className="min-h-screen bg-[#faf9f7] text-neutral-900">
      <a href="#customer-account-content" className="skip-link">Đi đến nội dung tài khoản</a>
      <HomeHeader />
      <main id="customer-account-content" className="site-shell site-gutter py-8 sm:py-12">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-9">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9f2845]">Tài khoản For Her</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Xin chào, {displayName}</h1>
            <p className="mt-2 text-sm text-neutral-600">Quản lý thông tin cá nhân và quyền lợi hội viên của bạn.</p>
          </div>
          <button type="button" onClick={() => { clearAuthSession(); window.location.reload(); }} className="min-h-10 rounded-full border border-neutral-300 bg-white px-4 text-sm font-semibold transition hover:border-neutral-900">Đăng xuất</button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-8">
          <nav aria-label="Mục tài khoản" className="flex gap-2 overflow-x-auto rounded-2xl border border-neutral-200 bg-white p-2 lg:block lg:h-fit lg:space-y-1 lg:p-3">
            {(Object.keys(sectionLabels) as AccountSection[]).map((item) => (
              <button
                key={item}
                type="button"
                aria-current={section === item ? "page" : undefined}
                onClick={() => setSection(item)}
                className={`min-h-11 shrink-0 rounded-xl px-4 text-left text-sm font-semibold transition lg:w-full ${section === item ? "bg-neutral-900 text-white" : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"}`}
              >
                {sectionLabels[item]}
              </button>
            ))}
            <Link to="/products" className="flex min-h-11 shrink-0 items-center rounded-xl px-4 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 lg:w-full">Tiếp tục mua sắm</Link>
          </nav>

          <section className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_10px_36px_rgba(25,20,18,0.04)] sm:p-7" aria-labelledby="account-section-title">
            <h2 id="account-section-title" className="text-xl font-bold sm:text-2xl">{sectionLabels[section]}</h2>
            {section === "profile" && <ProfilePanel query={accountQuery} />}
            {section === "addresses" && <AddressesPanel query={addressesQuery} />}
            {section === "membership" && <MembershipPanel membershipQuery={membershipQuery} historyQuery={historyQuery} />}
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
              <div key={label} className="rounded-xl border border-neutral-200 bg-[#fcfbfa] p-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{label}</dt>
                <dd className="mt-2 break-words text-sm font-semibold">{value || "Chưa cập nhật"}</dd>
              </div>
            ))}
          </div>
          <p className="mt-5 text-xs leading-5 text-neutral-500">Thông tin tài khoản được đồng bộ trực tiếp từ hệ thống.</p>
        </>
      )}
    </div>
  );
}

function AddressesPanel({ query }: { query: UseQueryResult<UserAddress[]> }) {
  return (
    <div className="mt-6">
      <QueryState loading={query.isLoading} error={query.isError} onRetry={() => void query.refetch()} />
      {!query.isLoading && !query.isError && (query.data?.length ? (
        <ul className="space-y-3">
          {query.data.map((address) => (
            <li key={address.id} className="rounded-xl border border-neutral-200 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{address.recipientName}</h3>
                {address.isDefault && <span className="rounded-full bg-[#fff1f3] px-3 py-1 text-xs font-semibold text-[#9f2845]">Mặc định</span>}
              </div>
              <p className="mt-2 text-sm text-neutral-600">{address.phone}</p>
              <p className="mt-1 text-sm leading-6 text-neutral-700">{address.addressLine}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-5 py-10 text-center">
          <p className="font-semibold">Bạn chưa có địa chỉ giao hàng</p>
          <p className="mt-2 text-sm text-neutral-500">Địa chỉ sẽ hiển thị tại đây khi được lưu trong tài khoản.</p>
        </div>
      ))}
    </div>
  );
}

function MembershipPanel({ membershipQuery, historyQuery }: {
  membershipQuery: UseQueryResult<Membership>;
  historyQuery: UseQueryResult<Awaited<ReturnType<typeof fetchMyMembershipHistory>>>;
}) {
  const membership = membershipQuery.data;
  return (
    <div className="mt-6 space-y-6">
      <QueryState loading={membershipQuery.isLoading} error={membershipQuery.isError} onRetry={() => void membershipQuery.refetch()} />
      {membership && !membershipQuery.isError && (
        <>
          <div className="rounded-2xl bg-gradient-to-br from-[#2d2223] via-[#6e2536] to-[#9f2845] p-5 text-white sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/70">Hạng thành viên hiện tại</p>
            <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
              <p className="text-3xl font-bold">{tierLabels[membership.tier] ?? membership.tier.replaceAll("_", " ")}</p>
              <p className="text-xs text-white/75">{membership.syncStatus === "CONFIRMED" ? "Đã xác nhận" : membership.syncStatus === "PENDING" ? "Đang đồng bộ" : "Cần xác minh"}</p>
            </div>
            <p className="mt-5 text-sm text-white/75">Doanh số tích lũy</p>
            <p className="mt-1 text-2xl font-bold">{membership.accumulatedRevenue === null ? "Đang cập nhật" : formatCurrency(membership.accumulatedRevenue)}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <BenefitCard label="Ưu đãi thường" value={`${membership.regularDiscountPercent}%`} />
            <BenefitCard label="Ưu đãi sinh nhật" value={`${membership.birthdayDiscountPercent}%`} />
          </div>
        </>
      )}

      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h3 className="text-base font-bold">Lịch sử tích lũy</h3>
          <p className="text-xs text-neutral-500">Mới nhất trước</p>
        </div>
        <QueryState loading={historyQuery.isLoading} error={historyQuery.isError} onRetry={() => void historyQuery.refetch()} />
        {!historyQuery.isLoading && !historyQuery.isError && (historyQuery.data?.items.length ? (
          <div className="overflow-x-auto rounded-xl border border-neutral-200">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
                <tr><th className="px-4 py-3 font-semibold">Hoạt động</th><th className="px-4 py-3 font-semibold">Mã hóa đơn</th><th className="px-4 py-3 font-semibold">Ngày</th><th className="px-4 py-3 text-right font-semibold">Giá trị</th></tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {historyQuery.data.items.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-3 font-medium">{historyLabels[entry.type] ?? entry.type}</td>
                    <td className="px-4 py-3 text-neutral-600">{entry.sourceInvoiceCode || "—"}</td>
                    <td className="px-4 py-3 text-neutral-600">{formatDate(entry.occurredAt)}</td>
                    <td className={`px-4 py-3 text-right font-semibold tabular-nums ${(entry.amount ?? 0) < 0 ? "text-[#b31f29]" : "text-neutral-900"}`}>{formatAmount(entry.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500">Chưa có giao dịch tích lũy.</p>
        ))}
      </div>
    </div>
  );
}

function BenefitCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="mt-2 text-xl font-bold text-[#9f2845]">{value}</p>
    </div>
  );
}
