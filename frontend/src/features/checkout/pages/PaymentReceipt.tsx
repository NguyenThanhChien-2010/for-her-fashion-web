import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatCurrency } from "@/shared/lib/formatCurrency";

function ReceiptIcon({ state }: Pick<PaymentReceiptProps, "state">) {
  const online = state !== "cod";
  const [color, background, symbol] = state === "verifying" || state === "pending"
    ? ["#b57209", "#fff6e4", "M68 53v8l5 3"]
    : state === "failed" || state === "cancelled"
      ? ["#b32032", "#fff0f1", "M63.5 56.5l9 9m0-9-9 9"]
      : ["#22644b", "#eff7f2", "m62 61 4 4 8-9"];
  return (
    <svg aria-hidden="true" className="mx-auto h-[74px] w-auto" width="104" height="88" viewBox="0 0 104 88" fill="none">
      <circle cx="50" cy="44" r="42" fill={background} />
      <g stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {online ? <>
          <rect x="23" y="25" width="54" height="36" rx="5" fill="white" />
          <path d="M23 35h54m-46 16h10m5 0h3" />
          <path d="M24 38h52" strokeWidth="4" />
        </> : <>
          <path d="M30 32H69L72 66H27Z" fill="white" />
          <path d="M40 36V26a9.5 9.5 0 0119 0v10" />
        </>}
        <circle cx="68" cy="61" r="15" fill={color} stroke="white" />
        <path d={symbol} stroke="white" />
        <path d="M11 24h8m-4-4v8m65-8h10m-5-5v10M10 57h4m-2-2v4" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

interface PaymentReceiptProps {
  state: "cod" | "paid" | "failed" | "cancelled" | "verifying" | "pending";
  demoMode?: boolean;
  children?: ReactNode;
  code: string;
  total: number;
  syncing: boolean;
  method: "VNPay" | "MoMo" | "COD";
}

export function PaymentReceipt({ code, total, syncing, method, state, demoMode, children }: Readonly<PaymentReceiptProps>) {
  const online = method !== "COD";
  const showSecondaryLinks = state !== "paid" && state !== "cod";
  const hasCode = code && code !== "Chờ đồng bộ";
  const [heading, amountLabel] = {
    cancelled: children ? ["Giao dịch đã hủy", "Số tiền cần thanh toán"] : ["Đã hủy", "Tổng tiền"],
    pending: ["Đơn hàng chờ thanh toán", "Số tiền cần thanh toán"],
    verifying: ["Đang xác minh thanh toán", "Số tiền giao dịch"],
    failed: ["Thanh toán chưa thành công", "Số tiền cần thanh toán"],
    paid: ["Thanh toán thành công!", "Số tiền đã thanh toán"],
    cod: ["Đặt hàng thành công!", "Cần trả khi nhận hàng"],
  }[state];
  const badge = {
    cancelled: ["Đã hủy", "bg-[#ffecee] text-[#a7192d]", "bg-[#ce3044]"],
    pending: ["Chờ thanh toán", "bg-[#fff4dd] text-[#895006]", "bg-[#db9013]"],
    verifying: ["Đang xác minh", "bg-[#fff4dd] text-[#895006]", "bg-[#db9013]"],
    paid: ["Đã thanh toán", "bg-[#e6f6ed] text-[#176046]", "bg-[#219364]"],
    cod: ["Chờ xác nhận", "bg-[#fff4dd] text-[#905506]", "bg-[#d99016]"],
    failed: ["Thất bại", "bg-[#ffecee] text-[#a7192d]", "bg-[#ce3044]"],
  }[state];
  return (
    <div className="payment-receipt mx-auto text-center text-[#191919] -mt-[15px] max-w-[560px]">
      <ReceiptIcon state={state} />
      <h1 data-compact={showSecondaryLinks} className="mt-[17px] mb-2.5 text-[26px] data-[compact=true]:max-sm:text-[23px] leading-[1.3] font-bold tracking-[-.035em] sm:leading-[1.3] sm:text-[32px]">
        {heading}
      </h1>
      <p className={`px-3 text-sm leading-[1.7] text-[#585858] sm:px-0 ${state === "pending" && !demoMode ? "sm:text-[13px] text-balance" : ""}`}>
        {{
          cancelled: children ? "Bạn có thể thử lại hoặc đổi sang thanh toán khi nhận hàng." : "Vui lòng xem chi tiết đơn hàng để kiểm tra trạng thái hiện tại.",
          verifying: <>FOR HER đang kiểm tra giao dịch với {method}.<br />Vui lòng không thanh toán lại để tránh bị trừ tiền hai lần.</>,
          pending: demoMode ? "VNPay đang ở chế độ thử nghiệm. Không phát sinh giao dịch thật." : children ? `FOR HER đã nhận đơn hàng của bạn. Vui lòng hoàn tất thanh toán qua ${method}.` : "Vui lòng xem chi tiết đơn hàng để kiểm tra trạng thái hiện tại.",
          failed: children ? "Đơn hàng đã được lưu. Bạn có thể thử lại hoặc thanh toán khi nhận hàng." : "Vui lòng xem chi tiết đơn hàng để kiểm tra trạng thái hiện tại.",
          paid: "Cảm ơn bạn đã chọn FOR HER. Bạn không cần trả thêm khi nhận hàng.",
          cod: "Cảm ơn bạn đã chọn FOR HER. Chúng tôi đã nhận được đơn hàng của bạn.",
        }[state]}
      </p>
      <section aria-label="Thông tin đơn hàng" className="mt-6 mb-[18px] overflow-hidden rounded-2xl border border-[#dedede] text-left text-[13px] sm:text-sm sm:mt-7">
        <div className="flex items-center justify-between gap-2.5 border-b border-[#e8e8e8] px-[15px] py-[18px] sm:px-6 sm:py-[17px]">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold wrap-anywhere sm:text-base">{hasCode ? `Đơn hàng #${code}` : "Mã đơn đang chờ đồng bộ"}</h2>
            {syncing && hasCode && <p className="mt-1 text-xs text-neutral-500">Mã đơn đang chờ đồng bộ.</p>}
          </div>
          <span className={`flex shrink-0 items-center gap-[7px] rounded-full px-[9px] py-1.5 text-[11px] font-semibold sm:px-[13px] sm:py-[7px] sm:text-[13px] ${badge[1]}`}>
            <span className={`size-[7px] rounded-full ${badge[2]}`} />
            {badge[0]}
          </span>
        </div>
        <dl>
          <div className={`flex justify-between gap-1.5 px-[15px] py-[18px] ${online ? "flex-wrap" : "max-sm:flex-col"} sm:px-6 sm:py-5`}>
            <dt className="text-[#626262]">Phương thức thanh toán</dt>
            <dd className="font-semibold">{online ? method : "Thanh toán khi nhận hàng (COD)"}</dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#f8f7f5] px-[15px] py-[18px] font-semibold sm:text-base sm:px-6 sm:py-[17px]">
            <dt>{amountLabel}</dt>
            <dd className="text-xl font-bold sm:leading-normal sm:text-2xl">{formatCurrency(total)}</dd>
          </div>
        </dl>
      </section>
      {children}
      {demoMode || state === "pending" ? null : showSecondaryLinks ? (
        <nav aria-label="Liên kết đơn hàng" className="mt-[26px] flex flex-wrap justify-center gap-6 text-[13px] font-semibold underline underline-offset-4">
          <Link to="/account?section=orders">Xem chi tiết đơn</Link>
          <Link to="/products">Tiếp tục mua sắm</Link>
        </nav>
      ) : <nav aria-label="Sau khi đặt hàng" className="grid gap-3 text-[13px] font-bold uppercase sm:grid-cols-2 sm:gap-4 sm:text-sm">
        <Link to="/account?section=orders" className="flex items-center justify-center gap-3 rounded-tr-[18px] rounded-bl-[18px] receipt-action receipt-action-primary py-3.5 sm:py-[13px]">
          Xem chi tiết đơn
          <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M1 9h15m-6-6 6 6-6 6" />
          </svg>
        </Link>
        <Link to="/products" className="rounded-tr-[18px] rounded-bl-[18px] receipt-action py-3.5 sm:py-[13px]">
          Tiếp tục mua sắm
        </Link>
      </nav>}
    </div>
  );
}
