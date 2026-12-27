import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { AdminToast } from "../../components/shared/AdminToast";
import { OrderDateFilter, Pager } from "../../components/shared/ListControls";
import { listVouchers, voucherError, voucherStatuses } from "../../api/sales/vouchers.api";
import type { Voucher } from "../../types/sales/vouchers.types";
import { VoucherDialog, type VoucherAction } from "../../components/sales/VoucherDialog";

const sorts = {
  "createdAt:desc": "Mới nhất",
  "createdAt:asc": "Cũ nhất",
  "code:asc": "Mã A – Z",
  "percent:desc": "Mức giảm cao nhất",
  "endsAt:asc": "Kết thúc sớm nhất",
  "minSubtotal:asc": "Đơn tối thiểu thấp nhất",
  "maxDiscountAmount:desc": "Trần giảm cao nhất",
  "startsAt:desc": "Bắt đầu gần nhất",
};
const options = (values: Record<string, string>) =>
  Object.entries(values).map(([value, label]) => ({ value, label }));
const dates = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});
const date = (time: string) => dates.format(new Date(time));
function VoucherRow({
  item,
  admin,
  open,
}: Readonly<{
  item: Voucher;
  admin: boolean;
  open: (action: VoucherAction) => void;
}>) {
  return (
    <tr>
      <td data-label="Mã ưu đãi">
        <button
          className="voucher-code"
          onClick={() => open({ mode: "view", item })}
        >
          {item.code}
        </button>
      </td>
      <td data-label="Mức giảm">
        <strong>{item.percent.toLocaleString("vi-VN")}%</strong>
        <small>Tối đa {formatCurrency(item.maxDiscountAmount)}</small>
      </td>
      <td data-label="Đơn tối thiểu">
        {item.minSubtotal ? formatCurrency(item.minSubtotal) : "Không giới hạn"}
      </td>
      <td data-label="Thời gian áp dụng">
        <time dateTime={item.startsAt}>{date(item.startsAt)}</time>
        <small>Đến {date(item.endsAt)}</small>
      </td>
      <td data-label="Trạng thái">
        <span className="orders-badge" data-status={item.status}>
          {voucherStatuses[item.status]}
        </span>
      </td>
      <td data-actions="">
        <div className="voucher-actions">
          {admin ? (
            <>
              <button
                className="orders-button"
                onClick={() => open({ mode: "edit", item })}
              >
                Sửa
              </button>
              <button
                className="orders-button"
                onClick={() => open({ mode: "toggle", item })}
              >
                {item.isActive ? "Ẩn" : "Hiện"}
              </button>
              <button
                className="orders-button voucher-delete"
                onClick={() => open({ mode: "delete", item })}
              >
                Xóa
              </button>
            </>
          ) : (
            <button
              className="orders-button"
              onClick={() => open({ mode: "view", item })}
            >
              Xem chi tiết
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

export function AdminVouchersPage() {
  const [params, setParams] = useSearchParams();
  const [action, setAction] = useState<VoucherAction | null>(null);
  const [toast, setToast] = useState("");
  const client = useQueryClient();
  const account = getAuthAccount();
  const admin = account?.role === "ADMIN";
  const q = (params.get("q") ?? "").trim().slice(0, 40);
  const status = params.get("status") || "";
  const sort = params.get("sort") || "createdAt:desc";
  const [sortBy, sortOrder] = (
    Object.hasOwn(sorts, sort) ? sort : "createdAt:desc"
  ).split(":");
  const page = Math.max(
    1,
    Math.min(2147483647, Number.parseInt(params.get("page") || "1", 10) || 1),
  );
  const activeFrom = params.get("activeFrom") || "";
  const activeTo = params.get("activeTo") || "";
  const request = {
    page,
    limit: 10,
    sortBy,
    sortOrder,
    ...(q && { q }),
    ...(Object.hasOwn(voucherStatuses, status) && { status }),
    ...(activeFrom && { activeFrom }),
    ...(activeTo && { activeTo }),
  };
  const query = useQuery({
    queryKey: ["admin", "vouchers", account?.id, request],
    queryFn: ({ signal }) => listVouchers(request, signal),
    retry: false,
    refetchInterval: 60000,
  });
  const search = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (search.current && search.current.value.trim() !== q)
      search.current.value = q;
    return () => window.clearTimeout(timer.current);
  }, [q, params]);
  function apply(values: Record<string, string>, replace = false) {
    window.clearTimeout(timer.current);
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [key, value] of Object.entries({
      q: search.current?.value.trim() ?? q,
      ...values,
    })) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace });
  }
  function reset() {
    window.clearTimeout(timer.current);
    if (search.current) search.current.value = "";
    setParams({});
  }
  function close() {
    setAction(null);
    void client.invalidateQueries({ queryKey: ["admin", "voucher"] });
  }
  function done(message: string) {
    if (
      query.data?.items.length === 1 &&
      page > 1 &&
      action?.mode === "delete"
    )
      apply({ page: String(page - 1) }, true);
    setToast(message);
    close();
    void client.invalidateQueries({ queryKey: ["admin", "vouchers"] });
  }
  const filtered = !!(q || status || activeFrom || activeTo || page > 1);
  return (
    <section className="admin-page orders-page vouchers-page">
      <div className="admin-breadcrumb">For Her / Thanh toán &amp; ưu đãi</div>
      <header className="accounts-heading">
        <div>
          <h1>Mã ưu đãi</h1>
          <p>Quản lý mức giảm, điều kiện đơn hàng và thời gian áp dụng.</p>
        </div>
        {admin && (
          <button
            type="button"
            className="orders-button voucher-create"
            onClick={() => setAction({ mode: "create" })}
          >
            <span aria-hidden="true">＋</span> Tạo mã ưu đãi
          </button>
        )}
      </header>
      <div className="orders-filters voucher-filters">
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
            type="search"
            aria-label="Tìm mã ưu đãi"
            maxLength={40}
            placeholder="Tìm mã ưu đãi…"
            defaultValue={q}
            ref={search}
            onChange={() => {
              window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => apply({}, true), 350);
            }}
          />
        </form>
        <AdminSelect
          id="voucher-status"
          ariaLabel="Trạng thái"
          value={status}
          options={[
            { value: "", label: "Tất cả trạng thái" },
            ...options(voucherStatuses),
          ]}
          onChange={(status) => apply({ status })}
        />
        <AdminSelect
          id="voucher-sort"
          ariaLabel="Sắp xếp"
          value={sort}
          options={options(sorts)}
          onChange={(sort) => apply({ sort })}
        />
        <div className="orders-dates">
          <OrderDateFilter
            key={activeFrom + activeTo}
            title="Thời gian áp dụng"
            from={activeFrom}
            to={activeTo}
            apply={(activeFrom, activeTo) => apply({ activeFrom, activeTo })}
          />
          <button className="orders-button" onClick={reset}>
            Xóa bộ lọc
          </button>
        </div>
      </div>
      <section className="orders-panel" aria-busy={query.isFetching}>
        <h2>
          Danh sách mã ưu đãi
          {query.data && (
            <span className="orders-count">
              {query.data.pagination.total} mã
            </span>
          )}
        </h2>
        {query.isPending && (
          <div className="orders-state" role="status">
            Đang tải mã ưu đãi…
          </div>
        )}
        {query.isError && (
          <div className="orders-state" role="alert">
            {voucherError(query.error)}
            <button className="orders-button" onClick={() => query.refetch()}>
              Thử lại
            </button>
          </div>
        )}
        {query.isSuccess && (
          <>
            {query.data.items.length ? (
              <div className="orders-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Mã ưu đãi",
                        "Mức giảm",
                        "Đơn tối thiểu",
                        "Thời gian áp dụng",
                        "Trạng thái",
                        "Thao tác",
                      ].map((label) => (
                        <th key={label}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {query.data.items.map((item) => (
                      <VoucherRow
                        key={item.id}
                        item={item}
                        admin={admin}
                        open={setAction}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="orders-state">
                <svg
                  width="44"
                  height="44"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4z M9 15l6-6 M9 9h.1 M15 15h.1" />
                </svg>
                <strong>
                  {filtered ? "Không tìm thấy mã phù hợp" : "Chưa có mã ưu đãi"}
                </strong>
                {filtered ? (
                  <button className="orders-button" onClick={reset}>
                    Xóa bộ lọc
                  </button>
                ) : (
                  <p>Mã giảm giá theo phần trăm sẽ hiển thị tại đây.</p>
                )}
              </div>
            )}
            <Pager
              pagination={query.data.pagination}
              change={(page) => apply({ page: String(page) })}
            />
          </>
        )}
      </section>
      {action && <VoucherDialog action={action} close={close} done={done} />}
      {toast && <AdminToast title={toast} onClose={() => setToast("")} />}
    </section>
  );
}
