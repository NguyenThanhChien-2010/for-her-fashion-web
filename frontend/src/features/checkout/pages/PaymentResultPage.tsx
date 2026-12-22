import { Link, useSearchParams } from "react-router-dom";
import { useCustomerId } from "@/features/cart/model/customer";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { OrderReceipt } from "./OrderReceipt";

export function PaymentResultPage() {
  const customer = useCustomerId();
  const [params] = useSearchParams();
  const orderId = params.get("orderId");
  const paymentResult = params.get("result");

  return <>
    <HomeHeader breadcrumb="Kết quả thanh toán" />
    <main className="content-logo-axis site-shell site-gutter min-h-[55vh] py-10 sm:py-14">
      {!orderId ? (
        <section className="mx-auto max-w-xl rounded-xl border border-neutral-200 p-7 text-center">
          <h1 className="text-2xl font-bold">Chưa xác định được đơn hàng</h1>
          <p role="status" className="mt-3 text-sm text-neutral-600">Vui lòng mở đơn hàng trong tài khoản để kiểm tra trạng thái thanh toán.</p>
          <Link className="mt-6 inline-block font-bold underline" to="/account">Mở tài khoản</Link>
        </section>
      ) : !customer ? (
        <Link className="underline" to="/account" state={{ cartReturnTo: `/payment-result?orderId=${encodeURIComponent(orderId)}&result=${encodeURIComponent(paymentResult ?? "")}` }}>
          Đăng nhập để xem kết quả thanh toán
        </Link>
      ) : (
        <OrderReceipt key={`${customer}:${orderId}`} customer={customer} orderId={orderId} paymentResult={paymentResult} />
      )}
    </main>
    <SiteFooter />
  </>;
}
