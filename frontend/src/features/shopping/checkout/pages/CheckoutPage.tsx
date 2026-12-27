import { Link, useLocation } from "react-router-dom";
import { useCustomerId } from "@/features/shopping/cart/hooks/useCustomerId";
import { shopError } from "@/features/shopping/cart/api/customer.api";
import { OrderReceipt } from "../components/OrderReceipt";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { CheckoutForm } from "../components/CheckoutForm";
import { useCheckout } from "../hooks/useCheckout";

export function CheckoutPage() {
  const customer = useCustomerId();
  const {search} = useLocation();
  const orderId = new URLSearchParams(search).get("orderId");
  return <>
    <HomeHeader breadcrumb="Thanh toán" />
    <main className="content-logo-axis site-shell site-gutter min-h-[55vh] pt-[21px] pb-10 sm:pb-14">
      {!customer ? <Link className="underline" to="/account" state={{cartReturnTo: "/checkout" + search}}>Đăng nhập để thanh toán</Link>
        : orderId ? <OrderReceipt key={customer + ":" + orderId} customer={customer} orderId={orderId}
            renderCheckout={existing => <CheckoutForm customer={customer} existing={existing} />} />
        : <CheckoutSession key={customer + search} customer={customer} />}
    </main>
    <SiteFooter />
  </>;
}

function CheckoutSession({customer}: Readonly<{customer: string}>) {
  const { context, session, addresses, restored } = useCheckout(customer);
  if (!context) return <div className="text-center">
    <p role="status">{session.isLoading ? "Đang kiểm tra sản phẩm…" : shopError(session.error)}</p>
    <Link to="/cart" className="mt-5 block underline">Quay lại giỏ hàng</Link>
  </div>;
  if (addresses.isLoading) return <p role="status" className="text-center">Đang tải thông tin nhận hàng…</p>;
  return <CheckoutForm key={context.id} context={context} customer={customer} addresses={addresses.data} restored={restored} />;
}
