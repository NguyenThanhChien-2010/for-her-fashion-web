import { BagIcon, MapPinIcon } from "@/features/home/components/home.icons";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { syncStates } from "../../api/sales/orders.api";
import type { AccountOrder } from "../../types/customers/accounts.types";
import { AccountDialog } from "../shared/AccountDialog";

export function AccountOrderDialog({ order, onClose }: { order: AccountOrder; onClose: () => void }) {
  const { address, items, kiotOrderCode, syncStatus } = order;
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <AccountDialog
      className="account-order-dialog"
      onClose={onClose}
      title={<>
        <span>Chi tiết đơn hàng{kiotOrderCode && ` #${kiotOrderCode}`}</span>
        <span className="orders-badge" data-sync={syncStatus}>{syncStates[syncStatus]}</span>
      </>}
    >
      <section className="rounded-xl bg-neutral-100 p-4">
        <h3><MapPinIcon aria-hidden="true" />Thông tin nhận hàng</h3>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <strong>{address.recipientName}</strong>
          <span className="border-l border-neutral-300 pl-3">{address.phone}</span>
        </div>
        <p className="mt-1 text-neutral-700">{address.addressLine}</p>
      </section>

      <section className="mt-5">
        <h3><BagIcon aria-hidden="true" />Sản phẩm ({quantity})</h3>
        <ul className="divide-y divide-neutral-200">
          {items.map(item => (
            <li key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
              <div className="relative row-span-2 grid h-20 w-16 place-items-center overflow-hidden rounded-lg bg-neutral-100 sm:row-span-1">
                <BagIcon aria-hidden="true" className="size-6 text-neutral-400" />
                <img src={resolveAssetUrl(item.image.url)} alt="" loading="lazy"
                  className="absolute inset-0 size-full bg-neutral-100 object-cover"
                  onError={event => { event.currentTarget.hidden = true; }} />
              </div>
              <div className="space-y-1">
                <strong className="text-sm">{item.productName}</strong>
                <p className="text-neutral-600">{item.colorName} / {item.sizeCode} × {item.quantity}</p>
                <p className="text-xs text-neutral-500">SKU: {item.sku}</p>
              </div>
              <strong className="text-sm">{formatCurrency(item.unitPrice * item.quantity)}</strong>
            </li>
          ))}
        </ul>
      </section>

      <dl className="space-y-2 border-t border-neutral-200 pt-4 tabular-nums">
        <div className="flex justify-between"><dt>Tiền hàng</dt><dd>{formatCurrency(order.subtotal)}</dd></div>
        {order.discountAmount > 0 && (
          <div className="flex justify-between"><dt>Ưu đãi</dt><dd>−{formatCurrency(order.discountAmount)}</dd></div>
        )}
        <div className="flex justify-between"><dt>Phí vận chuyển</dt><dd>{formatCurrency(order.shippingFee)}</dd></div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-neutral-300 pt-4 text-base font-bold">
          <dt>Tổng tiền</dt>
          <dd className="text-xl text-brand">{formatCurrency(order.totalAmount)}</dd>
        </div>
      </dl>
    </AccountDialog>
  );
}
