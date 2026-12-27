import { getAdminErrorMessage } from "../../api/shared/adminError";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { CustomerSyncButton } from "../../components/customers/CustomerSyncButton";
import { fetchAccount, fetchAccountOrders, resendAccountInvitation } from "../../api/customers/accounts.api";
import type { AccountOrder } from "../../types/customers/accounts.types";
import { AccountDialog } from "../../components/shared/AccountDialog";
import { AccountEditor, StatusBadge, type EditorMode } from "./AdminAccountsPage";
import { AdminToast } from "../../components/shared/AdminToast";

const money = (value: number) => `${value.toLocaleString("vi-VN")} đ`;
const date = (value: string) => new Date(value).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
const orderStatuses: Record<string, string> = { AWAITING_PAYMENT: "Chờ thanh toán", AWAITING_CONFIRMATION: "Chờ xác nhận", CONFIRMED: "Đã xác nhận", PREPARING: "Đang chuẩn bị", SHIPPING: "Đang giao hàng", DELIVERED: "Đã giao hàng", CANCELLED: "Đã hủy", DELIVERY_UNSUCCESSFUL: "Giao không thành công" };
const payments: Record<string, string> = { COD: "COD", MOMO: "MoMo", VNPAY: "VNPay", BANK_TRANSFER: "Chuyển khoản" };
const paymentStates: Record<string, string> = { NEEDS_RECONCILIATION: "Chờ đối chiếu", PAID: "Đã thanh toán", UNPAID: "Chưa thanh toán", PENDING: "Chờ thanh toán", REFUNDED: "Đã hoàn tiền", FAILED: "Thất bại", EXPIRED: "Hết hạn" };
function Pagination({ page, total, busy, onChange }: { page: number; total: number; busy: boolean; onChange: (page: number) => void }) {
  return <footer className="accounts-footer"><span>{total ? `Hiển thị ${(page - 1) * 10 + 1}–${Math.min(page * 10, total)} / ${total} bản ghi` : "Chưa có bản ghi"}</span>{total > 10 && <nav className="accounts-pagination" aria-label="Phân trang"><button disabled={page === 1 || busy} onClick={() => onChange(page - 1)} aria-label="Trang trước">‹</button><span aria-current="page">{page}</span><button disabled={page * 10 >= total || busy} onClick={() => onChange(page + 1)} aria-label="Trang sau">›</button></nav>}</footer>;
}
export function AdminAccountDetailPage() {
  const { accountId = "" } = useParams();
  const navigate = useNavigate();
  const auth = getAuthAccount();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<EditorMode | null>(null);
  const [order, setOrder] = useState<AccountOrder | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const detail = useQuery({ queryKey: ["admin", "accounts", "detail", accountId], queryFn: () => fetchAccount(accountId), refetchInterval: q => q.state.data?.customerSyncStatus === "QUEUED" ? 6000 : q.state.data?.customerSyncStatus === "CONFIRMED" ? 15000 : false });
  const account = detail.data;
  const customer = account?.role === "CUSTOMER";
  const orders = useQuery({ queryKey: ["admin", "accounts", accountId, "orders", page], queryFn: () => fetchAccountOrders(accountId, page), enabled: customer });
  const editable = auth?.role === "ADMIN" && auth.id !== account?.id;
  async function resend() {
    setSending(true); setError("");
    try { await resendAccountInvitation(accountId); setNotice("Đã ghi nhận yêu cầu gửi lại lời mời"); }
    catch (e) { setError(getAdminErrorMessage(e)); }
    finally { setSending(false); }
  }
  return <section className="admin-page admin-accounts-page account-detail-page">
    <div className="admin-breadcrumb">For Her / Khách hàng</div>
    <header className="accounts-heading"><div><h1>{account && !customer ? "Chi tiết tài khoản nội bộ" : "Chi tiết tài khoản khách hàng"}</h1><p>Thông tin tài khoản và lịch sử mua hàng của khách.</p></div><button className="account-back" onClick={() => navigate("/admin/accounts")}><span aria-hidden="true">←</span> Quay lại</button></header>
    {notice && <AdminToast title={notice} onClose={() => setNotice("")} />}{error && <AdminToast type="error" title={error} onClose={() => setError("")} />}
    {detail.isPending ? <p className="accounts-state" role="status">Đang tải thông tin tài khoản...</p> : detail.isError ? <div className="account-section accounts-state" role="alert"><p>{getAdminErrorMessage(detail.error)}</p><button onClick={() => void detail.refetch()}>Thử lại</button></div> : account && <>
      <div className="account-overview-grid"><section className="account-section">
        <div className="account-info-heading">
          <h2>{customer ? "Thông tin khách hàng" : "Thông tin tài khoản"}</h2>
          {customer && editable && account.profileVersion != null && (
            <CustomerSyncButton key={account.id} account={account}
              onRefresh={() => detail.refetch()} onNotice={setNotice} onError={setError} />
          )}
        </div>
        <dl className="account-info-grid"><div><dt>Họ và tên</dt><dd>{account.fullName}</dd></div><div><dt>Email</dt><dd>{account.email}</dd></div><div><dt>Số điện thoại</dt><dd>{account.phone || "Chưa cập nhật"}</dd></div><div><dt>Vai trò</dt><dd>{{ CUSTOMER: "Khách hàng", STAFF: "Nhân viên", ADMIN: "Admin" }[account.role]}</dd></div><div><dt>Ngày sinh</dt><dd>{account.dateOfBirth ? account.dateOfBirth.split("-").reverse().join("/") : "Chưa cập nhật"}</dd></div></dl></section>
      <section className="account-section account-access"><h2>Quản lý truy cập</h2><dl><div><dt>Trạng thái</dt><dd><StatusBadge account={account} /></dd></div><div><dt>Email</dt><dd className={account.emailVerified ? "account-verified" : ""}>{account.emailVerified ? "✓  Đã xác thực" : "Chưa xác thực"}</dd></div></dl>
        {auth?.role === "ADMIN" && <><button className={account.status === "LOCKED" ? "is-success" : "is-danger"} disabled={!editable} onClick={() => setEditor("status")}>{account.status === "LOCKED" ? "Mở khóa tài khoản" : "Khóa tài khoản"}</button>{!customer && <button disabled={!editable} onClick={() => setEditor("role")}>Phân quyền</button>}<p>Khóa tài khoản ngăn đăng nhập và đặt hàng; lịch sử mua hàng vẫn được giữ lại.</p></>}
        {auth?.role === "ADMIN" && !customer && account.status === "PENDING_VERIFICATION" && <button disabled={sending} onClick={() => void resend()}>{sending ? "Đang gửi..." : "Gửi lại lời mời"}</button>}
      </section></div>
      {customer && <><section className="account-section"><div className="account-section-heading"><h2>Lịch sử mua hàng</h2><span>{orders.data?.pagination.total ?? 0} đơn hàng</span></div><div className="account-orders-scroll"><table className="account-orders"><thead><tr><th>Mã đơn hàng</th><th>Ngày đặt</th><th>Tổng tiền</th><th>Thanh toán</th><th>Trạng thái đơn</th><th>Thao tác</th></tr></thead><tbody>{orders.isPending ? <tr><td colSpan={6} role="status">Đang tải đơn hàng...</td></tr> : orders.isError ? <tr><td colSpan={6} role="alert"><p>{getAdminErrorMessage(orders.error)}</p><button onClick={() => void orders.refetch()}>Thử lại</button></td></tr> : !orders.data.items.length ? <tr><td colSpan={6} className="accounts-state">Chưa có đơn hàng.</td></tr> : orders.data.items.map((item) => <tr key={item.id}><td data-label="Mã đơn hàng"><strong>{item.code}</strong></td><td data-label="Ngày đặt">{date(item.createdAt)}</td><td data-label="Tổng tiền"><strong>{money(item.totalAmount)}</strong></td><td data-label="Thanh toán">{payments[item.paymentMethod] ?? item.paymentMethod} / {paymentStates[item.paymentStatus] ?? item.paymentStatus}</td><td data-label="Trạng thái đơn"><span className={`account-order-status ${item.status === "DELIVERED" ? "is-delivered" : ""}`}>{orderStatuses[item.status] ?? item.status}</span></td><td data-actions=""><button onClick={() => setOrder(item)}>Xem đơn</button></td></tr>)}</tbody></table></div><Pagination page={page} total={orders.data?.pagination.total ?? 0} busy={orders.isFetching} onChange={setPage} /></section>
      <section className="account-section account-membership"><div><h2>Thành viên và tích lũy</h2><p>Xem lịch sử tích lũy đã được đối chiếu của khách hàng.</p></div><button onClick={() => navigate(`/admin/accounts/${accountId}/membership-history`)}>Xem lịch sử tích lũy</button></section></>}
      {editor && <AccountEditor mode={editor} account={account} onClose={() => setEditor(null)} onSaved={(message) => { setEditor(null); setNotice(message); void client.invalidateQueries({ queryKey: ["admin", "accounts"] }); }} />}
    </>}
    {order && <AccountDialog title={`Đơn hàng ${order.code}`} onClose={() => setOrder(null)}><div className="account-history-content"><p>{order.address.recipientName} / {order.address.phone}</p><p>{order.address.addressLine}</p><ul className="account-loyalty-list">{order.items.map((item) => <li key={item.id}><div><strong>{item.productName}</strong><small>{item.colorName} / {item.sizeCode} / SL: {item.quantity}</small><small>{item.sku}</small></div><strong>{money(item.netAmount)}</strong></li>)}</ul><p className="account-order-total">Tổng tiền: <strong>{money(order.totalAmount)}</strong></p></div></AccountDialog>}
  </section>;
}

