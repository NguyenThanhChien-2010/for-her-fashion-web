import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { confirmDemoPayment, isDemoPayment, startPayment, switchOrderToCod } from "../api/payments.api";
import { readOrder } from "../api/orders.api";
import type { Order } from "../types/payment.types";

function getRefreshInterval(order: Order | undefined, updates: number) {
  if (order?.status === "AWAITING_PAYMENT") return 8000;
  if (order?.syncStatus === "PENDING" && !order.kiotOrderCode && updates < 12) return 5000;
  return false;
}

export function usePaymentResult(orderId: string, customer: string) {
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
  return { order, query, payment, demo, switchCod, confirmingDemo };
}
