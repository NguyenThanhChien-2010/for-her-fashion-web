import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { shopError } from "@/features/cart/model/customer";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { confirmDemoPayment, isDemoPayment, readOrder, startPayment, switchOrderToCod } from "../checkout.api";

type Order = Awaited<ReturnType<typeof readOrder>>;
type ReceiptState = "cancelled" | "paid" | "cod" | "verifying" | "failed" | "pending";

function getRefreshInterval(order: Order | undefined, updates: number) {
  if (order?.status === "AWAITING_PAYMENT") return 8000;
  if (order?.syncStatus === "PENDING" && !order.kiotOrderCode && updates < 12) return 5000;
  return false;
}

function getReceiptState(order: Order, paymentResult?: string | null): ReceiptState {
  if (order.status === "CANCELLED" || paymentResult === "cancelled") return "cancelled";
  if (order.paymentStatus === "PAID") return "paid";
  if (order.paymentMethod === "COD") return "cod";
  if (order.paymentStatus === "NEEDS_RECONCILIATION" || paymentResult === "success" || paymentResult === "unverified") return "verifying";
  if (paymentResult === "failed") return "failed";
  return "pending";
}

function paymentName(method: Order["paymentMethod"]) {
  if (method === "COD") return "COD";
  if (method === "MOMO") return "MoMo";
  return "VNPay";
}

function receiptHeading(state: ReceiptState) {
  switch (state) {
    case "cod": return "Đặt hàng thành công bằng COD";
    case "paid": return "Kết quả thanh toán thành công";
    case "verifying": return "Kết quả thanh toán Đang xác minh";
    case "failed":
    case "cancelled": return "Kết quả thanh toán Chưa thành công";
    default: return "Kết quả thanh toán";
  }
}

function receiptStatus(state: ReceiptState) {
  switch (state) {
    case "cancelled":
    case "failed": return "Giao dịch thất bại";
    case "paid": return "Đã thanh toán";
    case "cod": return "Chờ xác nhận";
    case "verifying": return "Đang xác minh";
    default: return "Chưa xác nhận";
  }
}

function receiptMessage(state: ReceiptState, order: Order, method: string) {
  const code = order.kiotOrderCode ?? order.code;
  switch (state) {
    case "cod": return `Đơn ${code} đang chờ xác nhận. Vui lòng thanh toán khi nhận hàng.`;
    case "paid": return `For Her Fashion đã xác nhận thanh toán ${method} cho đơn ${code}.`;
    case "verifying": return "Kết quả thanh toán chưa được xác nhận. Vui lòng không thanh toán lại.";
    case "failed": return "Đơn hàng đã được lưu. Bạn có thể thử lại trong thời hạn thanh toán còn lại.";
    case "cancelled": return "Giao dịch đã bị hủy. Đơn hàng vẫn được lưu trong thời hạn thanh toán còn lại.";
    default: return "Đơn hàng đang chờ thanh toán.";
  }
}

function receiptIcon(state: ReceiptState) {
  if (state === "verifying") return "◷";
  if (state === "failed" || state === "cancelled") return "ⓘ";
  return "✓";
}

function receiptEyebrow(state: ReceiptState) {
  if (state === "paid") return "THANH TOÁN THÀNH CÔNG";
  if (state === "verifying") return "ĐANG XÁC MINH THANH TOÁN";
  if (state === "failed" || state === "cancelled") return "THANH TOÁN CHƯA THÀNH CÔNG";
  return "ĐÃ TIẾP NHẬN ĐƠN HÀNG";
}

function receiptTitle(state: ReceiptState) {
  if (state === "verifying") return "Giao dịch đang được xử lý";
  if (state === "failed" || state === "cancelled") return "Giao dịch thất bại";
  return "Cảm ơn bạn đã chọn For Her Fashion";
}

function receiptBadgeClass(state: ReceiptState) {
  if (state === "paid") return "border-emerald-200 bg-emerald-100 text-emerald-800";
  if (state === "failed" || state === "cancelled") return "border-red-500 bg-red-50 text-red-800";
  return "border-amber-300 bg-amber-50 text-amber-800";
}

function ReceiptLoading({ loading, error, onRetry }: Readonly<{ loading: boolean; error: unknown; onRetry: () => void }>) {
  if (loading) return <output>Đang tải đơn hàng…</output>;
  return <p>{shopError(error)} <button className="ml-3 underline" onClick={onRetry}>Tải lại</button></p>;
}

function PaymentControls({
  state, awaiting, demoUrl, demoOpened, setDemoOpened, demo, payment, switchCod, order, onRefresh,
}: Readonly<{
  state: ReceiptState;
  awaiting: boolean;
  demoUrl: string | null;
  demoOpened: boolean;
  setDemoOpened: (value: boolean) => void;
  demo: ReturnType<typeof useMutation<boolean, Error, void>>;
  payment: ReturnType<typeof useMutation<Awaited<ReturnType<typeof startPayment>>, Error, Order>>;
  switchCod: ReturnType<typeof useMutation<Awaited<ReturnType<typeof switchOrderToCod>>, Error, void>>;
  order: Order;
  onRefresh: () => void;
}>) {
  if (!awaiting) return null;

  if (state === "verifying") {
    return <button className="mt-5 w-full rounded-full bg-neutral-900 px-7 py-4 font-bold text-white disabled:opacity-60" disabled={payment.isPending} onClick={onRefresh}>KIỂM TRA LẠI</button>;
  }

  if (state === "failed" || state === "cancelled") {
    return <div className="mt-5 grid gap-3 border-t border-neutral-300 pt-5 sm:grid-cols-2">
      <button disabled={payment.isPending} onClick={() => payment.mutate(order)} className="rounded-full bg-neutral-900 px-6 py-4 text-sm font-bold text-white disabled:opacity-60">{payment.isPending ? "ĐANG KẾT NỐI…" : "THỬ LẠI THANH TOÁN"}</button>
      <button disabled={switchCod.isPending} onClick={() => switchCod.mutate()} className="rounded-full border border-neutral-300 px-6 py-4 text-sm font-bold disabled:opacity-60">{switchCod.isPending ? "ĐANG CẬP NHẬT…" : "ĐỔI SANG COD"}</button>
      {payment.isError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{shopError(payment.error)}</p>}
      {switchCod.isError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{shopError(switchCod.error)}</p>}
    </div>;
  }

  return <div className="mt-5 space-y-3 text-center text-sm">
    {demoUrl ? <>
      <p>VNPay đang ở chế độ thử nghiệm. Không phát sinh giao dịch thật.</p>
      <a className="inline-block underline" href={demoUrl} target="_blank" rel="noopener noreferrer" onClick={() => setDemoOpened(true)}>Mở VNPay thử nghiệm ↗</a>
      {demoOpened && <button className="mx-auto block rounded-full bg-neutral-900 px-5 py-3 font-bold text-white disabled:opacity-50" disabled={demo.isPending || demo.data === true} onClick={() => demo.mutate()}>Xác nhận thanh toán giả lập</button>}
      {demo.isError && <p role="alert">{shopError(demo.error)}</p>}
      {demo.data === false && <p role="alert">Chưa xác nhận được giao dịch thử nghiệm.</p>}
    </> : <button disabled={payment.isPending} onClick={() => payment.mutate(order)} className="rounded-full bg-neutral-900 px-6 py-3 font-bold text-white disabled:opacity-50">{payment.isPending ? "Đang kết nối…" : "Thanh toán qua " + paymentName(order.paymentMethod)}</button>}
    {payment.isError && <p role="alert" className="text-red-700">{shopError(payment.error)}</p>}
    {payment.isSuccess && (payment.data.status === "FAILED" || payment.data.status === "CANCELLED" || !payment.data.paymentUrl?.startsWith("https://")) && <p role="alert" className="text-red-700">Chưa nhận được liên kết thanh toán. Vui lòng kiểm tra lại trạng thái đơn.</p>}
    <button className="mx-auto block underline" onClick={onRefresh}>Kiểm tra thanh toán</button>
  </div>;
}

export function OrderReceipt({ orderId, customer, paymentResult }: Readonly<{ orderId: string; customer: string; paymentResult?: string | null }>) {
  const [attempt, setAttempt] = useState(1);
  const [demoOpened, setDemoOpened] = useState(false);
  const key = `storefront-payment-${orderId}-${attempt}`;
  const query = useQuery({
    queryKey: ["customer-order", customer, orderId],
    queryFn: () => readOrder(orderId),
    refetchOnWindowFocus: "always",
    refetchInterval: q => getRefreshInterval(q.state.data, q.state.dataUpdateCount),
    retry: false,
  });
  const payment = useMutation({
    mutationFn: (order: Order) => startPayment(order, key),
    onSuccess: result => {
      if (result.status === "FAILED" || result.status === "CANCELLED") {
        setAttempt(previous => previous + 1);
      } else if (result.status === "SUCCEEDED") {
        void query.refetch();
      } else if (!isDemoPayment(result.paymentUrl)) {
        if (result.paymentUrl?.startsWith("https://")) window.location.assign(result.paymentUrl);
        else void query.refetch();
      }
    },
  });
  const demo = useMutation({ mutationFn: () => confirmDemoPayment(orderId, key), onSettled: () => query.refetch() });
  const switchCod = useMutation({
    mutationFn: () => switchOrderToCod(orderId, `storefront-cod-switch-${orderId}`),
    onSuccess: () => query.refetch(),
  });
  const order = query.data;
  if (!order) return <ReceiptLoading loading={query.isLoading} error={query.error} onRetry={() => void query.refetch()} />;

  const state = getReceiptState(order, paymentResult);
  const method = paymentName(order.paymentMethod);
  const awaiting = order.status === "AWAITING_PAYMENT" && order.paymentStatus === "UNPAID";
  const demoUrl = payment.data?.status === "PROCESSING" && isDemoPayment(payment.data.paymentUrl) ? payment.data.paymentUrl : null;
  return <div className="w-full">
    <h1 className="mb-8 text-3xl font-bold leading-tight sm:mb-10 sm:text-5xl">{receiptHeading(state)}</h1>
    <section className="mx-auto max-w-[760px] rounded-xl border border-neutral-300 px-5 py-7 sm:px-10 sm:py-10">
      <div className="flex items-center gap-3 text-lg font-bold sm:text-2xl">
        <span aria-hidden="true" className="flex size-8 items-center justify-center text-3xl font-normal">{receiptIcon(state)}</span>
        <span>{receiptEyebrow(state)}</span>
      </div>
      <h2 className="mt-8 text-center text-2xl font-bold leading-snug sm:mt-10 sm:text-4xl">{receiptTitle(state)}</h2>
      <div className="mt-7 flex flex-col gap-4 border-b border-neutral-300 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <output className="text-base text-neutral-500 sm:text-lg">{receiptMessage(state, order, method)}</output>
        <span className={`shrink-0 self-start rounded-full border px-4 py-2 font-semibold sm:self-auto ${receiptBadgeClass(state)}`}>{state === "paid" ? "Đã xác nhận thanh toán" : receiptStatus(state)}</span>
      </div>
      {!order.kiotOrderCode && <p className="mt-3 text-sm text-neutral-500">Mã đơn đang chờ đồng bộ.</p>}
      <dl className="divide-y divide-neutral-200 text-base sm:text-lg">
        <div className="flex items-center justify-between gap-4 py-5"><dt className="text-neutral-500">Mã đơn</dt><dd className="text-right">{order.kiotOrderCode ?? order.code}</dd></div>
        <div className="flex items-center justify-between gap-4 py-5 text-lg font-bold sm:text-2xl"><dt>Tổng tiền</dt><dd>{formatCurrency(order.totalAmount)}</dd></div>
        <div className="flex items-center justify-between gap-4 py-4"><dt className="text-neutral-500">Thanh toán</dt><dd>{method}</dd></div>
        <div className="flex items-center justify-between gap-4 py-4"><dt className="text-neutral-500">Kết quả</dt><dd>{receiptStatus(state)}</dd></div>
      </dl>
      <PaymentControls state={state} awaiting={awaiting} demoUrl={demoUrl} demoOpened={demoOpened} setDemoOpened={setDemoOpened} demo={demo} payment={payment} switchCod={switchCod} order={order} onRefresh={() => void query.refetch()} />
      <div className="mt-5 flex flex-col justify-center gap-3 border-t border-neutral-300 pt-5 sm:flex-row sm:gap-5">
        <Link className="rounded-full bg-neutral-900 px-7 py-4 text-center text-sm font-bold text-white sm:text-base" to="/account?section=orders">XEM CHI TIẾT ĐƠN</Link>
        <Link className="rounded-full border border-neutral-300 px-7 py-4 text-center text-sm font-bold sm:text-base" to="/products">TIẾP TỤC MUA SẮM</Link>
      </div>
    </section>
  </div>;
}
