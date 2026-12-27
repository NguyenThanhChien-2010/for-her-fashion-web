import { TopProducts } from "../../components/overview/TopProducts";
import { Stat } from "../../components/overview/Stat";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate } from "react-router-dom";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { formatCurrency as money } from "@/shared/lib/formatCurrency";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { period, shortDate, todayVN } from "../../api/overview/overview.api";
import { RevenueChart } from "../../components/overview/RevenueChart";
import { getBusinessReport } from "../../api/operations/operations.api";
import type { Range, BusinessReport } from "../../types/operations/operations.types";
import { ExportButton, Pager, Retry, Timestamp } from "../../components/operations/shared";

const columns = [
  "Kỳ báo cáo",
  "Đơn đã giao",
  "Giá trị đã giao",
  "Nhận hoàn",
  "Doanh thu ròng",
];
function totals(report: BusinessReport) {
  return report.items.reduce(
    (sum, row) => ({
      count: sum.count + row.deliveredOrderCount,
      delivered: sum.delivered + row.deliveredRevenue,
      returned: sum.returned + row.returnedRevenue,
      net: sum.net + row.netRevenue,
    }),
    { count: 0, delivered: 0, returned: 0, net: 0 },
  );
}
async function download(report: BusinessReport) {
  const { default: write } = await import("write-excel-file/browser");
  const header = (...cells: string[]) =>
    cells.map((value) => ({
      value,
      fontWeight: "bold" as const,
      color: "#FFFFFF",
      backgroundColor: "#AC1927",
    }));
  const sum = totals(report);
  await write(
    [
      header(
        "FOR HER · Báo cáo kinh doanh",
        shortDate(report.from),
        shortDate(report.to),
      ),
      [
        report.dataStatus === "CONFIRMED" ? "Đã đối chiếu" : "Chờ đối chiếu",
        "Đơn vị VND",
        "Không gồm phí vận chuyển",
      ],
      header(...columns),
      ...report.items.map((r) => [
        shortDate(r.period),
        r.deliveredOrderCount,
        r.deliveredRevenue,
        r.returnedRevenue,
        r.netRevenue,
      ]),
      ["Tổng cộng", sum.count, sum.delivered, sum.returned, sum.net],
      header("Top 5 sản phẩm", "Đã giao", "Nhận hoàn", "Bán ròng"),
      ...report.products.map((p) => [
        p.name,
        p.deliveredQuantity,
        p.returnedQuantity,
        p.netQuantity,
      ]),
    ],
    { columns: [42, 19, 31, 20, 23].map((width) => ({ width })) },
  ).toFile(
    "For-Her-" + report.from + "-" + report.to + "-" + report.groupBy + ".xlsx",
  );
}

function asIsoDate(text: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return "";
  const iso = text.split("/").reverse().join("-");
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(iso)
    ? iso
    : "";
}

function ReportDate({
  label,
  value,
  onChange,
}: Readonly<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}>) {
  return (
    <div>
      <label>
        {label}
        <input
          type="text"
          className="ops-date-text"
          required
          placeholder="dd/mm/yyyy"
          maxLength={10}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <div className="ops-calendar">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M7 3v4m10-4v4M3 10h18" />
        </svg>
        <input
          type="date"
          aria-label={"Chọn lịch " + label.toLowerCase()}
          max={todayVN()}
          value={asIsoDate(value)}
          onChange={(e) => onChange(shortDate(e.target.value))}
        />
      </div>
    </div>
  );
}

function Filters({
  range,
  report,
  apply,
}: Readonly<{ range: Range; report?: BusinessReport; apply: (range: Range) => void }>) {
  const [draft, setDraft] = useState({
    ...range,
    from: shortDate(range.from),
    to: shortDate(range.to),
  });
  const [error, setError] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    const max = draft.groupBy === "DAY" ? 366 : 1827;
    const from = asIsoDate(draft.from);
    const to = asIsoDate(draft.to);
    if (!from || !to)
      return setError("Nhập ngày hợp lệ theo định dạng ngày/tháng/năm.");
    if (from > to)
      return setError("Ngày kết thúc phải từ ngày bắt đầu trở đi.");
    if (to > todayVN())
      return setError("Ngày kết thúc không được sau hôm nay.");
    if (Date.parse(to) - Date.parse(from) >= max * 86400000)
      return setError("Khoảng thời gian tối đa là " + max + " ngày.");
    setError("");
    apply({ ...draft, from, to });
  }
  return (
    <form className="admin-panel ops-filter" onSubmit={submit}>
      <ReportDate
        label="Từ ngày"
        value={draft.from}
        onChange={(from) => setDraft({ ...draft, from })}
      />
      <ReportDate
        label="Đến ngày"
        value={draft.to}
        onChange={(to) => setDraft({ ...draft, to })}
      />
      <div>
        Phân nhóm
        <AdminSelect<Range["groupBy"]>
          id="report-group"
          ariaLabel="Phân nhóm"
          value={draft.groupBy}
          options={[
            { value: "DAY", label: "Theo ngày" },
            { value: "MONTH", label: "Theo tháng" },
          ]}
          onChange={(groupBy) => setDraft({ ...draft, groupBy })}
        />
      </div>
      <button className="ops-action" type="submit">
        Xem báo cáo
      </button>
      {report && (
        <ExportButton key={range.from + range.to + range.groupBy} download={() => download(report)} />
      )}
      {error && <span role="alert">{error}</span>}
    </form>
  );
}

function Breakdown({ report }: Readonly<{ report: BusinessReport }>) {
  const [page, setPage] = useState(1);
  const rows = [...report.items].reverse().slice((page - 1) * 10, page * 10);
  return (
    <article className="admin-panel">
      <div className="ov-line">
        <h2>Chi tiết doanh thu</h2>
        <span className="ops-note">Không gồm phí vận chuyển</span>
      </div>
      <table className="ops-table ops-amounts">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.period}>
              <td>{shortDate(row.period)}</td>
              <td data-label={columns[1]}>{row.deliveredOrderCount}</td>
              <td data-label={columns[2]}>{money(row.deliveredRevenue)}</td>
              <td data-label={columns[3]}>{money(row.returnedRevenue)}</td>
              <td data-label={columns[4]}>
                <strong>{money(row.netRevenue)}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pager
        page={page}
        limit={10}
        total={report.items.length}
        onChange={setPage}
      />
    </article>
  );
}

function Results({ report }: Readonly<{ report: BusinessReport }>) {
  const sum = totals(report);
  const prior = report.previous;
  const stats = [
    {
      label: "Doanh thu ròng",
      value: sum.net,
      prior: prior?.netRevenue ?? null,
      icon: 0,
      unit: "money",
    },
    {
      label: "Đơn đã giao",
      value: sum.count,
      prior: prior?.deliveredOrderCount ?? null,
      icon: 1,
      unit: "count",
    },
    {
      label: "Giá trị đã giao",
      value: sum.delivered,
      prior: prior?.deliveredRevenue ?? null,
      icon: 6,
      unit: "money",
    },
    {
      label: "Giá trị nhận hoàn",
      value: sum.returned,
      prior: prior?.returnedRevenue ?? null,
      icon: 3,
      unit: "money",
    },
  ] as const;
  const pending = report.dataStatus === "PENDING_RECONCILIATION";
  return (
    <>
      <div className="ops-note flex flex-wrap items-center gap-3">
        <span
          className="ops-status"
          data-sync={pending ? "PENDING" : "CONFIRMED"}
        >
          {pending ? "Chờ đối chiếu" : "Đã đối chiếu"}
        </span>{" "}
        <span>
          Cập nhật lúc <Timestamp value={report.generatedAt} />
        </span>
      </div>
      {prior?.dataStatus === "PENDING_RECONCILIATION" && (
        <p>Kỳ trước có giao dịch chờ đối chiếu.</p>
      )}
      <div className="admin-stat-grid">
        {stats.map((card) => (
          <Stat
            key={card.label}
            card={card}
            index={card.icon}
            unit={card.unit}
            lowerIsBetter={card.icon === 3}
          />
        ))}
      </div>
      <div className={report.items.length > 1 ? "admin-overview-grid" : ""}>
        {report.items.length > 1 && <RevenueChart days={report.items} />}
        <TopProducts products={report.products} />
      </div>
      <Breakdown report={report} />
    </>
  );
}

export function Component() {
  const admin = getAuthAccount()?.role === "ADMIN";
  const [range, setRange] = useState<Range>(() => ({
    ...period(todayVN(), 30),
    groupBy: "DAY",
  }));
  const query = useQuery({
    queryKey: ["admin", "business-report", range],
    queryFn: ({ signal }) => getBusinessReport(range, signal),
    enabled: admin,
    retry: false,
  });
  if (!admin) return <Navigate to="/admin" replace />;
  const report = query.data;
  const key = range.from + range.to + range.groupBy;
  return (
    <section className="admin-page ov ops">
      <header className="ov-line">
        <div>
          <h1>Báo cáo kinh doanh</h1>
          <p>
            {shortDate(range.from)} – {shortDate(range.to)} ·{" "}
            {range.groupBy === "DAY" ? "Theo ngày" : "Theo tháng"}
          </p>
        </div>
      </header>
      <Filters
        range={range}
        report={query.isSuccess ? report : undefined}
        apply={(next) => {
          if (
            next.from === range.from &&
            next.to === range.to &&
            next.groupBy === range.groupBy
          )
            void query.refetch();
          else setRange(next);
        }}
      />
      {query.isFetching && <div role="status">Đang tải báo cáo…</div>}
      {query.isError && <Retry reload={() => void query.refetch()} />}
      {query.isSuccess && <Results key={key} report={query.data} />}
    </section>
  );
}
