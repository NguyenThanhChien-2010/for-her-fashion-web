import { formatCurrency } from "@/shared/lib/formatCurrency";
import "../styles/voucher-ticket.css";
import type { Selection } from "../types/vouchers.types";
import { useVouchers } from "../hooks/useVouchers";

const expiry = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
});

export function VoucherList({ selection }: { selection?: Selection }) {
  const placement = selection ? "checkout" : "wallet";
  const { query, copied, copyFailed, copy } = useVouchers(placement);
  if (query.isPending) return <p role="status" className="py-6 text-sm">Đang tải mã ưu đãi…</p>;
  if (query.isError) return <p role="alert" className="py-6 text-sm">Không thể tải mã ưu đãi.{" "}
    <button type="button" className="underline" onClick={() => void query.refetch()}>Thử lại</button></p>;
  const offers = query.data;
  if (!offers.length) return <p className="py-8 text-center text-sm text-neutral-500">Hiện chưa có mã ưu đãi nào.</p>;
  return (
    <div className={selection ? "py-2" : "@container mt-5"}>
      {copyFailed && <p role="alert" className="mb-3 text-sm text-red-700">Không thể sao chép tự động. Hãy chọn mã để sao chép thủ công.</p>}
      <ul aria-label={selection ? "Mã ưu đãi có sẵn" : undefined} className={selection ? "grid gap-3" : "grid max-w-[1532px] grid-cols-1 gap-4 @min-[560px]:grid-cols-2 @min-[840px]:grid-cols-3"}>
        {offers.map(v => {
          const missing = selection ? v.minSubtotal - selection.subtotal : 0;
          const details = (
            <span className="voucher-info block min-w-0 flex-1 space-y-1 p-4 text-xs leading-5 text-neutral-600">
              <span className={selection ? "voucher-heading" : "block space-y-1"}>
                <strong className="flex items-center gap-2 select-all break-all text-base font-bold text-[#b31f29]">
                  <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 5h16a1 1 0 0 1 1 1v4a2 2 0 0 0 0 4v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4a2 2 0 0 0 0-4V6a1 1 0 0 1 1-1ZM9 15l6-6M9 9h.1M15 15h.1" />
                  </svg>
                  {v.code}
                </strong>
                <span className="block text-sm font-semibold text-neutral-900">Giảm {v.percent}%{v.maxDiscountAmount !== null && <> tối đa <span className="whitespace-nowrap">{formatCurrency(v.maxDiscountAmount)}</span></>}</span>
              </span>
              <span className="block">{v.minSubtotal ? "Đơn từ " + formatCurrency(v.minSubtotal) : "Không yêu cầu giá trị đơn tối thiểu"}</span>
              <span className="flex items-center gap-1.5">
                <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 3" />
                </svg>
                <span>Hết hạn <time dateTime={v.endsAt}>{expiry.format(new Date(v.endsAt))}</time></span>
              </span>
              {missing > 0 && <span className="block text-[#a51b27]">Mua thêm {formatCurrency(missing)} để áp dụng</span>}
            </span>
          );
          if (selection) return (
            <li key={v.code}>
              <label className="voucher-ticket voucher-choice cursor-pointer has-disabled:cursor-not-allowed">
                {details}
                <span className="voucher-ticket-action">
                  <input type="checkbox" name="availableVoucher" value={v.code}
                    className="size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-neutral-400 checked:border-neutral-900 checked:bg-neutral-900 checked:shadow-[inset_0_0_0_2px_white] disabled:cursor-not-allowed disabled:opacity-50 forced-colors:appearance-auto"
                    disabled={missing > 0}
                    checked={missing <= 0 && selection.value.trim().toUpperCase() === v.code}
                    onChange={event => selection.onSelect(event.currentTarget.checked ? v.code : "")} />
                </span>
              </label>
            </li>
          );
          return (
            <li key={v.code} className="voucher-ticket">
              {details}
              <div className="voucher-ticket-action">
                <button type="button" aria-live="polite"
                  className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-neutral-900 bg-neutral-900 px-4 text-xs font-semibold text-white transition-colors enabled:hover:bg-white enabled:hover:text-neutral-900 disabled:opacity-40"
                  onClick={() => void copy(v.code)}>
                    <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      {copied === v.code ? <path d="m4 12 5 5L20 6" /> : <>
                        <rect x="9" y="9" width="13" height="13" rx="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </>}
                    </svg>
                  {copied === v.code ? "Đã sao chép" : "Sao chép"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
