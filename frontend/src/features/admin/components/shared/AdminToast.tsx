import { useEffect, useEffectEvent, useState } from "react";

interface AdminToastProps {
  title: string;
  description?: string;
  type?: "success" | "error";
  onClose?: () => void;
  onRetry?: () => void;
  editProductId?: string;
}

export function AdminToast({ title, description, type = "success", onClose, onRetry, editProductId }: AdminToastProps) {
  const [dismissed, setDismissed] = useState("");
  const close = useEffectEvent(() => { setDismissed(title); onClose?.(); });
  useEffect(() => {
    if (type === "error") return;
    const timer = window.setTimeout(close, 2500);
    return () => window.clearTimeout(timer);
  }, [title, type]);
  if (dismissed === title) return null;
  return (
    <aside className={`admin-success-toast${type === "error" ? " admin-toast--error" : ""}`}
      role={type === "error" ? "alert" : "status"}>
      <span className="admin-success-toast-icon">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d={type === "error" ? "m8 8 8 8M16 8l-8 8" : "m7.5 12 3 3 6-6"} />
        </svg>
      </span>
      <span className="admin-success-toast-content">
        <strong>{title}</strong>
        {editProductId && <a className="admin-toast-retry" href={`/admin/products/${editProductId}/edit`}
          target="_blank" rel="noopener noreferrer">Mở sản phẩm để sửa ↗</a>}
        <small>{description ?? (type === "error" ? "Vui lòng kiểm tra và thử lại." : "Đã lưu vào hệ thống.")}</small>
        {onRetry && <button type="button" className="admin-toast-retry" onClick={onRetry}>Thử lại</button>}
      </span>
      <button type="button" aria-label="Đóng thông báo" onClick={() => { setDismissed(title); onClose?.(); }}>×</button>
      {type === "success" && <span key={title} className="admin-success-toast-progress" aria-hidden="true" />}
    </aside>
  );
}
