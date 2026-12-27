import { Link, useSearchParams } from "react-router-dom";
import { useCustomerId } from "@/features/shopping/cart/hooks/useCustomerId";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { OrderReceipt } from "../components/OrderReceipt";

function PaymentResultContent({ orderId, customer, paymentResult }: Readonly<{ orderId: string | null; customer: string | null; paymentResult: string | null }>) {
  if (!orderId) {
    return <section className="mx-auto max-w-xl rounded-xl border border-neutral-200 p-7 text-center">
      <h1 className="text-2xl font-bold">Chưa xác định được đơn hàng</h1>
      <output className="mt-3 block text-sm text-neutral-600">Vui lòng mở đơn hàng trong tài khoản để kiểm tra trạng thái thanh toán.</output>
      <Link className="mt-6 inline-block font-bold underline" to="/account">Mở tài khoản</Link>
    </section>;
  }

  if (!customer) {
    return <Link className="underline" to="/account" state={{ cartReturnTo: `/payment-result?orderId=${encodeURIComponent(orderId)}&result=${encodeURIComponent(paymentResult ?? "")}` }}>
      Đăng nhập để xem kết quả thanh toán
    </Link>;
  }

  return <OrderReceipt key={`${customer}:${orderId}`} customer={customer} orderId={orderId} paymentResult={paymentResult} />;
}

export function PaymentResultPage() {
  const customer = useCustomerId();
  const [params] = useSearchParams();
  const orderId = params.get("orderId");
  const paymentResult = params.get("result");

  return <>
    <HomeHeader breadcrumb="Kết quả thanh toán" />
    <main className="content-logo-axis site-shell site-gutter min-h-[55vh] py-10 sm:py-14">
      <PaymentResultContent orderId={orderId} customer={customer} paymentResult={paymentResult} />
    </main>
    <SiteFooter />
  </>;
}
