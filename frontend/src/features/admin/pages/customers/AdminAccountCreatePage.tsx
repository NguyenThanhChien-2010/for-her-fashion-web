import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { AccountEditor } from "./AdminAccountsPage";
import { AdminToast } from "../../components/shared/AdminToast";

export function AdminAccountCreatePage() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  return <section className="admin-page admin-accounts-page account-detail-page account-create-page">
    <div className="admin-breadcrumb">For Her / Khách hàng</div>
    <header className="accounts-heading"><div><h1>Tạo tài khoản nội bộ</h1><p>Tạo tài khoản cho nhân viên hoặc quản trị viên.</p></div><button className="account-back" onClick={() => navigate("/admin/accounts")}><span aria-hidden="true">←</span> Quay lại</button></header>
    {getAuthAccount()?.role !== "ADMIN" ? <p role="alert">Bạn không có quyền tạo tài khoản nội bộ.</p> : <section className="account-section account-create-card"><h2>Thông tin tài khoản</h2><AccountEditor key={revision} inline mode="create" onClose={() => navigate("/admin/accounts")} onSaved={(message) => { setNotice(message); setRevision((value) => value + 1); void client.invalidateQueries({ queryKey: ["admin", "accounts"] }); }} /></section>}
    {notice && <AdminToast title={notice} description="Đã ghi nhận yêu cầu gửi email thiết lập mật khẩu." onClose={() => setNotice("")} />}
  </section>;
}
