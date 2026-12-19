import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { AdminSelect } from "../../components/shared/AdminSelect";
import {
  deliveryStates,
  fetchOrder,
  fetchOrderHistory,
  listOrders,
  orderStatuses,
  paymentMethods,
  paymentStates,
  syncStates,
  type OrderFilters,
  type OrderSummary,
  type Pagination,
} from "../../api/sales/orders.api";

const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const date = (value: string) => dateFormatter.format(new Date(value));
const sorts = { NEWEST: "Mới nhất", OLDEST: "Cũ nhất" };
function options(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}
const selections = [
  {
    key: "status",
    label: "Trạng thái đơn",
    options: [
      { value: "", label: "Tất cả trạng thái" },
      ...options(orderStatuses),
    ],
  },
  {
    key: "paymentMethod",
    label: "Thanh toán",
    options: [
      { value: "", label: "Tất cả phương thức" },
      ...options(paymentMethods),
    ],
  },
  {
    key: "syncStatus",
    label: "KiotViet",
    options: [{ value: "", label: "Đồng bộ KiotViet" }, ...options(syncStates)],
  },
  { key: "sort", label: "Sắp xếp", options: options(sorts) },
] as const;
function selected<T extends string>(
  values: Record<T, string>,
  raw: string | null,
) {
  return raw && Object.hasOwn(values, raw) ? (raw as T) : "";
}
function readFilters(params: URLSearchParams): OrderFilters {
  return {
    q: (params.get("q") ?? "").trim().slice(0, 255),
    status: selected(orderStatuses, params.get("status")),
    paymentMethod: selected(paymentMethods, params.get("paymentMethod")),
    syncStatus: selected(syncStates, params.get("syncStatus")),
    sort: selected(sorts, params.get("sort")) || "NEWEST",
    createdFrom: params.get("createdFrom") ?? "",
    createdTo: params.get("createdTo") ?? "",
  };
}
function OrderDateFilter({
  from,
  to,
  apply,
}: {
  from: string;
  to: string;
  apply: (from: string, to: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState(from);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function change(start: string, end: string) {
    close();
    apply(start, end);
  }
  return (
    <div
      className="inventory-date-filter"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          close();
        }
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          setOpen(false);
      }}
    >
      <button
        ref={trigger}
        className="inventory-date-button"
        type="button"
        aria-expanded={open}
        aria-controls="orders-date-panel"
        data-filtered={Boolean(from || to)}
        onClick={() => {
          setStartDate(from);
          setOpen(!open);
        }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M7 2v6M17 2v6M3 11h18" />
        </svg>
        Lọc ngày
      </button>
      {open && (
        <form
          id="orders-date-panel"
          className="inventory-date-panel"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            change(String(data.get("from")), String(data.get("to")));
          }}
        >
          <strong>Ngày đặt hàng</strong>
          <small>Theo giờ Việt Nam (UTC+7).</small>
          <label>
            Từ ngày
            <input
              type="date"
              name="from"
              min="1000-01-01"
              max="9999-12-31"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label>
            Đến ngày
            <input
              type="date"
              name="to"
              min={startDate || "1000-01-01"}
              max="9999-12-31"
              defaultValue={to}
            />
          </label>
          <div>
            <button type="button" onClick={() => change("", "")}>
              Xóa ngày
            </button>
            <button type="submit">Áp dụng</button>
          </div>
        </form>
      )}
    </div>
  );
}
function FilterBar({
  initial,
  apply,
}: {
  initial: OrderFilters;
  apply: (params: URLSearchParams) => void;
}) {
  const searchInput = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (searchInput.current && searchInput.current.value.trim() !== initial.q) {
      searchInput.current.value = initial.q;
    }
    return () => window.clearTimeout(timer.current);
  }, [initial.q]);

  const [expanded, setExpanded] = useState(false);
  const filtersCount = [
    initial.status,
    initial.paymentMethod,
    initial.syncStatus,
    initial.sort !== "NEWEST",
  ].filter(Boolean).length;
  function clearFilters() {
    window.clearTimeout(timer.current);
    if (searchInput.current) searchInput.current.value = "";
    apply(new URLSearchParams());
  }

  function submit(changes: Partial<OrderFilters> = {}) {
    window.clearTimeout(timer.current);
    const filters = {
      ...initial,
      ...changes,
      q: searchInput.current?.value ?? initial.q,
    };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters))
      if (value.trim() && !(key === "sort" && value === "NEWEST"))
        params.set(key, value.trim());
    apply(params);
  }
  return (
    <div className="orders-filters" data-expanded={expanded}>
      <form
        className="accounts-search"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          stroke="currentColor"
          strokeWidth="1.7"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        <input
          type="search"
          aria-label="Tìm đơn hàng"
          maxLength={255}
          placeholder="Tìm mã đơn hoặc tên khách…"
          ref={searchInput}
          defaultValue={initial.q}
          onChange={() => {
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => submit(), 300);
          }}
        />
      </form>
      <button
        type="button"
        className="orders-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "Thu gọn" : "Bộ lọc và sắp xếp"}
        {filtersCount > 0 && ` (${filtersCount})`}
        <span aria-hidden="true">{expanded ? "−" : "+"}</span>
      </button>
      {selections.map(({ key, options, label }) => (
        <AdminSelect
          key={key}
          id={"orders-" + key}
          value={initial[key]}
          ariaLabel={label}
          options={[...options]}
          onChange={(value) => submit({ [key]: value })}
        />
      ))}
      <div className="orders-dates">
        <OrderDateFilter
          from={initial.createdFrom}
          to={initial.createdTo}
          apply={(createdFrom, createdTo) => submit({ createdFrom, createdTo })}
        />
        <button type="button" className="orders-button" onClick={clearFilters}>
          Xóa bộ lọc
        </button>
      </div>
    </div>
  );
}
function Status({ status }: { status: OrderSummary["status"] }) {
  return (
    <span className="orders-badge" data-status={status}>
      {orderStatuses[status]}
    </span>
  );
}
function Pager({
  pagination: { page, limit, total },
  change,
}: {
  pagination: Pagination;
  change: (page: number) => void;
}) {
  if (total <= limit) return null;
  return (
    <footer className="accounts-footer">
      <span>
        {total > (page - 1) * limit
          ? `Hiển thị ${(page - 1) * limit + 1}–${Math.min(total, page * limit)} / ${total}`
          : ""}
      </span>
      <nav className="accounts-pagination" aria-label="Phân trang">
        <button
          aria-label="Trang trước"
          disabled={page <= 1}
          onClick={() => change(page - 1)}
        >
          ‹
        </button>
        <span aria-current="page">{page}</span>
        <button
          aria-label="Trang sau"
          disabled={page * limit >= total}
          onClick={() => change(page + 1)}
        >
          ›
        </button>
      </nav>
    </footer>
  );
}
function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  return (
    <div role="alert" className="orders-state">
      <p>
        {status === 404
          ? "Không tìm thấy đơn hàng."
          : status === 403
            ? "Bạn không có quyền xem dữ liệu này."
            : status === 400
              ? "Thông tin truy vấn không hợp lệ."
              : "Không tải được dữ liệu. Vui lòng thử lại."}
      </p>
      <button className="orders-button" onClick={retry}>
        Thử lại
      </button>
    </div>
  );
}

export function AdminOrdersPage() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const page = Math.max(
    1,
    Math.min(2147483647, Number.parseInt(params.get("page") || "1", 10) || 1),
  );
  const query = useQuery({
    queryKey: ["admin", "orders", filters, page],
    queryFn: ({ signal }) => listOrders(filters, page, signal),
    retry: false,
  });
  const data = query.data;
  const search = params.toString();
  return (
    <section className="admin-page orders-page">
      <div className="admin-breadcrumb">For Her / Bán hàng</div>
      <header className="accounts-heading">
        <div>
          <h1>Quản lý đơn hàng</h1>
          <p>Theo dõi đơn hàng, thanh toán và đồng bộ với KiotViet.</p>
        </div>
        <button
          className="orders-button"
          disabled={query.isFetching}
          onClick={() => query.refetch()}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            stroke="currentColor"
            fill="none"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d="M20 11a8 8 0 1 0-1 5M20 5v6h-6" />
          </svg>
          Làm mới
        </button>
      </header>
      <FilterBar
        initial={filters}
        apply={(next) => setParams(next, { replace: true })}
      />
      <section className="orders-panel" aria-busy={query.isFetching}>
        <h2>
          Danh sách đơn hàng{" "}
          {data && (
            <span className="orders-count">{data.pagination.total} đơn</span>
          )}
        </h2>
        {query.isPending ? (
          <p className="orders-state" role="status">
            Đang tải đơn hàng…
          </p>
        ) : query.isError ? (
          <LoadError error={query.error} retry={() => query.refetch()} />
        ) : (
          data && (
            <>
              <div className="orders-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Mã đơn / Ngày đặt</th>
                      <th>Khách hàng</th>
                      <th>Tổng tiền</th>
                      <th>Thanh toán</th>
                      <th>Trạng thái đơn</th>
                      <th>KiotViet</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.length ? (
                      data.items.map((o) => (
                        <tr key={o.id}>
                          <td data-label="Mã đơn / Ngày đặt">
                            <strong>{o.code}</strong>
                            <small>{date(o.createdAt)}</small>
                          </td>
                          <td data-label="Khách hàng">{o.customerName}</td>
                          <td data-label="Tổng tiền">
                            <strong>{formatCurrency(o.totalAmount)}</strong>
                          </td>
                          <td data-label="Thanh toán">
                            <strong>{paymentMethods[o.paymentMethod]}</strong>
                            <small data-payment={o.paymentStatus}>
                              {paymentStates[o.paymentStatus]}
                            </small>
                          </td>
                          <td data-label="Trạng thái đơn">
                            <Status status={o.status} />
                          </td>
                          <td data-label="KiotViet">
                            <span data-sync={o.syncStatus}>
                              {syncStates[o.syncStatus]}
                            </span>
                            {o.kiotOrderCode && (
                              <small>{o.kiotOrderCode}</small>
                            )}
                          </td>
                          <td data-actions="">
                            <Link
                              className="orders-button"
                              to={`/admin/orders/${o.id}`}
                              state={{ listSearch: search }}
                            >
                              Xem chi tiết
                            </Link>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7}>
                          <div className="orders-state">
                            <svg
                              width="40"
                              height="40"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.3"
                              aria-hidden="true"
                            >
                              <path d="M3 8l9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5M12 13v10M7 6l9 5v4" />
                            </svg>
                            <strong>
                              {search
                                ? "Không tìm thấy đơn hàng phù hợp"
                                : "Chưa có đơn hàng"}
                            </strong>
                            {search ? (
                              <p>Thử đổi từ khóa hoặc điều kiện lọc.</p>
                            ) : (
                              <p>Đơn hàng mới sẽ xuất hiện tại đây.</p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pager
                pagination={data.pagination}
                change={(next) => {
                  const p = new URLSearchParams(params);
                  p.set("page", String(next));
                  setParams(p);
                }}
              />
            </>
          )
        )}
      </section>
    </section>
  );
}
function OrderHistory({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["admin", "orders", id, "history", page],
    queryFn: ({ signal }) => fetchOrderHistory(id, page, signal),
    retry: false,
  });
  return (
    <section className="orders-panel">
      <h2>Lịch sử đơn hàng</h2>
      {query.isPending ? (
        <p className="orders-state">Đang tải lịch sử…</p>
      ) : query.isError ? (
        <LoadError error={query.error} retry={() => query.refetch()} />
      ) : (
        <>
          {query.data.items.length ? (
            <ol className="orders-events">
              {query.data.items.map((event) => (
                <li key={event.id}>
                  <strong>{orderStatuses[event.status]}</strong>
                  <small>
                    {date(event.occurredAt)} ·{" "}
                    {event.source === "KIOTVIET" ? "KiotViet" : "Website"}
                  </small>
                </li>
              ))}
            </ol>
          ) : (
            <p className="orders-state">Chưa có lịch sử đơn hàng.</p>
          )}
          <Pager pagination={query.data.pagination} change={setPage} />
        </>
      )}
    </section>
  );
}

export function AdminOrderDetailPage() {
  const { orderId = "" } = useParams();
  const location = useLocation();
  const listSearch = location.state?.listSearch;
  const query = useQuery({
    queryKey: ["admin", "orders", orderId],
    queryFn: ({ signal }) => fetchOrder(orderId, signal),
    retry: false,
  });
  const o = query.data;
  return (
    <section className="admin-page orders-page">
      <div className="admin-breadcrumb">For Her / Bán hàng / Đơn hàng</div>
      <header className="accounts-heading">
        <div>
          <h1>{o ? "Đơn hàng " + o.code : "Chi tiết đơn hàng"}</h1>
          {o && <p>Ngày đặt {date(o.createdAt)}</p>}
        </div>
        <Link
          className="account-back"
          to={{
            pathname: "/admin/orders",
            search: typeof listSearch === "string" ? listSearch : "",
          }}
          replace
        >
          <span aria-hidden="true">←</span> Quay lại
        </Link>
      </header>
      {query.isPending ? (
        <p className="orders-state">Đang tải đơn hàng…</p>
      ) : query.isError ? (
        <LoadError error={query.error} retry={() => query.refetch()} />
      ) : (
        o && (
          <div className="orders-layout">
            <div>
              <section className="orders-panel">
                <h2>
                  Sản phẩm <Status status={o.status} />
                </h2>
                <ul className="orders-items">
                  {o.items.map((item) => (
                    <li key={item.id}>
                      <img
                        onError={(event) => {
                          event.currentTarget.style.visibility = "hidden";
                        }}
                        src={resolveAssetUrl(item.image.url)}
                        alt=""
                        loading="lazy"
                      />
                      <div>
                        <strong>{item.productName}</strong>
                        <small>
                          {item.colorName} / {item.sizeCode} · {item.sku}
                        </small>
                        <small>
                          {formatCurrency(item.unitPrice)} × {item.quantity}
                        </small>
                      </div>
                      <div>
                        <strong>{formatCurrency(item.netAmount)}</strong>
                        {item.discountAmount > 0 && (
                          <small>
                            Đã giảm {formatCurrency(item.discountAmount)}
                          </small>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                <dl className="orders-totals">
                  <div>
                    <dt>Tạm tính</dt>
                    <dd>{formatCurrency(o.subtotal)}</dd>
                  </div>
                  <div>
                    <dt>Giảm giá</dt>
                    <dd>
                      {o.discountAmount > 0 ? "−" : ""}
                      {formatCurrency(o.discountAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt>Phí vận chuyển</dt>
                    <dd>{formatCurrency(o.shippingFee)}</dd>
                  </div>
                  <div>
                    <dt>Tổng tiền</dt>
                    <dd>{formatCurrency(o.totalAmount)}</dd>
                  </div>
                </dl>
              </section>
              <section className="orders-panel">
                <h2>Thông tin giao hàng</h2>
                <dl>
                  <div>
                    <dt>Khách đặt</dt>
                    <dd>{o.customerName}</dd>
                  </div>
                  <div>
                    <dt>Người nhận</dt>
                    <dd>{o.address.recipientName}</dd>
                  </div>
                  <div>
                    <dt>Số điện thoại</dt>
                    <dd>{o.address.phone}</dd>
                  </div>
                  <div>
                    <dt>Địa chỉ</dt>
                    <dd>{o.address.addressLine}</dd>
                  </div>
                  <div>
                    <dt>Vận chuyển</dt>
                    <dd>{deliveryStates[o.deliveryStatus]}</dd>
                  </div>
                  {o.note && (
                    <div>
                      <dt>Ghi chú</dt>
                      <dd>{o.note}</dd>
                    </div>
                  )}
                </dl>
              </section>
            </div>
            <div>
              <section className="orders-panel">
                <h2>Thanh toán và đồng bộ</h2>
                <dl>
                  <div>
                    <dt>Phương thức</dt>
                    <dd>{paymentMethods[o.paymentMethod]}</dd>
                  </div>
                  <div>
                    <dt>Thanh toán</dt>
                    <dd data-payment={o.paymentStatus}>
                      {paymentStates[o.paymentStatus]}
                    </dd>
                  </div>
                  {o.paymentExpiresAt && o.paymentStatus === "UNPAID" && (
                    <div>
                      <dt>Hạn thanh toán</dt>
                      <dd>{date(o.paymentExpiresAt)}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Đồng bộ</dt>
                    <dd data-sync={o.syncStatus}>{syncStates[o.syncStatus]}</dd>
                  </div>
                  <div>
                    <dt>Mã KiotViet</dt>
                    <dd>{o.kiotOrderCode || "—"}</dd>
                  </div>
                </dl>
              </section>
              <OrderHistory key={o.id} id={o.id} />
            </div>
          </div>
        )
      )}
    </section>
  );
}
