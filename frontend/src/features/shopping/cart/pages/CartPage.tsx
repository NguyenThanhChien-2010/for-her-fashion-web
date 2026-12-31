import { Link } from "react-router-dom";
import { shopError } from "../api/customer.api";
import { useCustomerId } from "../hooks/useCustomerId";
import { useCartEditor } from "@/features/shopping/cart/hooks/useCart";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { BagIcon } from "@/features/home/components/home.icons";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";

function TrashIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6" />
    </svg>
  );
}

export function CartPage() {
  const customer = useCustomerId();
  const { items, loading, busy, error, retry, setQuantity, toggleSelected, setAllSelected, removeItem, removeSelected } = useCartEditor();
  const selectedItems = items.filter((item) => item.selected);
  const allSelected = items.length > 0 && selectedItems.length === items.length;
  const selectedSubtotal = selectedItems.reduce((total, item) => total + item.unitPrice * item.quantity, 0);

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#cart-main" className="skip-link">Đi đến giỏ hàng</a>
      <HomeHeader breadcrumb="Giỏ hàng" />

      <main id="cart-main" className="content-logo-axis site-shell site-gutter pb-16 pt-[5px] sm:pt-[21px]">
        <header>
          <h1 className="text-[25px] font-bold tracking-[-0.02em] sm:text-[31px]">Giỏ hàng</h1>
          {customer && <p className="mt-2 text-sm text-neutral-500">Chọn những sản phẩm bạn muốn thanh toán.</p>}
        </header>

        {error && <p role="alert" className="my-5 text-sm text-red-700">{shopError(error)} <button onClick={() => void retry()} className="underline">Tải lại</button></p>}
        {!customer ? (
          <div className="mt-5 flex flex-col gap-4 rounded-lg bg-[#f6f6f6] p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-5">
            <div className="flex items-center gap-3.5">
              <BagIcon className="size-6 shrink-0" aria-hidden="true" />
              <p className="text-[13px] leading-[1.6] font-semibold text-[#505050] sm:text-sm">
                Đăng nhập để xem giỏ hàng và tiếp tục thanh toán.
              </p>
            </div>
            <Link
              to="/account"
              state={{ cartReturnTo: "/cart" }}
              className="flex min-h-11 shrink-0 items-center justify-center rounded-tr-[18px] rounded-bl-[18px] bg-[#222] px-[30px] text-[13px] font-bold text-white inset-ring inset-ring-[#222] transition-colors duration-200 hover:bg-white hover:text-[#222] focus-visible:bg-white focus-visible:text-[#222]"
            >
              Đăng nhập
            </Link>
          </div>
        ) : loading ? <p role="status">Đang tải giỏ hàng…</p> : error && !items.length ? null : items.length === 0 ? (
          <section className="mt-10 border-y border-neutral-200 py-16 text-center" aria-label="Giỏ hàng trống">
            <h2 className="text-xl font-bold">Giỏ hàng đang trống</h2>
            <p className="mt-3 text-sm text-neutral-500">Hãy thêm sản phẩm bạn yêu thích vào giỏ hàng.</p>
            <Link to="/" className="mt-7 inline-flex min-h-11 items-center justify-center rounded-bl-[18px] rounded-tr-[18px] border border-neutral-900 px-6 text-xs font-bold uppercase transition-colors duration-200 hover:bg-neutral-900 hover:text-white">
              Tiếp tục mua sắm
            </Link>
          </section>
        ) : (
          <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_clamp(18rem,25vw,22rem)] lg:gap-12">
            <section inert={busy} aria-busy={busy} aria-label="Sản phẩm trong giỏ">
              <div className="hidden grid-cols-[1.5rem_minmax(12rem,1.5fr)_repeat(3,minmax(6.5rem,1fr))_2rem] items-center gap-4 border-b border-neutral-200 pb-4 text-[0.68rem] font-bold uppercase tracking-[0.04em] md:grid">
                <input
                  type="checkbox"
                  className="size-5 cursor-pointer accent-neutral-900"
                  checked={allSelected}
                  aria-label={allSelected ? "Bỏ chọn tất cả sản phẩm" : "Chọn tất cả sản phẩm"}
                  onChange={(event) => setAllSelected(event.target.checked)}
                />
                <span>Tên sản phẩm</span>
                <span className="text-center">Số lượng</span>
                <span className="text-center">Giảm giá</span>
                <span className="text-center">Tổng tiền</span>
                <span />
              </div>

              <div>
                {items.map((item) => (
                  <article key={item.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)_2rem] gap-3 border-b border-neutral-200 py-6 md:grid-cols-[1.5rem_minmax(12rem,1.5fr)_repeat(3,minmax(6.5rem,1fr))_2rem] md:items-center md:gap-4">
                    <input
                      type="checkbox"
                      className="mt-1 size-5 cursor-pointer accent-neutral-900 md:mt-0"
                      checked={item.selected}
                      aria-label={`Chọn ${item.name}`}
                      onChange={() => toggleSelected(item.id)}
                    />

                    <div className="flex min-w-0 gap-4">
                      <Link to={`/products/${item.slug}`} className="w-24 shrink-0 bg-[#f3f1ed] sm:w-28">
                        <img src={resolveAssetUrl(item.imageUrl)} alt={item.name} className="aspect-[3/4] size-full object-contain" />
                      </Link>
                      <div className="min-w-0 pt-1">
                        <Link to={`/products/${item.slug}`} className="text-sm font-semibold leading-6 hover:underline">{item.name}</Link>
                        <p className="mt-3 text-xs text-neutral-500">Màu sắc: {item.colorName}</p>
                        <p className="mt-1 text-xs text-neutral-500">Size: {item.size}</p>
                        {item.ineligibleReason && <p className="mt-1 text-xs text-red-700">{item.ineligibleReason}</p>}
                        <p className="mt-4 font-bold tabular-nums md:hidden">{formatCurrency(item.unitPrice * item.quantity)}</p>
                        <p className="mt-1 text-xs text-[#b31f29] md:hidden">
                          Giảm {item.originalPrice > item.unitPrice ? Math.round((1 - item.unitPrice / item.originalPrice) * 100) : 0}%
                        </p>
                        <div className="mt-4 inline-grid grid-cols-3 overflow-hidden rounded-full border border-neutral-300 md:hidden">
                          <button type="button" className="size-9 cursor-pointer" aria-label={`Giảm số lượng ${item.name}`} disabled={item.quantity <= 1} onClick={() => setQuantity(item.id, item.quantity - 1)}>−</button>
                          <output className="flex size-9 items-center justify-center border-x border-neutral-300 text-xs tabular-nums">{item.quantity}</output>
                          <button type="button" className="size-9 cursor-pointer" aria-label={`Tăng số lượng ${item.name}`} disabled={item.quantity >= item.availableQuantity} onClick={() => setQuantity(item.id, item.quantity + 1)}>+</button>
                        </div>
                      </div>
                    </div>

                    <div className="hidden justify-center md:flex">
                      <div className="inline-grid grid-cols-3 overflow-hidden rounded-full border border-neutral-300">
                        <button type="button" className="size-9 cursor-pointer transition-colors hover:bg-neutral-100" aria-label={`Giảm số lượng ${item.name}`} disabled={item.quantity <= 1} onClick={() => setQuantity(item.id, item.quantity - 1)}>−</button>
                        <output className="flex size-9 items-center justify-center border-x border-neutral-300 text-xs tabular-nums">{item.quantity}</output>
                        <button type="button" className="size-9 cursor-pointer transition-colors hover:bg-neutral-100" aria-label={`Tăng số lượng ${item.name}`} disabled={item.quantity >= item.availableQuantity} onClick={() => setQuantity(item.id, item.quantity + 1)}>+</button>
                      </div>
                    </div>

                    <p className="hidden text-center text-sm font-semibold text-[#b31f29] tabular-nums md:block">
                      {item.originalPrice > item.unitPrice
                        ? `-${Math.round((1 - item.unitPrice / item.originalPrice) * 100)}%`
                        : "0%"}
                    </p>
                    <p className="hidden text-center text-sm font-bold tabular-nums md:block">{formatCurrency(item.unitPrice * item.quantity)}</p>
                    <button type="button" className="flex size-8 cursor-pointer items-center justify-center text-neutral-700 transition-colors hover:text-[#b31f29]" aria-label={`Xóa ${item.name} khỏi giỏ`} onClick={() => removeItem(item.id)}>
                      <TrashIcon className="size-5" />
                    </button>
                  </article>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 py-5 text-xs text-neutral-500">
                <span>Đã chọn {selectedItems.length}/{items.length} sản phẩm</span>
                <button type="button" className="cursor-pointer font-bold uppercase text-neutral-800 disabled:cursor-not-allowed disabled:opacity-40" disabled={!selectedItems.length} onClick={removeSelected}>Xóa đã chọn</button>
              </div>

              <Link to="/" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-bl-[18px] rounded-tr-[18px] border border-neutral-300 px-6 text-xs font-bold uppercase transition-colors duration-200 hover:border-neutral-900 hover:bg-neutral-900 hover:text-white">
                Tiếp tục mua sắm
              </Link>
            </section>

            <aside className="border border-neutral-200 p-5 sm:p-6 lg:sticky lg:top-28" aria-labelledby="cart-summary-title">
              <h2 id="cart-summary-title" className="text-center text-xl font-bold uppercase">Tổng đơn hàng</h2>
              <p className="mt-4 border-b border-neutral-200 pb-5 text-xs text-neutral-500">{selectedItems.length} sản phẩm được chọn</p>
              <dl className="space-y-4 border-b border-neutral-200 py-5 text-xs">
                <div className="flex justify-between gap-4"><dt className="text-neutral-500">Tạm tính</dt><dd className="tabular-nums">{formatCurrency(selectedSubtotal)}</dd></div>
              </dl>
              <div className="flex items-center justify-between gap-4 py-5 font-bold">
                <span>Tạm tính đã chọn</span>
                <span className="text-xl tabular-nums">{formatCurrency(selectedSubtotal)}</span>
              </div>
              {!busy && selectedItems.length > 0 && selectedItems.every(item => item.eligible) ? (
                <Link to="/checkout" className="flex min-h-12 w-full items-center justify-center rounded-bl-xl rounded-tr-xl border border-neutral-900 bg-neutral-900 px-5 text-xs font-bold uppercase text-white transition-colors duration-200 hover:bg-white hover:text-neutral-900">
                  Tiến hành thanh toán
                </Link>
              ) : (
                <button type="button" disabled className="min-h-12 w-full cursor-not-allowed rounded-bl-xl rounded-tr-xl bg-neutral-300 px-5 text-xs font-bold uppercase text-white">Tiến hành thanh toán</button>
              )}
              <div className="mt-4 flex items-start gap-2 text-sm font-bold leading-5 text-[#b31f29]">
                <svg aria-hidden="true" className="mt-0.5 size-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <circle cx="10" cy="10" r="9" />
                  <path d="M10 5v6m0 3v.2" />
                </svg>
                <p>Lưu ý: Miễn phí vận chuyển cho đơn hàng trên <span className="whitespace-nowrap">1.000.000 đ.</span></p>
              </div>
            </aside>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
