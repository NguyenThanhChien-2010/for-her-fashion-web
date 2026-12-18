import { getAdminErrorMessage } from "../../api/shared/adminError";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchAccountMembershipHistory } from "../../api/customers/membership.api";

const money = (value: number) => `${value.toLocaleString("vi-VN")} đ`;
const date = (value: string) => new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
export function AdminAccountMembershipHistoryPage() {
 const { accountId = "" } = useParams(); const navigate = useNavigate(); const [page, setPage] = useState(1);
 const history = useQuery({
   queryKey: ["admin", "accounts", accountId, "membership-details", page],
   queryFn: () => fetchAccountMembershipHistory(accountId, page),
 });
 const total = history.data?.pagination.total ?? 0;
 const labels: Record<string, string> = { ACCRUAL: "Tích lũy mua hàng", RETURN_ADJUSTMENT: "Điều chỉnh trả hàng", TIER_CHANGE: "Thay đổi hạng", BIRTHDAY_USAGE: "Ưu đãi sinh nhật" };
 return <section className="admin-page admin-accounts-page account-detail-page"><div className="admin-breadcrumb">For Her / Khách hàng / Lịch sử tích lũy</div><header className="accounts-heading"><div><h1>Lịch sử tích lũy</h1></div><button className="account-back" onClick={() => navigate(`/admin/accounts/${accountId}`)}><span aria-hidden="true">←</span> Quay lại</button></header>
 <section className="account-section"><div className="account-orders-scroll"><table className="account-orders account-loyalty-table"><thead><tr><th>Ngày đặt</th><th>Mã đơn</th><th>Tên sản phẩm</th><th>Tiền sản phẩm</th><th>Cộng / trừ tích lũy</th><th>Tổng sau giao dịch</th><th>Hạng sau giao dịch</th></tr></thead><tbody>{history.isPending ? <tr><td colSpan={7} className="accounts-state" role="status">Đang tải lịch sử...</td></tr> : history.isError ? <tr><td colSpan={7} className="accounts-state" role="alert"><p>{getAdminErrorMessage(history.error)}</p><button onClick={() => void history.refetch()}>Thử lại</button></td></tr> : !history.data.items.length ? <tr><td colSpan={7} className="accounts-state">Chưa có lịch sử tích lũy.</td></tr> : history.data.items.map((entry) => <tr key={entry.id}><td data-label="Ngày đặt">{entry.orderedAt ? date(entry.orderedAt) : "—"}<small className="membership-history-email">{labels[entry.type] ?? entry.type}</small></td><td data-label="Mã đơn">{entry.orderCode ?? "—"}</td><td data-title="">{entry.products.length ? entry.products.map((product) => <div className="loyalty-product" key={product.id}><strong>{product.name}</strong><small className="membership-history-email">{product.colorName} / {product.sizeCode} / SL: {product.quantity}</small></div>) : "Không có chi tiết sản phẩm"}</td><td data-label="Tiền sản phẩm">{entry.productAmount === null ? "—" : money(entry.productAmount)}</td><td data-label="Cộng / trừ tích lũy" className={entry.spentDelta < 0 ? "loyalty-negative" : entry.spentDelta > 0 ? "loyalty-positive" : ""}>{entry.spentDelta > 0 ? "+" : ""}{money(entry.spentDelta)}</td><td data-label="Tổng sau giao dịch"><strong>{money(entry.balanceSpent)}</strong></td><td data-label="Hạng sau giao dịch">{entry.tierName ?? "—"}</td></tr>)}</tbody></table></div>
 <footer className="accounts-footer"><span>{total ? `Hiển thị ${(page - 1) * 10 + 1}–${Math.min(page * 10, total)} / ${total} bản ghi` : "0 bản ghi"}</span>{total > 10 && <nav className="accounts-pagination" aria-label="Phân trang lịch sử"><button aria-label="Trang trước" disabled={page === 1 || history.isFetching} onClick={() => setPage(page - 1)}>‹</button><span aria-current="page">{page}</span><button aria-label="Trang sau" disabled={page * 10 >= total || history.isFetching} onClick={() => setPage(page + 1)}>›</button></nav>}</footer></section></section>;
}
