import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { orderStatuses, paymentMethods } from "@/shared/lib/orderLabels";
import { fetchMyOrder, fetchMyOrderHistory, fetchMyOrders } from "../api/customer-account.api";
import type { CustomerOrder } from "../types/customer-account.types";
import { AccountPagination } from "./AccountPagination";

function label(labels: Record<string, string>, value: string) {
  return labels[value] ?? value;
}

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", dateStyle: "medium", timeStyle: "short",
});

function OrderDetail({ orderId, userId, listUrl }: { orderId: string; userId: string; listUrl: string }) {
  const query = useQuery({
    queryKey: ["customer-order", userId, orderId],
    queryFn: () => fetchMyOrder(orderId),
    refetchInterval: 60_000,
  });
  const order = query.data;
  return (
    <div className="@container mt-4 space-y-6 border-t border-neutral-200 pt-5 text-sm">
      {query.isPending && <p role="status">Đang tải đơn hàng…</p>}
      {query.isError && <p role="alert">Không thể tải đơn hàng. <button className="underline" onClick={() => void query.refetch()}>Thử lại</button></p>}
      {order && (
        <>
          <div className="grid grid-cols-2 items-center gap-4 bg-neutral-50 p-4 @[580px]:grid-cols-[2fr_1fr_1fr] @[580px]:p-5">
            <div className="col-span-2 @[580px]:col-span-1">
              <h3 className="text-lg font-bold">Đơn hàng {order.code}</h3>
              <p className="mt-1 text-neutral-600">Đặt lúc <time dateTime={order.createdAt}>{dateTime.format(new Date(order.createdAt))}</time></p>
            </div>
            <div>
              <p className="text-neutral-600">Trạng thái hiện tại</p>
              <p className="mt-1 font-bold text-[#b31f29]">{label(orderStatuses, order.status)}</p>
            </div>
            <div className="text-right">
              <p className="text-neutral-600">Tổng tiền</p>
              <p className="mt-1 font-bold">{formatCurrency(order.totalAmount)}</p>
            </div>
          </div>
          <OrderProgress order={order} userId={userId} />
        </>
      )}
      <div className="flex justify-end">
        <Link to={listUrl} replace className="inline-flex min-h-10 items-center justify-center gap-2 rounded-bl-2xl rounded-tr-2xl border border-neutral-900 bg-neutral-900 px-4 py-2 text-center font-semibold text-white transition-colors hover:bg-white hover:text-neutral-900 @max-[400px]:w-full">
          <span aria-hidden="true">←</span> Quay lại danh sách đơn hàng
        </Link>
      </div>
    </div>
  );
}

function OrderProgress({ order, userId }: { order: CustomerOrder; userId: string }) {
  const [page, setPage] = useState(1);
  const history = useQuery({
    queryKey: ["customer-order-history", userId, order.id, page],
    queryFn: () => fetchMyOrderHistory(order.id, page),
    refetchInterval: 60_000,
    staleTime: 0,
  });
  return (
      <div>
        <h3 className="mb-5 text-base font-bold">Tiến trình đơn hàng</h3>
        {history.isPending && <p role="status">Đang tải tiến trình…</p>}
        {history.isError && <p role="alert">Không thể tải tiến trình. <button type="button" className="underline" onClick={() => void history.refetch()}>Thử lại</button></p>}
        {history.isSuccess && !history.data.items.length && <p>Chưa có lịch sử cập nhật trạng thái.</p>}
        <ol className="mt-4 ml-1">
          {history.data?.items.map((entry, index) => (
            <li key={entry.id} aria-current={page === 1 && index === 0 ? "step" : undefined}
              className="group relative flex flex-col gap-1 border-l border-neutral-200 pb-4 pl-5 last:border-transparent last:pb-0">
              <span className="absolute top-1 -left-[5px] size-[9px] rounded-full bg-red-700/30 group-aria-[current=step]:bg-red-700" />
              <span className="font-semibold">{label(orderStatuses, entry.status)}</span>
              <time className="text-xs text-neutral-600" dateTime={entry.occurredAt}>
                {dateTime.format(new Date(entry.occurredAt))}
              </time>
            </li>
          ))}
        </ol>
        <AccountPagination label="Phân trang tiến trình đơn hàng" pagination={history.data?.pagination} onChange={setPage} />
      </div>
  );
}

function OrderRow({ order, listUrl }: { order: CustomerOrder; listUrl: string }) {
  return (
    <tr className="border-b border-neutral-200 align-top @max-[840px]:grid @max-[840px]:grid-cols-2 @max-[840px]:gap-3 @max-[840px]:py-5 @max-[840px]:[&>*]:p-0">
      <th scope="row" className="py-5 pr-2 font-semibold [overflow-wrap:anywhere]">{order.code}</th>
      <td className="py-5 pr-2 @max-[840px]:text-right">
        <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleDateString("vi-VN")}</time>
      </td>
      <td className="py-5 pr-2 @max-[840px]:col-span-2">
        <p className="font-semibold">{label(orderStatuses, order.status)}</p>
        {order.status === "AWAITING_PAYMENT" && order.paymentStatus === "UNPAID" && (
          <Link to={"/checkout?orderId=" + encodeURIComponent(order.id)} className="mt-3 inline-flex items-center justify-center rounded-bl-xl rounded-tr-xl border border-neutral-900 bg-neutral-900 px-2 py-2 text-xs font-semibold whitespace-nowrap text-white @max-[840px]:min-h-11">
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
        <Link to={listUrl + "&orderId=" + encodeURIComponent(order.id)}
          className="inline-flex items-center justify-center rounded-bl-xl rounded-tr-xl border border-neutral-900 px-2 py-2 text-xs font-semibold transition-colors hover:bg-neutral-900 hover:text-white @max-[840px]:min-h-11 @max-[840px]:w-full">
          Xem đơn hàng
          <span className="sr-only"> {order.code}</span>
        </Link>
      </td>
    </tr>
  );
}

export function CustomerOrders({ userId }: Readonly<{ userId: string }>) {
  const [params, setParams] = useSearchParams();
  const requestedPage = Number(params.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const setPage = (next: number) => setParams({ section: "orders", page: String(next) });
  const orderId = params.get("orderId");
  const listUrl = "?section=orders" + (page > 1 ? "&page=" + page : "");
  const query = useQuery({
    enabled: !orderId,
    queryKey: ["customer-orders", userId, page],
    queryFn: () => fetchMyOrders(page, 10),
    refetchInterval: 60_000,
  });
  if (orderId) return <OrderDetail key={orderId} orderId={orderId} userId={userId} listUrl={listUrl} />;
  if (query.isSuccess && page > 1 && !query.data.items.length) {
    const { total, limit } = query.data.pagination;
    const lastPage = Math.max(1, Math.ceil(total / limit));
    if (page > lastPage) return <Navigate replace to={`?section=orders&page=${lastPage}`} />;
  }
  return (
    <div className="mt-4 space-y-4">
      <div className="@container">
        <table className="w-full table-fixed text-left text-[clamp(0.75rem,1.35cqw,0.875rem)] leading-snug wrap-anywhere @max-[840px]:block @max-[840px]:text-sm @max-[840px]:[&_tbody]:block" aria-label="Danh sách đơn hàng">
          <thead className="border-y border-neutral-200 text-[clamp(0.6875rem,1.2cqw,0.75rem)] uppercase text-neutral-500 @max-[840px]:sr-only">
            <tr>
              <th scope="col" className="w-[12%] py-5 pr-2 font-semibold">Mã đơn hàng</th>
              <th scope="col" className="w-[11%] py-5 pr-2 font-semibold">Ngày</th>
              <th scope="col" className="w-[max(15%,10rem)] py-5 pr-2 font-semibold">Trạng thái</th>
              <th scope="col" className="py-5 pr-2 font-semibold">Sản phẩm</th>
              <th scope="col" className="w-[12%] py-5 text-center font-semibold">Thanh toán</th>
              <th scope="col" className="w-[13%] py-5 text-center font-semibold">Tổng tiền</th>
              <th scope="col" className="w-[13%] py-5 text-center font-semibold">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {query.data?.items.map(order => (
              <OrderRow key={order.id} order={order} listUrl={listUrl} />
            ))}
          </tbody>
        </table>
      </div>
      {query.isPending && <p role="status" className="py-6">Đang tải đơn hàng…</p>}
      {query.isError && (
        <p role="alert" className="py-6 text-red-700">Không thể tải đơn hàng. <button className="underline" onClick={() => void query.refetch()}>Thử lại</button></p>
      )}
      {query.isSuccess && !query.data.items.length && <p className="py-8 text-center text-sm text-neutral-500">Bạn chưa có đơn hàng nào.</p>}
      <AccountPagination align="end" label="Phân trang đơn hàng" pagination={query.data?.pagination} onChange={setPage} />
    </div>
  );
}
