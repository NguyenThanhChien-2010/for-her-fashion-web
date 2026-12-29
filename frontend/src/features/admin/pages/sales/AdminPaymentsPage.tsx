import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { paymentStates, orderStatuses } from "@/shared/lib/orderLabels";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { OrderDateFilter, Pager } from "../../components/shared/ListControls";
import { listPayments, methods, sources, states } from "../../api/sales/payments.api";
import type { PaymentRow, PaymentSource } from "../../types/sales/payments.types";

const labels = { ...states, ...paymentStates };
const dateTime = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});
const date = (value: string) => dateTime.format(new Date(value));
const options = (items: Record<string, string>) =>
  Object.entries(items).map(([value, label]) => ({ value, label }));
const sorts = { NEWEST: "Mới nhất", OLDEST: "Cũ nhất" };

function Badge({ item }: Readonly<{ item: PaymentRow }>) {
  return (
    <span className="orders-badge" data-status={item.status}>
      {labels[item.status] ?? item.status}
    </span>
  );
}

function PaymentDetail({
  item,
  source,
  close,
}: Readonly<{ item: PaymentRow; source: PaymentSource; close: () => void }>) {
  const ref = useRef<HTMLDialogElement>(null);
  const { search } = useLocation();
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const tailoring = source === "TAILORING";
  const cod = source === "COD";
  return (
    <dialog
      ref={ref}
      className="payment-detail"
      onCancel={close}
      aria-labelledby="payment-title"
    >
      <header>
        <h2 id="payment-title">
          {cod ? "Chi tiết thu hộ COD" : "Chi tiết giao dịch"}
        </h2>
        <button aria-label="Đóng" onClick={close}>
          ×
        </button>
      </header>
      <div className="payment-amount">
        <strong>{formatCurrency(item.amount)}</strong>
        <Badge item={item} />
      </div>
      <dl>
        <dt>{tailoring ? "Mã đặt may" : "Mã đơn hàng"}</dt>
        <dd>{item.code}</dd>
        <dt>Khách hàng</dt>
        <dd>{item.customer}</dd>
        <dt>Phương thức</dt>
        <dd>{methods[item.method] ?? item.method}</dd>
        <dt>Thời gian tạo</dt>
        <dd>{date(item.createdAt)}</dd>
        {item.orderStatus && (
          <>
            <dt>Trạng thái đơn</dt>
            <dd>{orderStatuses[item.orderStatus]}</dd>
          </>
        )}
        {!cod && (
          <>
            <dt>Mã tham chiếu</dt>
            <dd>{item.reference || "—"}</dd>
            <dt>Mã giao dịch cổng</dt>
            <dd>{item.transaction || "—"}</dd>
            <dt>Thời gian xác minh</dt>
            <dd>{item.verifiedAt ? date(item.verifiedAt) : "—"}</dd>
          </>
        )}
        {item.refundedAmount !== undefined && (
          <>
            <dt>Đã hoàn tiền</dt>
            <dd>{formatCurrency(item.refundedAmount)}</dd>
          </>
        )}
      </dl>
      <footer>
        <button className="orders-button" onClick={close}>
          Đóng
        </button>
        <Link
          className="orders-button"
          state={tailoring ? undefined : { from: "payments", listSearch: search }}
          to={
            (tailoring ? "/admin/tailoring-requests/" : "/admin/orders/") +
            item.targetId
          }
        >
          {tailoring ? "Xem yêu cầu đặt may" : "Xem đơn hàng"}
        </Link>
      </footer>
    </dialog>
  );
}

export function AdminPaymentsPage() {
  const [params, setParams] = useSearchParams();
  const [detail, setDetail] = useState<PaymentRow | null>(null);
  const [expanded, setExpanded] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const raw = params.get("source");
  const source: PaymentSource =
    raw === "COD" || raw === "TAILORING" ? raw : "ORDER";
  const cod = source === "COD";
  const statuses = cod ? paymentStates : states;
  const providers: Record<string, string> =
    source === "TAILORING"
      ? {
          MOMO: methods.MOMO,
          VNPAY: methods.VNPAY,
          VNPAY_MOCK: methods.VNPAY_MOCK,
        }
      : { MOMO: methods.MOMO, VNPAY: methods.VNPAY };
  const status = params.get("status") || "";
  const method = params.get("method") || "";
  const q = (params.get("q") ?? "").trim().slice(0, 255);
  const createdFrom = params.get("createdFrom") || "";
  const createdTo = params.get("createdTo") || "";
  const sort = params.get("sort") === "OLDEST" ? "OLDEST" : "NEWEST";
  const page = Math.max(
    1,
    Math.min(2147483647, Number.parseInt(params.get("page") ?? "1", 10) || 1),
  );
  const filters = {
    source,
    q,
    createdFrom,
    createdTo,
    sort,
    status: Object.hasOwn(statuses, status) ? status : "",
    method: !cod && Object.hasOwn(providers, method) ? method : "",
  };
  const request = {
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    page,
    limit: 10,
  };
  const query = useQuery({
    queryKey: ["admin", "payments", getAuthAccount()?.id, request],
    queryFn: ({ signal }) => listPayments(request, signal),
    retry: false,
  });
  const data = query.data;
  useEffect(() => {
    if (search.current && search.current.value.trim() !== q)
      search.current.value = q;
    return () => window.clearTimeout(timer.current);
  }, [q, params]);
  function apply(changes: Record<string, string>, replace = false) {
    window.clearTimeout(timer.current);
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({
      ...filters,
      q: search.current?.value.trim() ?? q,
      ...changes,
    })) {
      if (value && !(key === "sort" && value === "NEWEST"))
        next.set(key, value);
    }
    setParams(next, { replace });
  }
  function reset(nextSource: string) {
    window.clearTimeout(timer.current);
    if (search.current) search.current.value = "";
    setParams({ source: nextSource });
  }
  const errorStatus = isAxiosError(query.error)
    ? query.error.response?.status
    : undefined;
  const filtered = !!(
    q ||
    filters.method ||
    filters.status ||
    createdFrom ||
    createdTo ||
    page > 1
  );
  return (
    <section className="admin-page orders-page payments-page">
      <div className="admin-breadcrumb">For Her / Thanh toán &amp; ưu đãi</div>
      <header className="accounts-heading">
        <div>
          <h1>Giao dịch</h1>
          <p>Tra cứu thanh toán đơn hàng, đặt may và thu hộ COD.</p>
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
      <nav className="payment-tabs" aria-label="Nguồn giao dịch">
        {options(sources).map(({ value, label }) => (
          <button
            key={value}
            aria-pressed={source === value}
            onClick={() => {
              if (value !== source) reset(value);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      <div
        className="orders-filters payment-filters"
        data-expanded={expanded}
        data-cod={cod}
      >
        <form
          className="accounts-search"
          onSubmit={(e) => {
            e.preventDefault();
            apply({});
          }}
        >
          <svg
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="1.7"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
          <input
            ref={search}
            type="search"
            maxLength={255}
            aria-label="Tìm giao dịch"
            placeholder={
              cod
                ? "Tìm mã đơn, tên khách…"
                : "Tìm mã giao dịch, mã đơn, tên khách…"
            }
            defaultValue={q}
            onChange={() => {
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => apply({}, true), 350);
            }}
          />
        </form>
        <button
          className="orders-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Thu gọn" : "Bộ lọc và sắp xếp"}
          <span aria-hidden="true">{expanded ? "−" : "+"}</span>
        </button>
        {!cod && (
          <AdminSelect
            id="payment-method"
            ariaLabel="Phương thức"
            value={filters.method}
            options={[
              { value: "", label: "Tất cả phương thức" },
              ...options(providers),
            ]}
            onChange={(method) => apply({ method })}
          />
        )}
        <AdminSelect
          id="payment-status"
          ariaLabel="Trạng thái"
          value={filters.status}
          options={[
            { value: "", label: "Tất cả trạng thái" },
            ...options(statuses),
          ]}
          onChange={(status) => apply({ status })}
        />
        <AdminSelect
          id="payment-sort"
          ariaLabel="Sắp xếp"
          value={sort}
          options={options(sorts)}
          onChange={(sort) => apply({ sort })}
        />
        <div className="orders-dates">
          <OrderDateFilter
            key={source + createdFrom + createdTo}
            title={cod ? "Ngày đặt hàng" : "Ngày tạo giao dịch"}
            from={createdFrom}
            to={createdTo}
            apply={(createdFrom, createdTo) =>
              apply({ createdFrom, createdTo })
            }
          />
          <button className="orders-button" onClick={() => reset(source)}>
            Xóa bộ lọc
          </button>
        </div>
      </div>
      <section className="orders-panel" aria-busy={query.isFetching}>
        <h2>
          {cod ? "Đơn hàng thu hộ COD" : "Danh sách giao dịch"}
          {data && (
            <span className="orders-count">
              {data.pagination.total} {cod ? "đơn" : "giao dịch"}
            </span>
          )}
        </h2>
        {query.isPending && (
          <div role="status" className="orders-state">
            Đang tải giao dịch…
          </div>
        )}
        {query.isError && (
          <div role="alert" className="orders-state">
            {errorStatus === 403
              ? "Bạn không có quyền xem giao dịch."
              : errorStatus === 400
                ? "Vui lòng kiểm tra bộ lọc và khoảng ngày."
                : "Không thể tải giao dịch."}
            <button className="orders-button" onClick={() => query.refetch()}>
              Thử lại
            </button>
          </div>
        )}
        {data && (
          <>
            {data.items.length === 0 ? (
              <div className="orders-state">
                <svg
                  width="42"
                  height="42"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <path d="M2 10h20M6 15h4" />
                </svg>
                <strong>
                  {filtered
                    ? "Không tìm thấy kết quả phù hợp"
                    : cod
                      ? "Chưa có đơn thu hộ COD"
                      : "Chưa có giao dịch"}
                </strong>
                {filtered ? (
                  <button
                    className="orders-button"
                    onClick={() => reset(source)}
                  >
                    Xóa bộ lọc
                  </button>
                ) : (
                  <p>
                    {source === "ORDER"
                      ? "Các lần thanh toán qua MoMo và VNPay sẽ xuất hiện tại đây."
                      : source === "TAILORING"
                        ? "Các khoản đặt cọc và thanh toán đặt may sẽ xuất hiện tại đây."
                        : "Đơn thanh toán khi nhận hàng sẽ xuất hiện tại đây."}
                  </p>
                )}
              </div>
            ) : (
              <div className="orders-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{cod ? "Mã đơn hàng" : "Mã giao dịch"}</th>
                      <th>Khách hàng</th>
                      <th>{cod ? "Trạng thái đơn" : "Phương thức"}</th>
                      <th>Số tiền</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={item.id}>
                        <td data-label={cod ? "Mã đơn hàng" : "Mã giao dịch"}>
                          <strong>
                            {cod
                              ? item.code
                              : item.transaction || item.reference || "—"}
                          </strong>
                          <small>{date(item.createdAt)}</small>
                        </td>
                        <td data-label="Khách hàng">
                          {item.customer}
                          {!cod && <small>{item.code}</small>}
                        </td>
                        <td data-label={cod ? "Trạng thái đơn" : "Phương thức"}>
                          {item.orderStatus
                            ? orderStatuses[item.orderStatus]
                            : (methods[item.method] ?? item.method)}
                        </td>
                        <td data-label="Số tiền">
                          <strong>{formatCurrency(item.amount)}</strong>
                        </td>
                        <td data-label="Trạng thái">
                          <Badge item={item} />
                        </td>
                        <td data-actions="">
                          <button
                            className="orders-button"
                            onClick={() => setDetail(item)}
                          >
                            Xem chi tiết
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pager
              pagination={data.pagination}
              change={(n) => apply({ page: String(n) })}
            />
          </>
        )}
      </section>
      {detail && (
        <PaymentDetail
          item={detail}
          source={source}
          close={() => setDetail(null)}
        />
      )}
    </section>
  );
}
