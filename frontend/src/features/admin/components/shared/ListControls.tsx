import { useState, useEffect, useRef } from "react";
import type { Pagination } from "../../types/sales/orders.types";

export function OrderDateFilter({
  title = "Ngày đặt hàng",
  from,
  to,
  apply,
}: {
  title?: string;
  from: string;
  to: string;
  apply: (from: string, to: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState(from);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function change(start: string, end: string) {
    close();
    apply(start, end);
  }
  return (
    <div
      className="inventory-date-filter"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          close();
        }
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          setOpen(false);
      }}
    >
      <button
        ref={trigger}
        className="inventory-date-button"
        type="button"
        aria-expanded={open}
        aria-controls="orders-date-panel"
        data-filtered={Boolean(from || to)}
        onClick={() => {
          setStartDate(from);
          setOpen(!open);
        }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M7 2v6M17 2v6M3 11h18" />
        </svg>
        Lọc ngày
      </button>
      {open && (
        <form
          id="orders-date-panel"
          className="inventory-date-panel"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            change(String(data.get("from")), String(data.get("to")));
          }}
        >
          <strong>{title}</strong>
          <small>Theo giờ Việt Nam (UTC+7).</small>
          <label>
            Từ ngày
            <input
              type="date"
              name="from"
              min="1000-01-01"
              max="9999-12-31"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label>
            Đến ngày
            <input
              type="date"
              name="to"
              min={startDate || "1000-01-01"}
              max="9999-12-31"
              defaultValue={to}
            />
          </label>
          <div>
            <button type="button" onClick={() => change("", "")}>
              Xóa ngày
            </button>
            <button type="submit">Áp dụng</button>
          </div>
        </form>
      )}
    </div>
  );
}

export function Pager({
  pagination: { page, limit, total },
  change,
}: {
  pagination: Pagination;
  change: (page: number) => void;
}) {
  if (total <= limit) return null;
  return (
    <footer className="accounts-footer">
      <span>
        {total > (page - 1) * limit
          ? `Hiển thị ${(page - 1) * limit + 1}–${Math.min(total, page * limit)} / ${total}`
          : ""}
      </span>
      <nav className="accounts-pagination" aria-label="Phân trang">
        <button
          aria-label="Trang trước"
          disabled={page <= 1}
          onClick={() => change(page - 1)}
        >
          ‹
        </button>
        <span aria-current="page">{page}</span>
        <button
          aria-label="Trang sau"
          disabled={page * limit >= total}
          onClick={() => change(page + 1)}
        >
          ›
        </button>
      </nav>
    </footer>
  );
}
