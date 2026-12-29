import { getAdminErrorMessage } from "../../api/shared/adminError";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AccountDialog } from "../../components/shared/AccountDialog";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { AdminToast } from "../../components/shared/AdminToast";
import { createInternalAccount, fetchAccounts, updateAccountRole, updateAccountStatus } from "../../api/customers/accounts.api";
import type { AdminAccount, AccountFilters, AccountRole, AccountStatus } from "../../types/customers/accounts.types";

const LIMIT = 10;
const roles: Record<AccountRole, string> = { CUSTOMER: "Khách hàng", STAFF: "Nhân viên", ADMIN: "Admin" };
const statuses: Record<AccountStatus, string> = { ACTIVE: "Hoạt động", LOCKED: "Đã khóa", PENDING_VERIFICATION: "Chờ xác thực" };
export function StatusBadge({ account }: { account: AdminAccount }) {
  return <span className={`account-status account-status--${account.status.toLowerCase()}`}><i aria-hidden="true" />{statuses[account.status]}</span>;
}
export type EditorMode = "create" | "role" | "status";
export function AccountEditor({ mode, account, onClose, onSaved, inline = false }: {
  inline?: boolean; mode: EditorMode; account?: AdminAccount; onClose: () => void; onSaved: (notice: string) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"" | "STAFF" | "ADMIN">(mode === "create" ? "" : account?.role === "ADMIN" ? "ADMIN" : "STAFF");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const intent = useRef({ payload: "", key: "" });
  const locking = account?.status !== "LOCKED";
  const title = mode === "create" ? "Tạo tài khoản nội bộ" : mode === "role" ? "Phân quyền tài khoản" : locking ? "Khóa tài khoản" : "Mở khóa tài khoản";
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (mode !== "status" && !role) { setError("Vui lòng chọn vai trò."); return; }
    if (mode !== "create" && !reason.trim()) { setError("Vui lòng nhập lý do thay đổi."); return; }
    if (mode === "create" && !name.trim()) { setError("Vui lòng nhập họ tên."); return; }
    setBusy(true); setError("");
    try {
      if (mode === "create") {
        const input = { fullName: name.trim(), email: email.trim(), phone: phone.trim(), role: role as "STAFF" | "ADMIN" };
        const payload = JSON.stringify(input);
        if (intent.current.payload !== payload) intent.current = { payload, key: crypto.randomUUID() };
        await createInternalAccount(input, intent.current.key);
        onSaved("Tạo tài khoản nội bộ thành công");
      } else if (account) {
        if (mode === "role") await updateAccountRole(account, role as "STAFF" | "ADMIN", reason.trim());
        else await updateAccountStatus(account, locking ? "LOCKED" : "ACTIVE", reason.trim());
        onSaved(mode === "role" ? "Cập nhật quyền thành công" : locking ? "Khóa tài khoản thành công" : "Mở khóa tài khoản thành công");
      }
    } catch (e) {
      setError(getAdminErrorMessage(e));
      void queryClient.invalidateQueries({ queryKey: ["admin", "accounts"] });
    }
    finally { setBusy(false); }
  }
  const form = <form className="account-editor" onSubmit={submit}>
      {account && <div className="account-target"><strong>{account.fullName}</strong><span>{account.email}</span></div>}
      {error && <p className="account-form-error" role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {mode === "create" && <>
          <label className="account-floating-field"><span>Họ và tên <em>*</em></span><input autoComplete="off" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder=" " /></label>
          <label className="account-floating-field"><span>Email <em>*</em></span><input type="email" autoComplete="off" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} placeholder=" " /></label>
          <label className="account-floating-field"><span>Số điện thoại <em>*</em></span><input type="tel" required pattern="\+?[0-9]{9,15}" maxLength={16} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder=" " title="9–15 chữ số, có thể bắt đầu bằng +" /></label>
        </>}
        {mode !== "status" && <div className="account-editor-select"><span>Vai trò <em>*</em></span>
          <AdminSelect id="account-editor-role" ariaLabel="Vai trò tài khoản nội bộ" value={role} disabled={busy}
            options={[...(mode === "create" ? [{ value: "" as const, label: "Chọn vai trò" }] : []), { value: "STAFF", label: "Nhân viên" }, { value: "ADMIN", label: "Admin" }]} onChange={setRole} />
        </div>}
        {mode !== "create" && <label>Lý do thay đổi <em>*</em><textarea required maxLength={2000} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Nhập lý do để lưu vào lịch sử quản trị" /></label>}
      </fieldset>
      {mode === "create" && <div className="account-form-hint account-invitation-info"><strong>✉ Thiết lập mật khẩu qua email</strong><p>Sau khi tạo tài khoản, hệ thống gửi liên kết để người nhận tự đặt mật khẩu.</p><p>Không gửi mật khẩu qua email.</p></div>}
      {mode === "role" && role === "ADMIN" && <p className="account-form-hint">Admin có quyền quản trị toàn bộ hệ thống. Kiểm tra đúng tài khoản trước khi xác nhận.</p>}
      {mode === "status" && <p className="account-form-hint">{locking ? "Khóa sẽ thu hồi các phiên đăng nhập và chặn truy cập của tài khoản này." : "Mở khóa không khôi phục các phiên đã thu hồi. Tài khoản vẫn cần xác thực email nếu chưa hoàn tất."}</p>}
      <footer><button type="button" disabled={busy} onClick={onClose}>Hủy</button><button className={mode === "status" && locking ? "is-danger-solid" : "is-primary"} type="submit" disabled={busy || (mode === "role" && role === account?.role)}>{busy ? "Đang lưu..." : mode === "create" ? "TẠO TÀI KHOẢN" : "Xác nhận"}</button></footer>
    </form>;
  return inline ? form : <AccountDialog title={title} onClose={onClose} busy={busy}>{form}</AccountDialog>;
}
export function AdminAccountsPage() {
  const auth = getAuthAccount();
  const admin = auth?.role === "ADMIN";
  const ownId = auth?.id ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState<AccountFilters>({ page: 1, limit: LIMIT });
  const [search, setSearch] = useState("");
  const [dateOpen, setDateOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [dateError, setDateError] = useState("");
  const [editor, setEditor] = useState<{ mode: EditorMode; account?: AdminAccount } | null>(null);
  const [notice, setNotice] = useState("");
  const datesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery((current) => current.q === (search.trim() || undefined) ? current : { ...current, q: search.trim() || undefined, page: 1 }), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    if (!dateOpen) return;
    function close(e: PointerEvent) { if (!datesRef.current?.contains(e.target as Node)) setDateOpen(false); }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [dateOpen]);
  const list = useQuery({ queryKey: ["admin", "accounts", "list", query, auth?.role], queryFn: () => fetchAccounts(query), refetchInterval: q => q.state.data?.items.some(item => item.kiotSyncPending) ? 6000 : q.state.data?.items.some(item => item.kiotSynced) ? 15000 : false, placeholderData: keepPreviousData });
  const total = list.data?.pagination.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  const filtered = Boolean(search || query.role || query.status || query.createdFrom || query.createdTo);
  function edit(mode: EditorMode, account: AdminAccount) {
    setEditor({ mode, account });
  }
  function saved(message: string) {
    setEditor(null); setNotice(message);
    void queryClient.invalidateQueries({ queryKey: ["admin", "accounts"] });
  }
  function applyDate(e: FormEvent) {
    e.preventDefault();
    if (from && to && from > to) { setDateError("Ngày kết thúc phải bằng hoặc sau ngày bắt đầu."); return; }
    setQuery((current) => ({ ...current, page: 1, createdFrom: from || undefined, createdTo: to || undefined })); setDateOpen(false); setDateError("");
  }
  return <section className="admin-page admin-accounts-page">
    <div className="admin-breadcrumb">For Her / Khách hàng</div>
    <header className="accounts-heading"><div><h1>Quản lý tài khoản</h1><p>Quản lý tài khoản khách hàng và tài khoản nội bộ theo vai trò.</p></div>
      {admin && <button type="button" className="accounts-create is-primary" onClick={() => navigate("/admin/accounts/new")}><span aria-hidden="true">+</span> Tạo tài khoản nội bộ</button>}
    </header>
    <div className="accounts-filter-card">
      <label className="accounts-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" /></svg><input type="search" maxLength={100} aria-label="Tìm theo họ tên, email hoặc số điện thoại" placeholder="Tìm kiếm theo họ tên, email hoặc SĐT..." value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <AdminSelect id="accounts-role-filter" ariaLabel="Lọc vai trò" value={query.role ?? ""}
        options={[{ value: "", label: admin ? "Tất cả vai trò" : "Khách hàng" }, ...Object.entries(roles).filter(([value]) => admin || value === "CUSTOMER").map(([value, label]) => ({ value: value as AccountRole, label }))]}
        onChange={(value) => setQuery((current) => ({ ...current, role: value || undefined, page: 1 }))} />
      <AdminSelect id="accounts-status-filter" ariaLabel="Lọc trạng thái" value={query.status ?? ""}
        options={[{ value: "", label: "Tất cả trạng thái" }, ...Object.entries(statuses).map(([value, label]) => ({ value: value as AccountStatus, label }))]}
        onChange={(value) => setQuery((current) => ({ ...current, status: value || undefined, page: 1 }))} />
      <div className="accounts-date" ref={datesRef} onKeyDown={(e) => { if (e.key === "Escape") setDateOpen(false); }}>
        <button type="button" className={query.createdFrom || query.createdTo ? "is-filtered" : ""} aria-expanded={dateOpen} aria-controls="accounts-date-panel" onClick={() => setDateOpen((open) => !open)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 2v6M17 2v6M3 11h18" /></svg>Lọc ngày</button>
        {dateOpen && <form className="accounts-date-panel" id="accounts-date-panel" onSubmit={applyDate}><strong>Ngày tạo tài khoản</strong>
          <label>Từ ngày<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label>Đến ngày<input type="date" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          {dateError && <p role="alert" className="account-form-error">{dateError}</p>}
          <div><button type="button" onClick={() => { setFrom(""); setTo(""); setDateError(""); setQuery((current) => ({ ...current, page: 1, createdFrom: undefined, createdTo: undefined })); setDateOpen(false); }}>Xóa ngày</button><button type="submit" className="is-primary">Áp dụng</button></div></form>}
      </div>
      {filtered && <button type="button" className="accounts-clear" onClick={() => { setSearch(""); setFrom(""); setTo(""); setQuery({ page: 1, limit: LIMIT }); }}>Xóa bộ lọc</button>}
    </div>
    <div className="accounts-results-bar"><span>{admin ? "Danh sách tài khoản" : "Tài khoản khách hàng"}</span><span role="status">{list.isFetching ? "Đang tải..." : `${total} bản ghi`}</span></div>
    {(query.createdFrom || query.createdTo) && <p className="accounts-date-summary">Ngày tạo: {query.createdFrom ?? "Tất cả"} — {query.createdTo ?? "Tất cả"} (giờ Việt Nam)</p>}
    {notice && !editor && <AdminToast title={notice} onClose={() => setNotice("")} />}
    {list.isError && <AdminToast type="error" title={getAdminErrorMessage(list.error)} onRetry={() => void list.refetch()} />}
    <div className="accounts-table-card"><div className="accounts-table-scroll" aria-busy={list.isFetching}>
      <table className="accounts-table"><colgroup><col style={{ width: "17%" }} /><col style={{ width: "19%" }} /><col style={{ width: "11%" }} /><col style={{ width: "10%" }} /><col style={{ width: "13%" }} /><col style={{ width: "12%" }} /><col style={{ width: "18%" }} /></colgroup>
        <thead><tr><th scope="col">Họ và tên</th><th scope="col">Email</th><th scope="col">SĐT</th><th scope="col">Vai trò</th><th scope="col">Trạng thái</th><th scope="col">KiotViet</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>{list.isPending ? <tr><td colSpan={7} className="accounts-state" role="status">Đang tải tài khoản...</td></tr> : list.isError ? <tr><td colSpan={7} className="accounts-state"><p>Không thể tải danh sách tài khoản.</p><button type="button" onClick={() => void list.refetch()}>Thử lại</button></td></tr>
          : !list.data?.items.length ? <tr><td colSpan={7} className="accounts-state">{filtered ? "Không tìm thấy tài khoản phù hợp." : "Chưa có tài khoản."}</td></tr>
            : list.data.items.map((account) => <tr key={account.id}>
              <td data-label="Họ và tên">
                <span className="account-name-with-badge">
                  <strong>{account.fullName}</strong>
                  {ownId === account.id && <small className="account-self">Bạn</small>}
                </span>
              </td>
              <td data-label="Email">{account.email}</td><td data-label="SĐT" className={!account.phone ? "is-muted" : ""}>{account.phone || "Chưa cập nhật"}</td><td data-label="Vai trò">{roles[account.role]}</td><td data-label="Trạng thái"><StatusBadge account={account} /></td>
              <td data-label="KiotViet">
                {account.role === "CUSTOMER" ? (
                  <span className={account.kiotSynced ? "account-status account-status--active" : "account-status account-status--pending_verification"}>
                    <i aria-hidden="true" />{account.kiotSynced ? "Đã đồng bộ" : "Chưa đồng bộ"}
                  </span>
                ) : <span className="is-muted">—</span>}
              </td>
              <td data-actions=""><div className="accounts-row-actions"><button type="button" onClick={() => navigate(`/admin/accounts/${account.id}`)}>Chi tiết</button>
                {admin && (account.role === "CUSTOMER" ? <button type="button" className={account.status === "LOCKED" ? "is-success" : "is-danger"} disabled={account.id === ownId} onClick={() => edit("status", account)}>{account.status === "LOCKED" ? "Mở khóa" : "Khóa"}</button>
                  : <button type="button" disabled={account.id === ownId} title={account.id === ownId ? "Không thể tự thay đổi vai trò" : "Phân quyền tài khoản nội bộ"} onClick={() => edit("role", account)}>Phân quyền</button>)}
              </div></td>
            </tr>)}</tbody>
      </table>
    </div></div>
    <footer className="accounts-footer"><span>{total ? `Hiển thị ${(query.page - 1) * LIMIT + 1}–${Math.min(query.page * LIMIT, total)} / ${total} bản ghi` : "Hiển thị 0 / 0 bản ghi"}</span>
      {pages > 1 && <nav className="accounts-pagination" aria-label="Phân trang tài khoản"><button type="button" aria-label="Trang trước" disabled={query.page <= 1 || list.isFetching} onClick={() => setQuery((current) => ({ ...current, page: current.page - 1 }))}>‹</button><span aria-current="page">{query.page}</span><button type="button" aria-label="Trang sau" disabled={query.page >= pages || list.isFetching} onClick={() => setQuery((current) => ({ ...current, page: current.page + 1 }))}>›</button></nav>}
    </footer>
    {editor && <AccountEditor key={`${editor.mode}-${editor.account?.id ?? "new"}`} mode={editor.mode} account={editor.account} onClose={() => setEditor(null)} onSaved={saved} />}
  </section>;
}
