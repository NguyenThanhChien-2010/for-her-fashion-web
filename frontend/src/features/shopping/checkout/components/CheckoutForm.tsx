import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { changeAddress } from "@/features/customer-account/api/customer-account.api";
import type { UserAddress } from "@/features/customer-account/types/customer-account.types";
import { AddressForm } from "@/features/customer-account/components/AddressBook";
import { cartKey } from "@/features/shopping/cart/hooks/useCart";
import { mapLine } from "@/features/shopping/cart/lib/mapLine";
import { shopError } from "@/features/shopping/cart/api/customer.api";
import { getCheckoutBenefits, requestQuote } from "../api/checkout.api";
import { placeOrder } from "../api/orders.api";
import type { Context, PaymentMethod, Promotion, Quote } from "../types/checkout.types";
import type { ExistingCheckout } from "../types/payment.types";
import { PaymentLogo } from "@/shared/components/PaymentLogo";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { SelectedProducts } from "./SelectedProducts";
import { VoucherPicker } from "@/features/shopping/vouchers/components/VoucherPicker";
import type { RestoredCheckout } from "../types/restoredCheckout.types";

function SectionNumber({ children }: { children: string }) {
  return <span className="flex size-7 shrink-0 items-center justify-center rounded border border-neutral-200 bg-neutral-50 text-[0.65rem] font-bold">{children}</span>;
}

function BenefitBadge({ birthday, percent }: Readonly<{ birthday: boolean; percent?: number }>) {
  if (!percent || percent <= 0) return null;
  if (birthday) {
    return <span role="img" aria-label={`Giảm sinh nhật ${percent}%`} title={`Giảm ${percent}%`}
      className="ml-auto shrink-0 text-3xl leading-none">🎂</span>;
  }
  return (
    <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#ffebe5] px-2 py-1 text-xs font-bold text-[#ce462e]">
      <svg aria-hidden="true" width="20" height="16" viewBox="0 0 24 18" fill="none">
        <path fill="#f47660" d="M2 1h20a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6V3a2 2 0 0 1 2-2Z"/>
        <path stroke="white" strokeDasharray="2 2" d="M6 1v16"/>
        <path stroke="white" strokeWidth="1.5" strokeLinecap="round" d="m11 13 7-8m-7 1h.5m6.5 6h-.5"/>
      </svg>
      -{percent}% OFF
    </span>
  );
}

const addressButton = "ml-auto min-h-9 shrink-0 rounded-bl-xl rounded-tr-xl border border-neutral-900 bg-neutral-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-white hover:text-black sm:px-4";

function quoteForm(recipient: UserAddress, method: PaymentMethod, promotion: Promotion) {
  const separator = recipient.addressLine.lastIndexOf(",");
  const addressLine = recipient.addressLine.substring(0, separator).trim();
  const province = recipient.addressLine.slice(separator + 1).trim();
  if (!addressLine || !province || province.length > 100) {
    return;
  }
  const form = new FormData();
  form.set("recipientName", recipient.recipientName);
  form.set("recipientPhone", recipient.phone);
  form.set("province", province);
  form.set("shippingAddress", addressLine);
  form.set("paymentMethod", method);
  form.set("promotion", promotion);
  return form;
}

export type CheckoutProps = { customer: string; restored?: RestoredCheckout } & (
  | { context: Context; addresses?: UserAddress[]; existing?: never }
  | { existing: ExistingCheckout; context?: never; addresses?: never }
);

export function CheckoutForm({context, customer, addresses = [], existing, restored}: Readonly<CheckoutProps>) {
  const saved = existing?.order;
  const dialog = useRef<HTMLDialogElement>(null);
  const [adding, setAdding] = useState(false);
  const showList = addresses.length > 0 && !adding;
  const [recipient, setRecipient] = useState<UserAddress | undefined>(
    () => saved ? { ...saved.address, id: saved.id, isDefault: false }
      : addresses.find(item => item.addressLine === restored?.address.addressLine &&
        item.phone === restored.address.phone && item.recipientName === restored.address.recipientName)
        ?? addresses.find(item => item.isDefault) ?? addresses[0],
  );

  const navigate = useNavigate();
  const client = useQueryClient();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "MOMO">(saved?.paymentMethod ?? (restored?.paymentMethod === "VNPAY" ? "VNPAY" : "COD"));
  const [promotionChoice, setPromotionChoice] = useState<Promotion>(saved?.promotionType ?? restored?.promotion ?? "NONE");
  const [voucherCode, setVoucherCode] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const benefits = useQuery({
    queryKey: ["checkout-benefits", customer, context?.id],
    enabled: !!context,
    queryFn: () => getCheckoutBenefits(context!.id),
    retry: false,
  });
  // Keep undiscounted totals for display only, never for placing a promoted order.
  const [baseline, setBaseline] = useState<{
    recipient: UserAddress;
    method: typeof paymentMethod;
    quote: Quote;
  }>();
  const preview = baseline?.method === paymentMethod
    && baseline.recipient === recipient ? baseline.quote : undefined;
  const pricing = useMutation({
    mutationFn: async (form: FormData) => {
      // A restored checkout or a new address may have no shipping quote yet.
      if (!preview && form.get("promotion") !== "NONE" && recipient && paymentMethod !== "MOMO") {
        const baseForm = quoteForm(recipient, paymentMethod, "NONE");
        if (baseForm) {
          const result = await requestQuote(context!.id, baseForm);
          setBaseline({ recipient, method: paymentMethod, quote: result });
        }
      }
      return requestQuote(context!.id, form);
    },
    onSuccess: (result, form) => {
      if (recipient && form.get("promotion") === "NONE") {
        setBaseline({ recipient, method: paymentMethod, quote: result });
      }
    },
  });
  const lastAutoQuote = useRef<FormData | null>(null);
  const { mutate: calculate } = pricing;
  const formData = useMemo(() => !saved && recipient && paymentMethod !== "MOMO"
    ? quoteForm(recipient, paymentMethod, promotionChoice === "VOUCHER" ? "NONE" : promotionChoice) : undefined,
    [saved, recipient, paymentMethod, promotionChoice]);
  useEffect(() => {
    if (!formData || (promotionChoice === "VOUCHER" && preview) || lastAutoQuote.current === formData) return;
    lastAutoQuote.current = formData;
    calculate(formData);
  }, [formData, promotionChoice, preview, calculate]);

  const placement = useMutation({
    mutationFn: placeOrder,
    onSuccess: async order => {
      void client.invalidateQueries({ queryKey: cartKey(customer) });
      void client.invalidateQueries({ queryKey: ["customer-orders", customer] });
      client.setQueryData(["customer-order", customer, order.id], order);
      await navigate("/payment-result?orderId=" + encodeURIComponent(order.id), { replace: true });
    },
    onError: error => {
      if (isAxiosError(error) && (error.response?.status === 409 ||
          (promotionChoice === "BIRTHDAY" && error.response?.status === 422))) {
        pricing.reset();
        setConfirmed(false);
      }
    },
  });
  const currentQuote = pricing.variables?.get("promotion") === promotionChoice ? pricing.data : undefined;
  const pendingVerification = currentQuote?.requiresVerification;
  const quote = saved ?? (pendingVerification ? undefined : currentQuote);
  const totals = quote ?? preview;
  const needsVoucher = !saved && promotionChoice === "VOUCHER" && !quote;
  const selectedItems = existing ? existing.order.items.map(item => ({
    variantId: item.variantId, name: item.productName, imageUrl: item.image.url,
    colorName: item.colorName, size: item.sizeCode, unitPrice: item.unitPrice, quantity: item.quantity,
  })) : (pricing.data?.items ?? preview?.items ?? context.items).map(mapLine);
  const subtotal = totals?.subtotal ?? selectedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const shipping = totals ? formatCurrency(totals.shippingFee) : pricing.isPending ? "Đang tính phí…" : "Chưa tính phí";
  const busy = existing?.busy || pricing.isPending || placement.isPending;
  const error = pricing.error ?? placement.error;

  function invalidateQuote() {
    pricing.reset();
    placement.reset();
    setConfirmed(false);
  }
  function selectAddress(address: UserAddress) {
    if (recipient !== address) {
      setRecipient(address);
      invalidateQuote();
    }
    dialog.current?.close();
  }
  const addressChange = useMutation({
    mutationFn: (change: { action: "save"; input: Omit<UserAddress, "id"> } | { action: "default"; id: string }) =>
      changeAddress(change),
    onSuccess: async (saved, change) => {
      const queryKey = ["customer-account", customer, "addresses"];
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, saved);
      if (change.action === "default") {
        const selected = saved.find(item => item.id === change.id && item.isDefault);
        if (selected) selectAddress(selected);
        return;
      }
      const created = saved.filter(item => !addresses.some(previous => previous.id === item.id));
      if (created.length === 1) selectAddress(created[0]);
      else setAdding(false);
    },
  });
  function applyVoucher(code: string) {
    if (busy || saved || promotionChoice !== "VOUCHER") return;
    invalidateQuote();
    setVoucherCode(code.trim());
    if (!recipient || paymentMethod === "MOMO") return;
    const form = quoteForm(recipient, paymentMethod, "VOUCHER");
    if (!form) return;
    form.set("voucherCode", code.trim());
    pricing.mutate(form);
  }
  function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !recipient) return;
    if (existing) {
      if (confirmed) existing.submit(paymentMethod);
      return;
    }
    if (currentQuote && !pendingVerification) {
      if (confirmed) placement.mutate(currentQuote);
      return;
    }
    if (paymentMethod === "MOMO" || needsVoucher) return;
    const form = quoteForm(recipient, paymentMethod, promotionChoice);
    if (!form) return;
    pricing.mutate(form);
  }

  return (
    <>
        <header>
          <h1 className="text-3xl font-bold tracking-[-0.02em]">Thanh toán</h1>
          <p className="mt-2 text-sm text-neutral-500">{saved
            ? "Đơn hàng đã được tạo. Địa chỉ và ưu đãi được giữ nguyên."
            : "Kiểm tra thông tin trước khi đặt hàng."}</p>
        </header>

        <form className="mt-[26px] grid items-start gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(19rem,0.9fr)]" onSubmit={submitOrder}>
          <fieldset disabled={busy} onChange={invalidateQuote} className="min-w-0 space-y-5">
            <section className="rounded-lg border border-neutral-200 p-5" aria-labelledby="shipping-info-title">
              <div className="flex items-center gap-3">
                <SectionNumber>01</SectionNumber>
                <h2 id="shipping-info-title" className="text-base font-bold">Thông tin nhận hàng</h2>
                {!saved && <button type="button" onClick={() => dialog.current?.showModal()} className={addressButton}>
                  {addresses.length ? "Chọn địa chỉ" : "+ Thêm địa chỉ"}
                </button>}
              </div>
              {recipient && (
                <div className="mt-4 text-sm">
                  <div className="flex flex-wrap items-center gap-3">
                    <strong>{recipient.recipientName}</strong>
                    <span>{recipient.phone}</span>
                    {recipient.isDefault && <span className="rounded bg-red-50 px-2 py-1 text-xs text-red-700">Mặc định</span>}
                  </div>
                  <p className="mt-2 break-words text-neutral-600">{recipient.addressLine}</p>
                  {!saved && !formData && (
                    <p role="alert" className="mt-2 text-red-700">
                      Vui lòng chọn địa chỉ có tỉnh/thành phố sau dấu phẩy hoặc <Link className="underline" to="/account?section=addresses">sửa địa chỉ đã lưu</Link>.
                    </p>
                  )}
                </div>
              )}
            </section>

            <section className="rounded-lg border border-neutral-200 p-5" aria-labelledby="payment-title">
              <div className="flex items-center gap-3"><SectionNumber>02</SectionNumber><h2 id="payment-title" className="text-base font-bold">Phương thức thanh toán</h2></div>
              <div className="mt-5 space-y-3">
                {([
                  ["COD", "Thanh toán khi nhận hàng (COD)", "Thanh toán cho nhân viên giao hàng khi nhận đơn."],
                  saved?.paymentMethod === "MOMO"
                    ? ["MOMO", "Thanh toán qua MoMo", "Thanh toán an toàn qua ví MoMo."] as const
                    : ["VNPAY", "Thanh toán qua VNPay", "Thanh toán an toàn qua cổng VNPay."] as const,
                ] as const).map(([method, title, description]) => (
                  <label key={method} className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors ${paymentMethod === method ? "border-neutral-900 bg-neutral-50" : "border-neutral-200 hover:border-neutral-400"}`}>
                    <input type="radio" name="paymentMethod" value={method} checked={paymentMethod === method} onChange={() => setPaymentMethod(method)} className="size-4 accent-neutral-900" />
                    <span className="min-w-0 flex-1"><strong className="block text-sm">{title}</strong><span className="mt-1 block text-[0.68rem] text-neutral-500">{description}</span></span>
                    {method !== "COD" && <PaymentLogo method={method} />}
                  </label>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-neutral-200 p-5" aria-labelledby="promotion-title">
              <div className="flex items-center gap-3"><SectionNumber>03</SectionNumber><h2 id="promotion-title" className="text-base font-bold">Ưu đãi cho đơn hàng</h2></div>
              <fieldset disabled={!!saved} className="mt-5 grid gap-4 sm:grid-cols-2 disabled:[&_label]:cursor-default">
                {([
                  ["NONE", "Không áp dụng ưu đãi", "Giữ giá bán hiện tại của sản phẩm."],
                  ["MEMBER", "Ưu đãi thành viên", "Kiểm tra quyền lợi được áp dụng cho tài khoản."],
                  ["VOUCHER", "Mã ưu đãi", "Dùng mã giảm giá của bạn."],
                  ["BIRTHDAY", "Ưu đãi sinh nhật", "Áp dụng một lần trong tháng sinh nhật, trong vòng 15 ngày trước hoặc sau ngày sinh."],
                ] as const).map(([choice, title, description]) => (
                  <label key={choice} className="flex cursor-pointer items-start gap-3">
                    <input type="radio" name="promotion" value={choice} checked={promotionChoice === choice} onChange={() => setPromotionChoice(choice)} className="mt-0.5 size-4 shrink-0 accent-neutral-900" />
                    <span className="min-w-0"><strong className="block text-sm">{title}</strong><span className="mt-1 block text-[0.68rem] text-neutral-500">{description}</span></span>
                    {(choice === "MEMBER" || choice === "BIRTHDAY") && !benefits.isError &&
                      <BenefitBadge birthday={choice === "BIRTHDAY"} percent={benefits.data?.[choice]} />}
                  </label>
                ))}
                {!saved && promotionChoice === "VOUCHER" && (
                  <div className="grid min-w-0 max-w-lg grid-cols-1 gap-x-2 min-[460px]:grid-cols-[minmax(0,1fr)_auto] sm:col-span-2 [&_:focus-visible]:outline-neutral-900">
                      <input name="voucherCode" required aria-label="Mã ưu đãi" placeholder="Nhập mã ưu đãi"
                        value={voucherCode} onChange={event => setVoucherCode(event.target.value)}
                        onKeyDown={event => {
                          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                            event.preventDefault();
                            if (formData && voucherCode.trim() && !quote) applyVoucher(voucherCode);
                          }
                        }}
                        className="min-h-11 min-w-0 flex-1 rounded-md border border-neutral-200 px-3 text-base focus:border-neutral-900 focus:outline-1 focus:-outline-offset-1 sm:text-sm" />
                      <button type="button" disabled={!formData || !voucherCode.trim() || !!quote}
                        className={`${addressButton} max-[460px]:row-start-3 max-[460px]:mt-2 max-[460px]:min-h-11 max-[460px]:w-full`} onClick={() => applyVoucher(voucherCode)}>
                        {quote ? "Đã áp dụng" : "Áp dụng"}
                      </button>
                    <VoucherPicker subtotal={subtotal} value={voucherCode} onSelect={setVoucherCode} />
                    {!formData && <p className="col-span-full text-xs text-neutral-600">Chọn địa chỉ nhận hàng hợp lệ để tính ưu đãi.</p>}
                  </div>
                )}
              </fieldset>
            </section>
          </fieldset>

          <aside className="min-w-0 space-y-5 lg:sticky lg:top-28">
            <section className="rounded-lg border border-neutral-200 p-5" aria-labelledby="order-total-title">
              <h2 id="order-total-title" className="text-center text-base font-bold uppercase">Tổng đơn hàng</h2>
              <p className="mt-4 border-b border-neutral-200 pb-4 text-xs text-neutral-500">{selectedItems.length} sản phẩm được chọn</p>
              <dl className="space-y-4 border-b border-neutral-200 py-5 text-xs">
                <div className="flex justify-between gap-4"><dt className="text-neutral-500">Tạm tính</dt><dd>{formatCurrency(subtotal)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-neutral-500">Phí vận chuyển</dt><dd>{shipping}</dd></div>
                <div className="flex justify-between gap-4">
                  <dt className="text-neutral-500">Ưu đãi</dt>
                  <dd>{totals && totals.discountAmount > 0 ? "−" + formatCurrency(totals.discountAmount) : "0%"}</dd>
                </div>
              </dl>
              <div className="flex items-center justify-between gap-4 py-5 font-bold"><span>Tổng thanh toán</span><span className="text-lg tabular-nums">{formatCurrency(totals?.totalAmount ?? subtotal)}</span></div>
              {!recipient ? <p className="text-xs text-neutral-500">Vui lòng thêm địa chỉ nhận hàng để đặt hàng.</p> : pendingVerification
                ? <p role="alert" className="text-xs text-[#b31f29]">Chưa xác minh được ưu đãi. Vui lòng thử lại hoặc chọn không áp dụng ưu đãi.</p>
                : !quote && <p className="text-[0.68rem] text-neutral-500">{pricing.isPending ? "Đang tính tổng tiền…" : needsVoucher ? "Chọn hoặc nhập một mã rồi nhấn Áp dụng để tính tổng tiền." : preview ? "Tổng tiền chưa áp dụng ưu đãi. Chọn ưu đãi khác hoặc không áp dụng ưu đãi để tiếp tục." : "Chọn Tính tổng tiền để kiểm tra ưu đãi và phí vận chuyển."}</p>}
              {quote && <label className="mt-[7px] flex cursor-pointer items-start gap-3 text-xs leading-5">
                <input type="checkbox" required disabled={busy} checked={confirmed} onChange={event => setConfirmed(event.target.checked)} className="mt-0.5 size-4 accent-neutral-900" />
                <span>Tôi xác nhận thông tin nhận hàng và số tiền thanh toán.</span>
              </label>}
              <div className="mt-5 grid grid-cols-2 items-stretch gap-2 text-center text-xs font-bold uppercase">
                <Link to="/cart" className="flex min-h-12 min-w-0 items-center justify-center rounded-bl-xl rounded-tr-xl border border-neutral-900 bg-white px-2 py-2 text-neutral-900 transition-colors hover:bg-neutral-900 hover:text-white">Quay lại giỏ hàng</Link>
                <button type="submit" disabled={!recipient || busy || needsVoucher || (!!quote && !confirmed)}
                  className="min-h-12 min-w-0 cursor-pointer rounded-bl-xl rounded-tr-xl border border-neutral-900 bg-neutral-900 px-2 py-2 uppercase text-white transition-colors enabled:hover:bg-white enabled:hover:text-black disabled:cursor-not-allowed disabled:opacity-50">
                  {!recipient ? "Đặt hàng" : busy ? "Đang xử lý…" : saved ? paymentMethod === "COD" ? "Đổi sang COD" : "Thanh toán · " + formatCurrency(saved.totalAmount) : pendingVerification ? "Xác minh lại ưu đãi" : quote ? "Đặt hàng · " + formatCurrency(quote.totalAmount) : "Tính tổng tiền"}
                </button>
              </div>
              {(existing?.error || error) && <p className="mt-4 text-xs leading-5 text-[#b31f29]" role="alert">{existing?.error ?? shopError(error)}</p>}
            </section>
            <SelectedProducts items={selectedItems} />
          </aside>
        </form>
        <dialog ref={dialog} aria-label={showList ? "Chọn địa chỉ" : "Thêm địa chỉ"} className="m-auto w-[min(92vw,600px)] rounded-2xl p-5 text-sm backdrop:bg-black/40 sm:p-7"
          onCancel={event => { if (addressChange.isPending) event.preventDefault(); }}
          onClose={event => { event.currentTarget.querySelector("form")?.reset(); addressChange.reset(); setAdding(false); }}>
          {showList ? (
            <fieldset disabled={addressChange.isPending} className="min-w-0">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold">Chọn địa chỉ</h2>
                <button type="button" className={addressButton} onClick={() => { addressChange.reset(); setAdding(true); }}>+ Thêm địa chỉ</button>
              </div>
              <ul className="max-h-[55dvh] space-y-3 overflow-y-auto">
                {addresses.map(address => {
                  const selected = address.id === recipient?.id;
                  return (
                    <li key={address.id}>
                      <button type="button" aria-pressed={selected} onClick={() => {
                        if (address.isDefault) selectAddress(address);
                        else addressChange.mutate({ action: "default", id: address.id });
                      }}
                        className="w-full rounded-bl-xl rounded-tr-xl border border-neutral-200 p-4 text-left hover:border-neutral-600 aria-pressed:border-neutral-900 aria-pressed:bg-neutral-50">
                        <span className="flex flex-wrap items-center gap-2">
                          <strong>{address.recipientName}</strong>
                          <span>{address.phone}</span>
                          {address.isDefault && <span className="rounded bg-red-50 px-2 py-1 text-xs text-red-700">Mặc định</span>}
                          {selected && <span className="ml-auto font-semibold" aria-hidden="true">✓</span>}
                        </span>
                        <span className="mt-2 block break-words text-neutral-600">{address.addressLine}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button type="button" className="ml-auto mt-4 block px-3 py-2 font-semibold" onClick={() => dialog.current?.close()}>Đóng</button>
            </fieldset>
          ) : (
            <AddressForm mustBeDefault={addresses.length === 0} pending={addressChange.isPending}
              onCancel={() => {
                addressChange.reset();
                if (addresses.length) setAdding(false);
                else dialog.current?.close();
              }} onSave={input => addressChange.mutate({ action: "save", input })} />
          )}
          {addressChange.isError && <p role="alert" className="mt-3 text-red-700">{shopError(addressChange.error)}</p>}
        </dialog>
    </>
  );
}
