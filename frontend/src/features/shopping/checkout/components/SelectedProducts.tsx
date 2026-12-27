import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";

export function SelectedProducts({ items }: Readonly<{ items: { variantId: string; imageUrl: string; name: string; colorName: string; size: string; unitPrice: number; quantity: number }[] }>) {
  return (
    <div className="rounded-lg border border-neutral-200 p-5">
      <table className="w-full text-left text-sm">
        <caption className="pb-4 text-center text-base font-bold uppercase">Sản phẩm đã chọn</caption>
        <thead className="border-b border-neutral-200 text-xs text-neutral-500">
          <tr>
            <th scope="col" className="pb-3 font-semibold">Sản phẩm</th>
            <th scope="col" className="whitespace-nowrap pb-3 text-right font-semibold">Thành tiền</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {items.map(item => (
            <tr key={item.variantId}>
              <td className="py-4 pr-2">
                <div className="flex flex-wrap items-center gap-3">
                  {item.imageUrl && <img src={resolveAssetUrl(item.imageUrl)} alt="" className="h-20 w-15 shrink-0 object-cover" />}
                  <div className="min-w-0 flex-[1_1_8rem] [overflow-wrap:anywhere]">
                    <p className="font-semibold">{item.name}</p>
                    <p className="mt-1 text-xs text-neutral-500">{item.colorName} / Size {item.size}</p>
                    <p className="mt-1 text-xs text-neutral-500">{formatCurrency(item.unitPrice)} × {item.quantity}</p>
                  </div>
                </div>
              </td>
              <td className="whitespace-nowrap text-right font-bold tabular-nums">{formatCurrency(item.unitPrice * item.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
