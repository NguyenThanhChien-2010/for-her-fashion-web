import { Icon, Stat } from "../../components/overview/Stat";
import { TopProducts } from "../../components/overview/TopProducts";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { listOrders, orderStatuses } from "../../api/sales/orders.api";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { exportReport, loadReport, orderDate, period, shortDate, todayVN } from "../../api/overview/overview.api";
import type { Report } from "../../types/overview/overview.types";
import { RevenueChart } from "../../components/overview/RevenueChart";

const number = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

function ReportPanels({ report }: Readonly<{ report: Report }>) {
  const { products, statuses, total } = report;
  return (
    <>
      {report.pending && (
        <p role="status">Một số giao dịch trong hai kỳ đang chờ đối chiếu.</p>
      )}
      <div className="admin-stat-grid">
        {report.cards.map((card, index) => (
          <Stat
            key={card.label}
            card={card}
            index={index}
            unit={index === 0 ? "money" : index === 3 ? "rate" : "count"}
            lowerIsBetter={index === 3}
          />
        ))}
      </div>
      <div className="admin-overview-grid">
        <RevenueChart key={report.range.from} days={report.days} />
        <TopProducts products={products} />
      </div>
      <article className="admin-panel ov-status">
        <div className="ov-line">
          <h2>Trạng thái đơn hàng</h2>
          <span>{number(total)} đơn</span>
        </div>
        <div className="ov-strip" aria-hidden="true">
          {statuses.map((s) => (
            <span
              key={s.status}
              style={{ flex: s.count, background: s.color }}
            />
          ))}
        </div>
        <div className="ov-key">
          {statuses.map((s) => (
            <span key={s.status}>
              <i style={{ background: s.color }} />
              {s.label} <b>{s.count}</b> ({number((100 * s.count) / total)}%)
            </span>
          ))}
        </div>
        {!total && <p>Chưa có đơn hàng trong kỳ.</p>}
      </article>
    </>
  );
}

export function AdminOverviewPage() {
  const [days, setDays] = useState(30);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const account = getAuthAccount();
  const admin = account?.role === "ADMIN";
  const end = todayVN();
  const { from, to } = period(end, days);
  const report = useQuery({
    queryKey: ["overview", account?.id, end, days],
    queryFn: ({ signal }) => loadReport(end, days, signal),
    enabled: admin,
    staleTime: 60000,
    retry: 1,
  });
  const recent = useQuery({
    queryKey: ["overview-orders", account?.id, from, to],
    queryFn: ({ signal }) =>
      listOrders(
        {
          createdFrom: from,
          createdTo: to,
          sort: "NEWEST",
          status: "",
          paymentMethod: "",
          syncStatus: "",
          q: "",
        },
        1,
        signal,
      ),
    staleTime: 60000,
    retry: 1,
  });
  const orders = recent.data?.items.slice(0, 5) ?? [];
  async function download() {
    if (!report.data || !recent.data) return;
    setSaving(true);
    setFailed(false);
    try {
      await exportReport(report.data, orders);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="admin-page ov">
      <header className="ov-line">
        <div>
          <h1>Tổng quan</h1>
          <p>
            {shortDate(from)} – {shortDate(to)}
          </p>
        </div>
        <div className="ov-actions">
          <div className="ov-period">
            <Icon index={4} />
            <AdminSelect
              id="overview-period"
              ariaLabel="Kỳ báo cáo"
              value={String(days)}
              options={[7, 14, 30, 90].map((n) => ({
                value: String(n),
                label: `${n} ngày qua`,
              }))}
              onChange={(value) => {
                setDays(Number(value));
                setFailed(false);
              }}
            />
          </div>
          {admin && (
            <button
              disabled={saving || !report.isSuccess || !recent.isSuccess}
              onClick={download}
            >
              <Icon index={5} />
              {saving ? "Đang xuất…" : "Xuất Excel"}
            </button>
          )}
        </div>
      </header>
      {failed && <p role="alert">Không thể xuất Excel. Vui lòng thử lại.</p>}
      {admin && report.isPending && (
        <div className="admin-panel ov-empty" role="status">
          Đang tải báo cáo…
        </div>
      )}
      {admin && report.isError && (
        <p role="alert">
          Không thể tải báo cáo.{" "}
          <button onClick={() => report.refetch()}>Thử lại</button>
        </p>
      )}
      {admin && report.isSuccess && <ReportPanels report={report.data} />}
      <article className="admin-panel ov-recent">
        <div className="ov-line">
          <h2>Đơn hàng gần đây</h2>
          <Link to={"/admin/orders?createdFrom=" + from + "&createdTo=" + to}>
            Xem tất cả →
          </Link>
        </div>
        {recent.isError && (
          <p role="alert">
            Không thể tải đơn hàng.{" "}
            <button onClick={() => recent.refetch()}>Thử lại</button>
          </p>
        )}
        {recent.isPending && <p role="status">Đang tải đơn hàng…</p>}
        {recent.isSuccess && !orders.length && (
          <div className="ov-empty">Chưa có đơn hàng trong kỳ.</div>
        )}
        {!!orders.length && (
          <table>
            <thead>
              <tr>
                {[
                  "Mã đơn hàng",
                  "Khách hàng",
                  "Ngày đặt",
                  "Trạng thái",
                  "Tổng tiền",
                ].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link to={"/admin/orders/" + o.id}>
                      {o.kiotOrderCode || o.code}
                    </Link>
                  </td>
                  <td>{o.customerName}</td>
                  <td>{orderDate(o)}</td>
                  <td>
                    <span data-status={o.status}>
                      {orderStatuses[o.status] ?? o.status}
                    </span>
                  </td>
                  <td>{formatCurrency(o.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </article>
      {admin && (
        <p className="ov-note">
          Doanh thu ròng không gồm phí vận chuyển. Tỷ lệ hoàn tính theo số sản
          phẩm nhận hoàn trên số sản phẩm đã giao trong kỳ.
        </p>
      )}
    </section>
  );
}
