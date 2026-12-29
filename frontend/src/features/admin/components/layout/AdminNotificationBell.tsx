import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAdminNotices } from "../../hooks/useAdminNotices";
import { noticeDestination } from "../../lib/noticeDestination";
import type { NoticeType } from "../../types/shared/notifications.types";

const filters = [
  { type: undefined, label: "Tất cả" },
  { type: "ORDER_CREATED", label: "Đơn hàng" },
  { type: "TAILORING_REQUESTED", label: "Đặt may" },
] as const;

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric",
});

function NoticeIcon({ type }: { type: NoticeType }) {
  return (
    <span className={`grid size-9 shrink-0 place-items-center rounded-full ${type === "ORDER_CREATED"
      ? "bg-red-50 text-brand" : "bg-stone-100 text-stone-600"}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {type === "ORDER_CREATED"
          ? <path d="M5 8h14l1 13H4L5 8Zm4 2V6a3 3 0 0 1 6 0v4" />
          : <path d="M9 4a3 3 0 0 0 6 0l7 4-3 5-2-1v9H7v-9l-2 1-3-5 7-4Z" />}
      </svg>
    </span>
  );
}

export function AdminNotificationBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<NoticeType>();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { count, inbox, openNotice, read, readAll } = useAdminNotices(userId, open, type);
  const total = inbox.data?.pagination.total ?? 0;

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  return (
    <div ref={root} className="relative"
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}>
      <button ref={trigger} type="button"
        className="relative grid size-10 cursor-pointer place-items-center rounded-full hover:bg-neutral-100 aria-expanded:bg-neutral-100"
        aria-label={count == null ? "Thông báo" : `Thông báo, ${count} chưa đọc`}
        aria-expanded={open} aria-controls={open ? "admin-notifications" : undefined}
        onClick={() => {
          if (!open) setType(undefined);
          setOpen(!open);
        }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 2v1.5M5.25 10.25a6.75 6.75 0 0 1 13.5 0c0 2.1.55 3.3 1.45 4.65.8 1.2.26 2.55-1.13 2.84a35 35 0 0 1-14.14 0C3.54 17.45 3 16.1 3.8 14.9c.9-1.35 1.45-2.55 1.45-4.65Z" />
          <path d="M9.5 20.75a3.15 3.15 0 0 0 5 0" />
        </svg>
        {!!count && (
          <span className="absolute top-0.5 left-[30px] grid h-4 min-w-4 -translate-x-1/2 place-items-center rounded-full bg-brand px-1 text-[10px] leading-none font-bold text-white tabular-nums ring-[1.5px] ring-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>
      {open && (
        <section id="admin-notifications" aria-label="Thông báo chưa đọc"
          className="fixed top-[60px] right-3 flex max-h-[min(70dvh,560px)] w-[min(388px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-sm shadow-lg sm:right-6">
          <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
            <h2 className="flex items-center gap-2 text-base whitespace-nowrap">
              Thông báo
              {inbox.data && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-brand">{total}</span>}
            </h2>
            {total > 0 && !inbox.isError && (
              <button type="button" disabled={readAll.isPending} onClick={() => readAll.mutate(type)}
                aria-label="Đánh dấu tất cả đã đọc"
                className="cursor-pointer py-1 text-xs font-semibold text-brand hover:underline disabled:opacity-50">
                {readAll.isPending ? "Đang cập nhật…" : (
                  <>
                    <span className="hidden min-[380px]:inline">Đánh dấu tất cả đã đọc</span>
                    <span className="min-[380px]:hidden">Đọc tất cả</span>
                  </>
                )}
              </button>
            )}
          </div>
          <div className="flex gap-5 border-b border-neutral-200 px-4" role="group" aria-label="Loại thông báo">
            {filters.map(filter => (
              <button key={filter.label} type="button" aria-pressed={filter.type === type}
                onClick={() => setType(filter.type)}
                className="cursor-pointer border-b-2 border-transparent py-2.5 text-xs text-neutral-500 hover:text-brand aria-pressed:border-brand aria-pressed:text-brand">
                {filter.label}
              </button>
            ))}
          </div>
          {(read.isError || readAll.isError) && (
            <div role="alert" className="flex justify-between gap-2 bg-red-50 px-4 py-2 text-xs font-semibold text-brand">
              Không thể đánh dấu đã đọc. Vui lòng thử lại.
              <button type="button" aria-label="Đóng cảnh báo" className="cursor-pointer"
                onClick={() => { read.reset(); readAll.reset(); }}>×</button>
            </div>
          )}
          <div className="overflow-y-auto overscroll-contain">
            {inbox.isError ? (
              <p role="alert" className="p-5 text-center text-xs font-semibold">
                Không tải được thông báo.{" "}
                <button type="button" onClick={() => void inbox.refetch()}
                  className="cursor-pointer text-brand underline">Thử lại</button>
              </p>
            ) : inbox.isPending || !total ? (
              <p role="status" className="px-4 py-8 text-center text-[13px] font-semibold text-neutral-500">
                {inbox.isPending ? "Đang tải thông báo…" : "Không có thông báo chưa đọc."}
              </p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {inbox.data.items.map(item => {
                  const { to, query } = noticeDestination(item);
                  return (
                    <li key={item.id}>
                      <Link to={to} className="flex gap-3 px-4 py-3.5 hover:bg-neutral-50 focus-visible:-outline-offset-2"
                        onClick={() => {
                          openNotice(item.id, query);
                          setOpen(false);
                        }}>
                        <NoticeIcon type={item.type} />
                        <div className="min-w-0 wrap-anywhere">
                          <p className="text-[13px]">{item.title}</p>
                          <p className="mt-0.5 text-xs leading-5 font-semibold text-neutral-600">{item.message}</p>
                          <time dateTime={item.createdAt} className="mt-1 block text-[11px] font-semibold text-neutral-500">
                            {dateTime.format(new Date(item.createdAt))}
                          </time>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {inbox.data && total > inbox.data.items.length && (
            <p className="border-t border-neutral-100 px-4 py-2.5 text-center text-xs font-semibold text-neutral-500">
              Hiển thị {inbox.data.items.length} trong {total} thông báo chưa đọc
            </p>
          )}
        </section>
      )}
    </div>
  );
}
