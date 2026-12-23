import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cartKey } from "@/features/cart/model/cart.store";
import { restartCheckout } from "../checkout.api";
import { shopError } from "@/features/cart/model/customer";
import { PaymentReceipt } from "./PaymentReceipt";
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

function paymentName(method: Order["paymentMethod"]): "VNPay" | "MoMo" | "COD" {
  if (method === "COD") return "COD";
  if (method === "MOMO") return "MoMo";
  return "VNPay";
}

function ReceiptLoading({ loading, error, onRetry }: Readonly<{ loading: boolean; error: unknown; onRetry: () => void }>) {
  if (loading) return <output>Đang tải đơn hàng…</output>;
  return <p>{shopError(error)} <button className="ml-3 underline" onClick={onRetry}>Tải lại</button></p>;
}

function PaymentControls({
  state, awaiting, payment, switchCod, order, customer, refresh,
}: Readonly<{
  customer: string;
  refresh: () => void;
  state: ReceiptState;
  awaiting: boolean;
  payment: ReturnType<typeof useMutation<Awaited<ReturnType<typeof startPayment>>, Error, Order>>;
  switchCod: ReturnType<typeof useMutation<Awaited<ReturnType<typeof switchOrderToCod>>, Error, void>>;
  order: Order;
}>) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const restart = useMutation({
    mutationFn: () => restartCheckout(order.id),
    onError: refresh,
    onSuccess: context => {
      for (const queryKey of [cartKey(customer), ["customer-orders", customer],
        ["customer-order", customer, order.id], ["customer-order-history", customer, order.id]]) {
        void client.invalidateQueries({ queryKey, refetchType: "none" });
      }
      const [item] = context.items;
      const checkoutUrl = context.source === "BUY_NOW" && item
        ? "/checkout?" + new URLSearchParams({ variantId: item.variantId, quantity: String(item.quantity) })
        : "/checkout";
      void navigate(checkoutUrl, { replace: true, state: { restored: {
        customer, context, paymentMethod: order.paymentMethod, address: order.address, promotion: order.promotionType,
      } } });
    },
  });
  if (!awaiting) return null;

  if (state === "failed" || state === "cancelled") {
    const busy = payment.isPending || switchCod.isPending;
    const shape = "rounded-tr-[18px] rounded-bl-[18px] py-3.5 sm:py-[13px]";
    return <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
      <button disabled={busy} onClick={() => payment.mutate(order)}
        className={`flex items-center justify-center gap-3 receipt-action receipt-action-primary px-6 text-sm font-bold disabled:opacity-60 ${shape}`}>
        {payment.isPending ? "ĐANG KẾT NỐI…" : "THỬ LẠI THANH TOÁN"}
        <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M15.5 8A6.6 6.6 0 1 0 15 12M15.5 3v5h-5" />
        </svg>
      </button>
      <button disabled={busy} onClick={() => switchCod.mutate()}
        className={`receipt-action px-6 text-sm font-bold disabled:opacity-60 ${shape}`}>
        {switchCod.isPending ? "ĐANG CẬP NHẬT…" : "ĐỔI SANG COD"}
      </button>
      {payment.isError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{shopError(payment.error)}</p>}
      {switchCod.isError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{shopError(switchCod.error)}</p>}
    </div>;
  }

  return <div className="grid gap-3 text-center text-sm sm:grid-cols-2 sm:gap-4 sm:[&>p]:col-span-2">
    <button disabled={payment.isPending || restart.isPending} onClick={() => payment.mutate(order)}
      className="flex items-center justify-center gap-3 rounded-tr-[18px] rounded-bl-[18px] receipt-action receipt-action-primary py-3.5 font-bold uppercase disabled:opacity-50 sm:py-[13px]">
      {payment.isPending ? "Đang kết nối…" : "Thanh toán qua " + paymentName(order.paymentMethod)}
      <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M1 9h15m-6-6 6 6-6 6" />
      </svg>
    </button>
    <button type="button" disabled={payment.isPending || restart.isPending}
      className="flex items-center justify-center rounded-tr-[18px] rounded-bl-[18px] receipt-action py-3.5 font-bold uppercase sm:py-[13px]"
      onClick={() => restart.mutate()}>{restart.isPending ? "Đang quay lại…" : "Kiểm tra thanh toán"}</button>
    {restart.isError && <p role="alert" className="text-red-700">{shopError(restart.error)}</p>}
    {payment.isError && <p role="alert" className="text-red-700">{shopError(payment.error)}</p>}
    {payment.isSuccess && (payment.data.status === "FAILED" || payment.data.status === "CANCELLED" || !payment.data.paymentUrl?.startsWith("https://")) && <p role="alert" className="text-red-700">Chưa nhận được liên kết thanh toán. Vui lòng kiểm tra lại trạng thái đơn.</p>}
  </div>;
}

export interface ExistingCheckout {
  order: Order;
  busy: boolean;
  error: string | null;
  submit: (method: Order["paymentMethod"]) => void;
}

export function OrderReceipt({ orderId, customer, paymentResult, renderCheckout }: Readonly<{
  orderId: string; customer: string; paymentResult?: string | null;
  renderCheckout?: (checkout: ExistingCheckout) => ReactNode;
}>) {
  const demoStorage = "vnpay-demo:" + customer + ":" + orderId;
  const [demoAttempt, setDemoAttempt] = useState(() => Number(sessionStorage.getItem(demoStorage)) || 0);
  const [attempt, setAttempt] = useState(demoAttempt || 1);
  const key = `storefront-payment-${orderId}-${attempt}`;
  const query = useQuery({
    queryKey: ["customer-order", customer, orderId],
    refetchOnMount: "always",
    queryFn: () => readOrder(orderId),
    refetchOnWindowFocus: "always",
    refetchInterval: q => getRefreshInterval(q.state.data, q.state.dataUpdateCount),
    retry: false,
  });
  const payment = useMutation({
    mutationFn: (order: Order) => startPayment(order, key),
    onSuccess: (result, currentOrder) => {
      if (result.status === "FAILED" || result.status === "CANCELLED") {
        setAttempt(previous => previous + 1);
      } else if (result.status === "SUCCEEDED") {
        void query.refetch();
      } else if (currentOrder.paymentMethod === "VNPAY" && result.status === "PROCESSING" && result.paymentUrl && isDemoPayment(result.paymentUrl)) {
        sessionStorage.setItem(demoStorage, String(attempt));
        setDemoAttempt(attempt);
        window.location.assign(result.paymentUrl);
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
  const confirmingDemo = Boolean(demoAttempt && order?.paymentMethod === "VNPAY" &&
    order.status === "AWAITING_PAYMENT" && order.paymentStatus === "UNPAID");
  useEffect(() => {
    if (order && !confirmingDemo) sessionStorage.removeItem(demoStorage);
  }, [order, confirmingDemo, demoStorage]);
  if (!order || (renderCheckout && (!query.isFetchedAfterMount || query.isError))) {
    return <ReceiptLoading loading={query.isFetching} error={query.error} onRetry={() => void query.refetch()} />;
  }

  const state = getReceiptState(order, paymentResult);
  const method = paymentName(order.paymentMethod);
  const awaiting = order.status === "AWAITING_PAYMENT" && order.paymentStatus === "UNPAID";
  const controls = <PaymentControls state={state} awaiting={awaiting} payment={payment} switchCod={switchCod}
    order={order} customer={customer} refresh={() => void query.refetch()} />;
  if (renderCheckout) {
    if (!awaiting || state !== "pending" || confirmingDemo) {
      return <Navigate replace to={`/payment-result?orderId=${encodeURIComponent(orderId)}`} />;
    }
    return renderCheckout({
      order,
      busy: payment.isPending || switchCod.isPending,
      error: payment.error || switchCod.error ? shopError(payment.error ?? switchCod.error)
        : payment.data && payment.data.status !== "SUCCEEDED" &&
          (payment.data.status === "FAILED" || payment.data.status === "CANCELLED" || !payment.data.paymentUrl?.startsWith("https://"))
          ? "Chưa nhận được liên kết thanh toán. Vui lòng thử lại." : null,
      submit: method => method === "COD" ? switchCod.mutate() : payment.mutate(order),
    });
  }
  if (confirmingDemo && (state === "pending" || state === "failed" || state === "cancelled")) {
    return (
      <PaymentReceipt state="pending" method={method} code={order.kiotOrderCode ?? order.code}
        total={order.totalAmount} syncing={!order.kiotOrderCode} demoMode>
        <button type="button" disabled={demo.isPending || demo.data === true}
          onClick={() => demo.mutate()}
          className="w-full rounded-tr-[18px] rounded-bl-[18px] receipt-action receipt-action-primary px-4 py-3.5 text-sm font-bold uppercase disabled:opacity-60 sm:py-[13px]">
          {demo.isPending || demo.data === true ? "Đang xác nhận…" : "Xác nhận thanh toán giả lập"}
        </button>
        {demo.isError && <p role="alert" className="mt-3 text-sm text-red-700">{shopError(demo.error)}</p>}
        {demo.data === false && <p role="alert" className="mt-3 text-sm text-red-700">Chưa xác nhận được giao dịch thử nghiệm.</p>}
      </PaymentReceipt>
    );
  }
  if (state === "verifying") {
    return (
      <PaymentReceipt state={state} method={method} code={order.kiotOrderCode ?? order.code}
        total={order.totalAmount} syncing={!order.kiotOrderCode}>
        <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()}
          className="flex w-full items-center justify-center gap-3 rounded-tr-[18px] rounded-bl-[18px] receipt-action receipt-action-primary px-6 py-3.5 text-[13px] font-bold disabled:opacity-60 sm:py-[13px] sm:text-sm">
          {query.isFetching ? "ĐANG KIỂM TRA…" : "KIỂM TRA LẠI"}
          <svg className={query.isFetching ? "motion-safe:animate-spin" : undefined} aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M15.5 8A6.6 6.6 0 1 0 15 12M15.5 3v5h-5" />
          </svg>
        </button>
        {query.isRefetchError && <p role="alert" className="mt-3 text-sm text-red-700">{shopError(query.error)}</p>}
      </PaymentReceipt>
    );
  }
  return (
    <PaymentReceipt state={state} method={method} code={order.kiotOrderCode ?? order.code}
      total={order.totalAmount} syncing={!order.kiotOrderCode}>
      {awaiting && (state === "failed" || state === "pending" || state === "cancelled") ? controls : null}
    </PaymentReceipt>
  );
}
