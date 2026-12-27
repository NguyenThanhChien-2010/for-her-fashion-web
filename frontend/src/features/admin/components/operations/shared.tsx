import { useState } from "react";
import "../../styles/operations/operations.css";

export function Timestamp({ value }: Readonly<{ value: string }>) {
  return (
    <time dateTime={value}>
      {new Date(value).toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        dateStyle: "short",
        timeStyle: "short",
      })}
    </time>
  );
}

export function Pager({
  page,
  total,
  limit,
  onChange,
}: Readonly<{
  page: number;
  total: number;
  limit: number;
  onChange: (page: number) => void;
}>) {
  const pages = Math.ceil(total / limit);
  if (pages <= 1 && page === 1) return null;
  return (
    <nav className="ops-pager" aria-label="Phân trang">
      <button disabled={page === 1} onClick={() => onChange(page - 1)}>
        ← Trước
      </button>
      <span>
        Trang {page} / {Math.max(1, pages)}
      </span>
      <button disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Sau →
      </button>
    </nav>
  );
}

export function Retry({ reload }: Readonly<{ reload: () => void }>) {
  return (
    <div role="alert" className="admin-panel">
      Không thể tải dữ liệu. <button onClick={reload}>Thử lại</button>
    </div>
  );
}

export function ExportButton({
  download,
}: Readonly<{ download: () => Promise<void> }>) {
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  async function save() {
    setState("saving");
    try {
      await download();
      setState("idle");
    } catch {
      setState("failed");
    }
  }
  return (
    <div className="ov-actions">
      {state === "failed" && (
        <span role="alert">Xuất tệp thất bại. Vui lòng thử lại.</span>
      )}
      <button type="button" onClick={save} disabled={state === "saving"}>
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
        </svg>
        {state === "saving" ? "Đang xuất…" : "Xuất Excel"}
      </button>
    </div>
  );
}
