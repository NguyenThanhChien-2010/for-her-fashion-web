import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { shopError } from "@/features/cart/model/customer";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { confirmDemoPayment, isDemoPayment, readOrder, startPayment, switchOrderToCod } from "../checkout.api";

export function OrderReceipt({ orderId, customer, paymentResult }: Readonly<{orderId: string; customer: string; paymentResult?: string | null}>) {
  const [attempt, setAttempt] = useState(1);
  const key = "storefront-payment-" + orderId + "-" + attempt;
  const [demoOpened, setDemoOpened] = useState(false);
  const query = useQuery({
    queryKey: ["customer-order", customer, orderId],
    queryFn: () => readOrder(orderId),
    refetchOnWindowFocus: "always",
    refetchInterval: q => {
      const order = q.state.data;
      if (order?.status === "AWAITING_PAYMENT") return 8000;
      const waitingForCode = order?.syncStatus === "PENDING" && !order.kiotOrderCode;
      return waitingForCode && q.state.dataUpdateCount < 12 ? 5000 : false;
    },
    retry: false,
  });
  const payment = useMutation({
    mutationFn: (order: Awaited<ReturnType<typeof readOrder>>) => startPayment(order, key),
    onSuccess: result => {
      if (result.status === "FAILED" || result.status === "CANCELLED") {
        setAttempt(previous => previous + 1);
        return;
      }
      if (result.status === "SUCCEEDED") {
        void query.refetch();
        return;
      }
      if (isDemoPayment(result.paymentUrl)) return;
      if (result.paymentUrl?.startsWith("https://")) window.location.assign(result.paymentUrl);
      else void query.refetch();
    },
  });
  const demo = useMutation({
    mutationFn: () => confirmDemoPayment(orderId, key),
    onSettled: () => query.refetch(),
  });
  const switchCod = useMutation({
    mutationFn: () => switchOrderToCod(orderId, "storefront-cod-switch-" + orderId),
    onSuccess: () => query.refetch(),
  });
  const demoUrl = payment.data?.status === "PROCESSING" && isDemoPayment(payment.data?.paymentUrl) ? payment.data?.paymentUrl : null;
  const order = query.data;
  if (!order) return <p role="status">{query.isLoading ? "Đang tải đơn hàng…" : shopError(query.error)}
    {!query.isLoading && <button className="ml-3 underline" onClick={() => void query.refetch()}>Tải lại</button>}</p>;
  const awaiting = order.status === "AWAITING_PAYMENT" && order.paymentStatus === "UNPAID";
  const method = order?.paymentMethod === "MOMO" ? "MoMo" : "VNPay";
  const resultMessage = order.paymentStatus === "PAID" ? "Thanh toán thành công."
    : order.paymentStatus === "NEEDS_RECONCILIATION" ? "Giao dịch đã nhận và đang được đối soát."
    : paymentResult === "failed" ? "Thanh toán chưa hoàn tất. Bạn có thể thử lại bên dưới."
    : paymentResult === "cancelled" ? "Bạn đã hủy giao dịch thanh toán."
    : paymentResult === "success" ? "Đang chờ hệ thống xác nhận giao dịch từ cổng thanh toán…"
    : order.status === "CANCELLED" ? "Đơn hàng đã hủy."
    : order.paymentMethod === "COD" ? "Đã nhận đơn hàng. Bạn thanh toán khi nhận hàng."
    : "Đơn hàng đang chờ thanh toán.";
  const isCod = order.paymentMethod === "COD";
  const isPaid = order.paymentStatus === "PAID";
  const isVerifying = !isCod && !isPaid && (order.paymentStatus === "NEEDS_RECONCILIATION" || paymentResult === "success" || paymentResult === "unverified");
  const isFailed = !isCod && !isPaid && !isVerifying && (paymentResult === "failed" || paymentResult === "cancelled");
  const isCancelled = order.status === "CANCELLED" || paymentResult === "cancelled";
  const heading = isCod ? "Đặt hàng thành công bằng COD" : isPaid ? "Kết quả thanh toán thành công" : isVerifying ? "Kết quả thanh toán Đang xác minh" : isFailed ? "Kết quả thanh toán Chưa thành công" : "Kết quả thanh toán";
  const status = isCancelled ? "Giao dịch thất bại" : isPaid ? "Đã thanh toán" : isCod ? "Chờ xác nhận" : isVerifying ? "Đang xác minh" : isFailed ? "Giao dịch thất bại" : "Chưa xác nhận";
  const methodName = order.paymentMethod === "COD" ? "COD" : order.paymentMethod === "MOMO" ? "MoMo" : "VNPay";
  const confirmationText = isCod
    ? `Đơn ${order.kiotOrderCode ?? order.code} đang chờ xác nhận. Vui lòng thanh toán khi nhận hàng.`
    : isPaid
      ? `For Her Fashion đã xác nhận thanh toán ${methodName} cho đơn ${order.kiotOrderCode ?? order.code}.`
      : isVerifying
        ? "Kết quả thanh toán chưa được xác nhận. Vui lòng không thanh toán lại."
      : isFailed
        ? "Đơn hàng đã được lưu. Bạn có thể thử lại trong thời hạn thanh toán còn lại."
      : resultMessage;
  return <div className="w-full">
    <h1 className="mb-8 text-3xl font-bold leading-tight sm:mb-10 sm:text-5xl">{heading}</h1>
    <section className="mx-auto max-w-[760px] rounded-xl border border-neutral-300 px-5 py-7 sm:px-10 sm:py-10">
      <div className="flex items-center gap-3 text-lg font-bold sm:text-2xl">
        <span aria-hidden="true" className="flex size-8 items-center justify-center text-3xl font-normal">{isVerifying ? "◷" : isFailed ? "ⓘ" : "✓"}</span>
        <span>{isPaid ? "THANH TOÁN THÀNH CÔNG" : isVerifying ? "ĐANG XÁC MINH THANH TOÁN" : isFailed ? "THANH TOÁN CHƯA THÀNH CÔNG" : "ĐÃ TIẾP NHẬN ĐƠN HÀNG"}</span>
      </div>
      <h2 className="mt-8 text-center text-2xl font-bold leading-snug sm:mt-10 sm:text-4xl">{isVerifying ? "Giao dịch đang được xử lý" : isFailed ? "Giao dịch thất bại" : "Cảm ơn bạn đã chọn For Her Fashion"}</h2>
      <div className="mt-7 flex flex-col gap-4 border-b border-neutral-300 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="text-base text-neutral-500 sm:text-lg">{confirmationText}</p>
        <span className={`shrink-0 self-start rounded-full border px-4 py-2 font-semibold sm:self-auto ${isPaid ? "border-emerald-200 bg-emerald-100 text-emerald-800" : isFailed ? "border-red-500 bg-red-50 text-red-800" : "border-amber-300 bg-amber-50 text-amber-800"}`}>{isPaid ? "Đã xác nhận thanh toán" : status}</span>
      </div>
      {!order.kiotOrderCode && <p className="mt-3 text-sm text-neutral-500">Mã đơn đang chờ đồng bộ.</p>}
      <dl className="divide-y divide-neutral-200 text-base sm:text-lg">
        <div className="flex items-center justify-between gap-4 py-5"><dt className="text-neutral-500">Mã đơn</dt><dd className="text-right">{order.kiotOrderCode ?? order.code}</dd></div>
        <div className="flex items-center justify-between gap-4 py-5 text-lg font-bold sm:text-2xl"><dt>Tổng tiền</dt><dd>{formatCurrency(order.totalAmount)}</dd></div>
        <div className="flex items-center justify-between gap-4 py-4"><dt className="text-neutral-500">Thanh toán</dt><dd>{methodName}</dd></div>
        <div className="flex items-center justify-between gap-4 py-4"><dt className="text-neutral-500">Kết quả</dt><dd>{isPaid ? "Đã thanh toán" : isCod ? "Chưa thanh toán" : isFailed ? "Thất bại" : status}</dd></div>
      </dl>
    {isFailed && awaiting && <div className="mt-5 grid gap-3 border-t border-neutral-300 pt-5 sm:grid-cols-2">
      <button disabled={payment.isPending} onClick={() => payment.mutate(order)} className="rounded-full bg-neutral-900 px-6 py-4 text-sm font-bold text-white disabled:opacity-60 sm:text-base">{payment.isPending ? "ĐANG KẾT NỐI…" : "THỬ LẠI THANH TOÁN"}</button>
      <button disabled={switchCod.isPending} onClick={() => switchCod.mutate()} className="rounded-full border border-neutral-300 px-6 py-4 text-sm font-bold disabled:opacity-60 sm:text-base">{switchCod.isPending ? "ĐANG CẬP NHẬT…" : "ĐỔI SANG COD"}</button>
      {payment.isError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{shopError(payment.error)}</p>}
      {switchCod.isError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{shopError(switchCod.error)}</p>}
    </div>}
    {awaiting && !isVerifying && !isFailed && <>
      {demoUrl ? <div className="mt-5 space-y-3 text-sm">
        <p>VNPay đang ở chế độ thử nghiệm. Không phát sinh giao dịch thật.</p>
        <a className="inline-block underline" href={demoUrl} target="_blank" rel="noopener noreferrer" onClick={() => setDemoOpened(true)}>Mở VNPay thử nghiệm ↗</a>
        {demoOpened && <button className="mx-auto block cursor-pointer rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50"
          disabled={demo.isPending || demo.data === true} onClick={() => demo.mutate()}>Xác nhận thanh toán giả lập</button>}
        {demo.isError && <p role="alert">{shopError(demo.error)}</p>}
        {demo.data === false && <p role="alert">Chưa xác nhận được giao dịch thử nghiệm.</p>}
      </div> : <button disabled={payment.isPending} onClick={() => payment.mutate(order)}
        className="mt-6 cursor-pointer rounded-bl-2xl rounded-tr-2xl bg-neutral-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">
        {payment.isPending ? "Đang kết nối…" : "Thanh toán qua " + method}
      </button>}
      {payment.isError && <p role="alert" className="mt-3 text-sm text-red-700">{shopError(payment.error)}</p>}
      {payment.isSuccess && (payment.data.status === "FAILED" || payment.data.status === "CANCELLED" || !payment.data.paymentUrl?.startsWith("https://")) &&
        <p role="alert" className="mt-3 text-sm text-red-700">Chưa nhận được liên kết thanh toán. Vui lòng kiểm tra lại trạng thái đơn.</p>}
      <button className="mx-auto mt-4 block cursor-pointer text-sm underline" onClick={() => void query.refetch()}>Kiểm tra thanh toán</button>
    </>}
      <div className="mt-5 flex flex-col justify-center gap-3 border-t border-neutral-300 pt-5 sm:flex-row sm:gap-5">
        {isVerifying && <button className="w-full rounded-full bg-neutral-900 px-7 py-4 text-center text-sm font-bold text-white disabled:opacity-60 sm:text-base" disabled={query.isFetching} onClick={() => void query.refetch()}>{query.isFetching ? "ĐANG KIỂM TRA…" : "KIỂM TRA LẠI"}</button>}
      </div>
      <div className="flex flex-col justify-center gap-3 pt-3 sm:flex-row sm:gap-5">
        <Link className="rounded-full bg-neutral-900 px-7 py-4 text-center text-sm font-bold text-white sm:text-base" to="/account?section=orders">XEM CHI TIẾT ĐƠN</Link>
        <Link className="rounded-full border border-neutral-300 px-7 py-4 text-center text-sm font-bold sm:text-base" to="/products">TIẾP TỤC MUA SẮM</Link>
      </div>
    </section>
  </div>;
}
