import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useCartStore } from "@/features/cart/model/cart.store";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PaymentLogo } from "@/shared/components/PaymentLogo";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";

type PaymentMethod = "VNPAY" | "MOMO" | "COD";
type PromotionChoice = "NONE" | "MEMBER" | "BIRTHDAY";

const shippingFee = 30000;

function SectionNumber({ children }: { children: string }) {
  return <span className="flex size-7 shrink-0 items-center justify-center rounded border border-neutral-200 bg-neutral-50 text-[0.65rem] font-bold">{children}</span>;
}

export function CheckoutPage() {
  const cartItems = useCartStore((state) => state.items);
  const selectedItems = useMemo(() => cartItems.filter((item) => item.selected), [cartItems]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [promotionChoice, setPromotionChoice] = useState<PromotionChoice>("NONE");
  const [confirmed, setConfirmed] = useState(false);
  const [feedback, setFeedback] = useState("");

  const subtotal = selectedItems.reduce((total, item) => total + item.unitPrice * item.quantity, 0);
  const total = subtotal + (selectedItems.length ? shippingFee : 0);

  const submitOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!confirmed) {
      setFeedback("Vui lòng xác nhận thông tin nhận hàng và số tiền thanh toán.");
      return;
    }
    setFeedback(paymentMethod === "VNPAY"
      ? "Đã chọn VNPay. Cổng thanh toán sẽ được mở khi kết nối đơn hàng với backend."
      : "Thông tin đặt hàng đã hợp lệ. Chức năng tạo đơn thật đang chờ kết nối backend.");
  };

  if (!selectedItems.length) {
    return (
      <div className="min-h-screen bg-white text-neutral-900">
        <HomeHeader />
        <main className="site-shell site-gutter py-20 text-center">
          <h1 className="text-2xl font-bold">Chưa có sản phẩm để thanh toán</h1>
          <p className="mt-3 text-sm text-neutral-500">Hãy chọn ít nhất một sản phẩm trong giỏ hàng.</p>
          <Link to="/cart" className="mt-7 inline-flex min-h-12 items-center border border-neutral-900 bg-neutral-900 px-7 text-xs font-bold uppercase text-white transition-colors duration-200 hover:bg-white hover:text-neutral-900">Quay lại giỏ hàng</Link>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <HomeHeader />
      <main className="site-shell site-gutter py-10 sm:py-14">
        <header>
          <h1 className="text-3xl font-bold tracking-[-0.02em]">Thanh toán</h1>
          <p className="mt-2 text-sm text-neutral-500">Kiểm tra thông tin trước khi đặt hàng.</p>
        </header>

        <form className="mt-9 grid items-start gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(19rem,0.9fr)]" onSubmit={submitOrder}>
          <div className="space-y-5">
            <section className="rounded-lg border border-neutral-200 p-5" aria-labelledby="shipping-info-title">
              <div className="flex items-center gap-3">
                <SectionNumber>01</SectionNumber>
                <h2 id="shipping-info-title" className="text-base font-bold">Thông tin nhận hàng</h2>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-semibold">Họ tên người nhận <span className="text-[#b31f29]">*</span>
                  <input required name="recipientName" className="mt-2 min-h-11 w-full border border-neutral-200 px-3 font-normal outline-none transition-colors focus:border-neutral-900" />
                </label>
                <label className="text-xs font-semibold">Số điện thoại nhận hàng <span className="text-[#b31f29]">*</span>
                  <input required name="recipientPhone" inputMode="tel" className="mt-2 min-h-11 w-full border border-neutral-200 px-3 font-normal outline-none transition-colors focus:border-neutral-900" />
                </label>
                <label className="text-xs font-semibold sm:col-span-2">Địa chỉ nhận hàng <span className="text-[#b31f29]">*</span>
                  <textarea required name="shippingAddress" rows={3} className="mt-2 w-full resize-y border border-neutral-200 p-3 font-normal outline-none transition-colors focus:border-neutral-900" />
                </label>
              </div>
              <p className="mt-2 text-[0.68rem] text-neutral-400">Nhập đầy đủ số nhà, đường, phường/xã và tỉnh/thành phố.</p>
            </section>

            <section className="rounded-lg border border-neutral-200 p-5" aria-labelledby="shipping-title">
              <div className="flex items-center gap-3"><SectionNumber>02</SectionNumber><h2 id="shipping-title" className="text-base font-bold">Thông tin vận chuyển</h2></div>
              <div className="mt-5 flex items-center justify-between gap-4 text-sm"><span className="text-neutral-500">Phí vận chuyển</span><strong>{formatCurrency(shippingFee)}</strong></div>
              <p className="mt-4 text-[0.68rem] text-neutral-400">Phí được cập nhật theo thông tin nhận hàng của đơn này.</p>
            </section>

            <section className="rounded-lg border border-neutral-200 p-5" aria-labelledby="payment-title">
              <div className="flex items-center gap-3"><SectionNumber>03</SectionNumber><h2 id="payment-title" className="text-base font-bold">Phương thức thanh toán</h2></div>
              <div className="mt-5 space-y-3">
                {([
                  ["VNPAY", "Thanh toán qua VNPay", "Thanh toán an toàn qua cổng VNPay."],
                  ["MOMO", "Ví MoMo", "Chuyển đến MoMo để hoàn tất thanh toán."],
                  ["COD", "Thanh toán khi nhận hàng (COD)", "Thanh toán cho nhân viên giao hàng khi nhận đơn."],
                ] as const).map(([method, title, description]) => (
                  <label key={method} className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors ${paymentMethod === method ? "border-neutral-900 bg-neutral-50" : "border-neutral-200 hover:border-neutral-400"}`}>
                    <input type="radio" name="paymentMethod" value={method} checked={paymentMethod === method} onChange={() => setPaymentMethod(method)} className="size-4 accent-neutral-900" />
                    <span className="min-w-0 flex-1"><strong className="block text-sm">{title}</strong><span className="mt-1 block text-[0.68rem] text-neutral-500">{description}</span></span>
                    <PaymentLogo method={method} />
                  </label>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-neutral-200 p-5" aria-labelledby="promotion-title">
              <div className="flex items-center gap-3"><SectionNumber>04</SectionNumber><h2 id="promotion-title" className="text-base font-bold">Ưu đãi cho đơn hàng</h2></div>
              <div className="mt-5 space-y-4">
                {([
                  ["NONE", "Không áp dụng ưu đãi", "Sản phẩm vẫn giữ nguyên mức giá gốc."],
                  ["MEMBER", "Ưu đãi thành viên", "Kiểm tra quyền lợi được áp dụng cho tài khoản."],
                  ["BIRTHDAY", "Ưu đãi sinh nhật", "Cần xác nhận đủ điều kiện sử dụng."],
                ] as const).map(([choice, title, description]) => (
                  <label key={choice} className="flex cursor-pointer items-start gap-3">
                    <input type="radio" name="promotion" value={choice} checked={promotionChoice === choice} onChange={() => setPromotionChoice(choice)} className="mt-0.5 size-4 accent-neutral-900" />
                    <span><strong className="block text-sm">{title}</strong><span className="mt-1 block text-[0.68rem] text-neutral-500">{description}</span></span>
                  </label>
                ))}
                <div className="flex gap-2 pt-1">
                  <input aria-label="Mã ưu đãi" placeholder="Nhập mã ưu đãi" className="min-h-11 min-w-0 flex-1 border border-neutral-200 px-3 text-sm outline-none focus:border-neutral-900" />
                  <button type="button" className="min-h-11 cursor-pointer border border-neutral-300 px-5 text-xs font-bold uppercase transition-colors hover:border-neutral-900 hover:bg-neutral-900 hover:text-white">Áp dụng</button>
                </div>
              </div>
            </section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-28">
            <section className="rounded-lg border border-neutral-200 p-5" aria-labelledby="selected-products-title">
              <h2 id="selected-products-title" className="text-center text-base font-bold uppercase">Sản phẩm đã chọn</h2>
              <div className="mt-5 max-h-72 space-y-4 overflow-y-auto">
                {selectedItems.map((item) => (
                  <div key={item.id} className="flex gap-3">
                    <img src={resolveAssetUrl(item.imageUrl)} alt={item.name} className="h-24 w-16 shrink-0 bg-[#f3f1ed] object-contain" />
                    <div className="min-w-0 pt-1"><p className="text-sm font-semibold leading-5">{item.name}</p><p className="mt-2 text-xs text-neutral-500">Màu {item.colorName} | Size {item.size} | Số lượng {item.quantity}</p><p className="mt-2 text-sm font-bold">{formatCurrency(item.unitPrice * item.quantity)}</p></div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-neutral-200 p-5" aria-labelledby="order-total-title">
              <h2 id="order-total-title" className="text-center text-base font-bold uppercase">Tổng đơn hàng</h2>
              <p className="mt-4 border-b border-neutral-200 pb-4 text-xs text-neutral-500">{selectedItems.length} sản phẩm được chọn</p>
              <dl className="space-y-4 border-b border-neutral-200 py-5 text-xs"><div className="flex justify-between gap-4"><dt className="text-neutral-500">Tạm tính</dt><dd>{formatCurrency(subtotal)}</dd></div><div className="flex justify-between gap-4"><dt className="text-neutral-500">Phí vận chuyển</dt><dd>{formatCurrency(shippingFee)}</dd></div></dl>
              <div className="flex items-center justify-between gap-4 py-5 font-bold"><span>Tổng thanh toán</span><span className="text-lg tabular-nums">{formatCurrency(total)}</span></div>
              <p className="text-[0.68rem] text-neutral-400">Đã cập nhật tiền hàng và phí vận chuyển.</p>
            </section>

            <section className="rounded-lg border border-neutral-200 p-5">
              <label className="flex cursor-pointer items-start gap-3 text-xs leading-5"><input type="checkbox" checked={confirmed} onChange={(event) => { setConfirmed(event.target.checked); setFeedback(""); }} className="mt-0.5 size-4 accent-neutral-900" /><span>Tôi xác nhận thông tin nhận hàng và số tiền thanh toán.</span></label>
              <button type="submit" className="mt-5 min-h-12 w-full cursor-pointer rounded-full bg-neutral-900 px-5 text-xs font-bold uppercase text-white transition-colors duration-200 hover:bg-white hover:text-neutral-900 hover:ring-1 hover:ring-neutral-900">
                {paymentMethod === "COD" ? "Đặt hàng" : `Thanh toán ${paymentMethod}`} · {formatCurrency(total)}
              </button>
              {feedback && <p className="mt-4 text-xs leading-5 text-[#b31f29]" role="status">{feedback}</p>}
              <Link to="/cart" className="mt-5 block text-center text-xs font-bold uppercase underline-offset-4 hover:underline">Quay lại giỏ hàng</Link>
            </section>
          </aside>
        </form>
      </main>
      <SiteFooter />
    </div>
  );
}
