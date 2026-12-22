import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { orderStatuses, paymentMethods } from "@/shared/lib/orderLabels";
import { fetchMyOrderHistory, fetchMyOrders, type CustomerOrder } from "../api/customer-account.api";
import { AccountPagination } from "./AccountPagination";

function label(labels: Record<string, string>, value: string) {
  return labels[value] ?? value;
}

type RowProps = Readonly<{ order: CustomerOrder; userId: string }>;

function OrderProgress({ order, userId }: RowProps) {
  const [page, setPage] = useState(1);
  const history = useQuery({
    queryKey: ["customer-order-history", userId, order.id, page],
    queryFn: () => fetchMyOrderHistory(order.id, page),
    staleTime: 0,
  });
  return (
    <tr className="border-b border-neutral-200 bg-neutral-50 @max-[840px]:block">
      <td colSpan={7} className="p-5 @max-[840px]:block @max-[840px]:px-2">
        <h3 className="font-bold">Tiến trình đơn hàng {order.code}</h3>
        {history.isPending && <p role="status">Đang tải tiến trình…</p>}
        {history.isError && <p role="alert">Không thể tải tiến trình. <button type="button" className="underline" onClick={() => void history.refetch()}>Thử lại</button></p>}
        {history.isSuccess && !history.data.items.length && <p>Chưa có lịch sử cập nhật trạng thái.</p>}
        <ol className="mt-4 ml-1">
          {history.data?.items.map((entry, index) => (
            <li key={entry.id} aria-current={page === 1 && index === 0 ? "step" : undefined}
              className="group relative flex gap-4 border-l border-neutral-200 pb-4 pl-5 last:border-transparent last:pb-0">
              <span className="absolute top-1 -left-[5px] size-[9px] rounded-full bg-red-700/30 group-aria-[current=step]:bg-red-700" />
              <time className="text-neutral-600" dateTime={entry.occurredAt}>
                {new Date(entry.occurredAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "medium", timeStyle: "short" })}
              </time>
              <span className="font-semibold">{label(orderStatuses, entry.status)}</span>
            </li>
          ))}
        </ol>
        <AccountPagination label="Phân trang tiến trình đơn hàng" pagination={history.data?.pagination} onChange={setPage} />
      </td>
    </tr>
  );
}

function OrderRow({ order, userId }: RowProps) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
    <tr className="border-b border-neutral-200 align-top @max-[840px]:grid @max-[840px]:grid-cols-2 @max-[840px]:gap-3 @max-[840px]:py-5 @max-[840px]:[&>*]:p-0">
      <th scope="row" className="py-5 pr-2 font-semibold [overflow-wrap:anywhere]">{order.code}</th>
      <td className="py-5 pr-2 @max-[840px]:text-right">
        <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleDateString("vi-VN")}</time>
      </td>
      <td className="py-5 pr-2 @max-[840px]:col-span-2">
        <p className="font-semibold">{label(orderStatuses, order.status)}</p>
        {order.status === "AWAITING_PAYMENT" && order.paymentStatus === "UNPAID" && (
          <Link to={"/checkout?orderId=" + encodeURIComponent(order.id)} className="mt-3 inline-block rounded-bl-2xl rounded-tr-2xl bg-neutral-900 px-2 py-3 text-center font-semibold text-white">
            Tiếp tục thanh toán
          </Link>
        )}
      </td>
      <td className="py-5 pr-2 @max-[840px]:col-span-2">
          <ul className="divide-y divide-neutral-100">
            {order.items.map(item => (
              <li key={item.id} className="flex items-center gap-2 py-4 first:pt-0 last:pb-0">
                <img src={resolveAssetUrl(item.image.url)} alt="" loading="lazy" className="aspect-4/5 w-[clamp(48px,5.5cqw,64px)] shrink-0 object-cover" />
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-semibold">{item.productName}</p>
                  <p className="mt-1 text-xs text-neutral-600">{item.colorName} / {item.sizeCode} × {item.quantity}</p>
                </div>
              </li>
            ))}
          </ul>
      </td>
      <td className="py-5 text-center @max-[840px]:text-left">{label(paymentMethods, order.paymentMethod)}</td>
      <td className="py-5 text-center font-bold tabular-nums @max-[840px]:text-right">{formatCurrency(order.totalAmount)}</td>
      <td className="py-5 text-center @max-[840px]:col-span-2">
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(open => !open)}
          className="rounded-bl-xl rounded-tr-xl border border-neutral-900 px-2 py-2 text-xs font-semibold transition-colors hover:bg-neutral-900 hover:text-white @max-[840px]:min-h-11 @max-[840px]:w-full">
          {expanded ? "Thu gọn" : "Xem đơn hàng"}
          <span className="sr-only"> {order.code}</span>
        </button>
      </td>
    </tr>
    {expanded && <OrderProgress order={order} userId={userId} />}
    </>
  );
}

export function CustomerOrders({ userId }: Readonly<{ userId: string }>) {
  const [params, setParams] = useSearchParams();
  const requestedPage = Number(params.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const setPage = (next: number) => setParams({ section: "orders", page: String(next) });
  const query = useQuery({
    queryKey: ["customer-orders", userId, page],
    queryFn: () => fetchMyOrders(page, 10),
  });
  return (
    <div className="mt-4 space-y-4">
      <div className="@container">
        <table className="w-full table-fixed text-left text-[clamp(0.75rem,1.35cqw,0.875rem)] leading-snug wrap-anywhere @max-[840px]:block @max-[840px]:text-sm @max-[840px]:[&_tbody]:block" aria-label="Danh sách đơn hàng">
          <thead className="border-y border-neutral-200 text-[clamp(0.6875rem,1.2cqw,0.75rem)] uppercase text-neutral-500 @max-[840px]:sr-only">
            <tr>
              <th scope="col" className="w-[12%] py-5 pr-2 font-semibold">Mã đơn hàng</th>
              <th scope="col" className="w-[11%] py-5 pr-2 font-semibold">Ngày</th>
              <th scope="col" className="w-[15%] py-5 pr-2 font-semibold">Trạng thái</th>
              <th scope="col" className="py-5 pr-2 font-semibold">Sản phẩm</th>
              <th scope="col" className="w-[12%] py-5 text-center font-semibold">Thanh toán</th>
              <th scope="col" className="w-[13%] py-5 text-center font-semibold">Tổng tiền</th>
              <th scope="col" className="w-[13%] py-5 text-center font-semibold">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {query.data?.items.map(order => (
              <OrderRow key={order.id} order={order} userId={userId} />
            ))}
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
