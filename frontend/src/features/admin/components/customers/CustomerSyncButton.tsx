import { useState } from "react";
import { syncCustomer } from "../../api/customers/accounts.api";
import type { AccountDetail } from "../../types/customers/accounts.types";
import { getAdminErrorMessage } from "../../api/shared/adminError";

const issues: Record<string, string> = {
  IDENTITY_CONFLICT: "Kiểm tra hồ sơ trùng, số điện thoại và email trên KiotViet.",
  PHONE_REVIEW: "Kiểm tra số điện thoại di động.",
  LINK_CONFLICT: "Khách hàng KiotViet đã liên kết với tài khoản khác.",
  INCOMPLETE_SEARCH: "KiotViet trả về danh sách chưa đầy đủ.",
  CREATE_UNCONFIRMED: "Kiểm tra hồ sơ trên KiotViet trước khi thử lại.",
  REVENUE_REVIEW: "Chưa đối chiếu được doanh thu trên KiotViet.",
  PROFILE_REVIEW: "Kiểm tra ngày sinh, số điện thoại và dữ liệu thành viên.",
  SYNC_FAILED: "Chưa thể đồng bộ với KiotViet.",
};

interface Props {
  account: AccountDetail;
  onRefresh: () => Promise<unknown>;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}

export function CustomerSyncButton({ account, onRefresh, onNotice, onError }: Readonly<Props>) {
  const [busy, setBusy] = useState(false);
  const queued = account.customerSyncStatus === "QUEUED";
  const linked = account.customerSyncStatus === "CONFIRMED";
  const enabled = account.emailVerified && account.status === "ACTIVE";
  const issue = account.customerSyncIssue && issues[account.customerSyncIssue];

  async function sync() {
    setBusy(true);
    try {
      await syncCustomer(account);
      onNotice("Đã đưa hồ sơ vào hàng đợi đồng bộ");
    } catch (error) {
      onError(getAdminErrorMessage(error));
    } finally {
      await onRefresh();
      setBusy(false);
    }
  }

  const label = linked ? "Đã đồng bộ KiotViet" : queued || busy ? "Đang đồng bộ…" : "Đồng bộ KiotViet";
  return (
    <div className="account-sync">
      <button type="button" disabled={busy || queued || linked || !enabled}
        onClick={() => void sync()} aria-live="polite">
        {label}
      </button>
      {!linked && !enabled && <small>Cần tài khoản hoạt động và email đã xác thực.</small>}
      {!linked && !queued && issue && <small role="alert">{issue}</small>}
    </div>
  );
}
