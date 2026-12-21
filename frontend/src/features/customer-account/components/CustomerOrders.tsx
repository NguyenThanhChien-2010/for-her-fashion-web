import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { orderStatuses, paymentMethods } from "@/shared/lib/orderLabels";
import { fetchMyOrders, type CustomerOrder } from "../api/customer-account.api";
import { AccountPagination } from "./AccountPagination";

function label(labels: Record<string, string>, value: string) {
  return labels[value] ?? value;
}

function OrderRow({ order }: Readonly<{ order: CustomerOrder }>) {
  return (
    <tr className="border-b border-neutral-200 align-top">
      <th scope="row" className="py-5 pr-4 font-semibold [overflow-wrap:anywhere]">{order.code}</th>
      <td className="py-5 pr-4">
        <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleDateString("vi-VN")}</time>
      </td>
      <td className="py-5 pr-4">
        <p className="font-semibold">{label(orderStatuses, order.status)}</p>
        {order.status === "AWAITING_PAYMENT" && order.paymentStatus === "UNPAID" && (
          <Link to={"/checkout?orderId=" + encodeURIComponent(order.id)} className="mt-4 inline-block rounded-bl-2xl rounded-tr-2xl bg-neutral-900 px-5 py-3 font-semibold text-white">
            Tiếp tục thanh toán
          </Link>
        )}
      </td>
      <td className="py-5 pr-4">
          <ul className="divide-y divide-neutral-100">
            {order.items.map(item => (
              <li key={item.id} className="flex items-center gap-3 py-4 first:pt-0 last:pb-0">
                <img src={resolveAssetUrl(item.image.url)} alt="" loading="lazy" className="h-20 w-16 shrink-0 object-cover" />
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-semibold">{item.productName}</p>
                  <p className="mt-1 text-xs text-neutral-600">{item.colorName} / {item.sizeCode} × {item.quantity}</p>
                </div>
              </li>
            ))}
          </ul>
      </td>
      <td className="py-5 text-center">{label(paymentMethods, order.paymentMethod)}</td>
      <td className="py-5 text-right font-bold tabular-nums">{formatCurrency(order.totalAmount)}</td>
    </tr>
  );
}

export function CustomerOrders({ userId }: Readonly<{ userId: string }>) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["customer-orders", userId, page],
    queryFn: () => fetchMyOrders(page, 10),
  });
  return (
    <div className="mt-4 space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] table-fixed text-left text-sm" aria-label="Danh sách đơn hàng">
          <thead className="border-y border-neutral-200 text-xs uppercase text-neutral-500">
            <tr>
              <th scope="col" className="w-[15%] py-5 pr-4 font-semibold">Mã đơn hàng</th>
              <th scope="col" className="w-[14%] py-5 pr-4 font-semibold">Ngày</th>
              <th scope="col" className="w-[18%] py-5 pr-4 font-semibold">Trạng thái</th>
              <th scope="col" className="py-5 pr-4 font-semibold">Sản phẩm</th>
              <th scope="col" className="w-[14%] py-5 text-center font-semibold">Thanh toán</th>
              <th scope="col" className="w-[14%] py-5 text-right font-semibold">Tổng tiền</th>
            </tr>
          </thead>
          <tbody>
            {query.data?.items.map(order => <OrderRow key={order.id} order={order} />)}
          </tbody>
        </table>
      </div>
      {query.isPending && <p role="status" className="py-6">Đang tải đơn hàng…</p>}
      {query.isError && (
        <p role="alert" className="py-6 text-red-700">Không thể tải đơn hàng. <button className="underline" onClick={() => void query.refetch()}>Thử lại</button></p>
      )}
      {query.isSuccess && !query.data.items.length && <p className="py-8 text-center text-sm text-neutral-500">Bạn chưa có đơn hàng nào.</p>}
      <AccountPagination label="Phân trang đơn hàng" pagination={query.data?.pagination} onChange={setPage} />
    </div>
  );
}
