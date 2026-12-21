import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { shopError } from "@/features/cart/model/customer";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { confirmDemoPayment, isDemoPayment, readOrder, startPayment } from "../checkout.api";

export function OrderReceipt({ orderId, customer }: Readonly<{orderId: string; customer: string}>) {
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
  const demoUrl = payment.data?.status === "PROCESSING" && isDemoPayment(payment.data?.paymentUrl) ? payment.data?.paymentUrl : null;
  const order = query.data;
  if (!order) return <p role="status">{query.isLoading ? "Đang tải đơn hàng…" : shopError(query.error)}
    {!query.isLoading && <button className="ml-3 underline" onClick={() => void query.refetch()}>Tải lại</button>}</p>;
  const awaiting = order.status === "AWAITING_PAYMENT" && order.paymentStatus === "UNPAID";
  const method = order.paymentMethod === "MOMO" ? "MoMo" : "VNPay";
  return <section className="mx-auto max-w-xl rounded-xl border border-neutral-200 p-7 text-center">
    <h1 className="text-2xl font-bold">Đơn hàng{order.kiotOrderCode ? ` ${order.kiotOrderCode}` : ""}</h1>
    {!order.kiotOrderCode && <p className="mt-2 text-sm text-neutral-500">Mã đơn hàng đang chờ đồng bộ.</p>}
    <p className="mt-4">Tổng tiền <strong>{formatCurrency(order.totalAmount)}</strong></p>
    <p role="status" className="mt-3 text-sm">{order.status === "CANCELLED" ? "Đơn hàng đã hủy."
      : order.paymentStatus === "PAID" ? "Đã thanh toán."
      : order.paymentStatus === "NEEDS_RECONCILIATION" ? "Đang đối soát thanh toán."
      : order.paymentMethod === "COD" ? "Đã nhận đơn hàng. Bạn thanh toán khi nhận hàng."
      : "Đơn hàng đang chờ thanh toán."}</p>
    {awaiting && <>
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
    <Link className="mt-6 block text-sm font-bold underline underline-offset-4" to="/products">Tiếp tục mua sắm</Link>
  </section>;
}
