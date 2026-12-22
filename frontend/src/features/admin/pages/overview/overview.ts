import { httpClient } from "@/shared/api/httpClient";
import { orderStatuses } from "@/shared/lib/orderLabels";
import type { OrderSummary } from "../../api/sales/orders.api";

type Range = { from: string; to: string };
type Summary = {
  netRevenue: number;
  deliveredQuantity: number;
  returnedQuantity: number;
  dataStatus: string;
};
type Activity = {
  newCustomers: number;
  orders: { status: OrderSummary["status"]; count: number }[];
};
export type Day = {
  period: string;
  deliveredRevenue: number;
  returnedRevenue: number;
  netRevenue: number;
};
type Product = { productId: string; name: string; netQuantity: number };

export const shortDate = (date: string) => date.split("-").reverse().join("/");
export const todayVN = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(
    new Date(),
  );

export function period(end: string, days: number, offset = 0): Range {
  const date = (ago: number) =>
    new Date(Date.parse(end) - ago * 86400000).toISOString().slice(0, 10);
  return { from: date(days + offset - 1), to: date(offset) };
}

const colors: Record<OrderSummary["status"], string> = {
  AWAITING_PAYMENT: "#aa6a12",
  AWAITING_CONFIRMATION: "#cf7420",
  CONFIRMED: "#4775bc",
  PREPARING: "#8663b8",
  SHIPPING: "#148795",
  DELIVERED: "#137958",
  CANCELLED: "#bc202c",
  DELIVERY_UNSUCCESSFUL: "#6b7182",
};

function metrics(summary: Summary, activity: Activity) {
  return {
    revenue: summary.netRevenue,
    orders: activity.orders.reduce((n, item) => n + item.count, 0),
    customers: activity.newCustomers,
    rate: summary.deliveredQuantity
      ? (100 * summary.returnedQuantity) / summary.deliveredQuantity
      : null,
  };
}

export async function loadReport(
  end: string,
  days: number,
  signal: AbortSignal,
) {
  const range = period(end, days);
  const previous = period(end, days, days);
  async function get<T>(route: string, params: Range) {
    const response = await httpClient.get<{ data: T }>(
      "/admin/reports/" + route,
      { params, signal },
    );
    return response.data.data;
  }
  const [summary, activity, prior, priorActivity, breakdown, products] =
    await Promise.all([
      get<Summary>("summary", range),
      get<Activity>("activity", range),
      get<Summary>("summary", previous),
      get<Activity>("activity", previous),
      get<{ items: Day[] }>("revenue-breakdown", range),
      get<{ items: Product[] }>("top-products", range),
    ]);
  const current = metrics(summary, activity);
  const before = metrics(prior, priorActivity);
  return {
    range,
    previous,
    days: breakdown.items,
    products: products.items,
    pending: [summary, prior].some(
      (s) => s.dataStatus === "PENDING_RECONCILIATION",
    ),
    total: current.orders,
    cards: [
      {
        label: "Doanh thu ròng",
        value: current.revenue,
        prior: before.revenue,
      },
      { label: "Đơn hàng", value: current.orders, prior: before.orders },
      {
        label: "Khách hàng mới",
        value: current.customers,
        prior: before.customers,
      },
      { label: "Tỷ lệ hoàn", value: current.rate, prior: before.rate },
    ],
    statuses: activity.orders
      .map(({ status, count }) => ({
        status,
        count,
        label: orderStatuses[status] ?? status,
        color: colors[status] ?? "#626779",
      }))
      .sort((a, b) => b.count - a.count),
  };
}

export type Report = Awaited<ReturnType<typeof loadReport>>;

export async function exportReport(report: Report, orders: OrderSummary[]) {
  const { default: write } = await import("write-excel-file/browser");
  const { range, previous } = report;
  const dates = (r: Range) => shortDate(r.from) + " – " + shortDate(r.to);
  const heading = (...labels: string[]) =>
    labels.map((value) => ({
      value,
      fontWeight: "bold" as const,
      color: "#FFFFFF",
      backgroundColor: "#AC1927",
    }));
  await write(
    [
      heading("FOR HER · Tổng quan", dates(range), dates(previous)),
      ...report.cards.map((c, i) => [
        c.label + (i === 3 ? " (%)" : ""),
        c.value,
        c.prior,
      ]),
      [
        report.pending
          ? "Có dữ liệu chờ đối chiếu"
          : "Doanh thu không gồm phí vận chuyển",
      ],
      [],
      heading("Ngày", "Đã giao (đ)", "Nhận hoàn (đ)", "Doanh thu ròng (đ)"),
      ...report.days.map((d) => [
        shortDate(d.period),
        d.deliveredRevenue,
        d.returnedRevenue,
        d.netRevenue,
      ]),
      [],
      heading("Top 5 bán chạy", "Số lượng bán ròng"),
      ...report.products.map((p) => [p.name, p.netQuantity]),
      [],
      heading("Trạng thái đơn hàng", "Số đơn"),
      ...report.statuses.map((s) => [s.label, s.count]),
      [],
      heading(
        "Đơn hàng gần đây",
        "Khách hàng",
        "Ngày đặt",
        "Trạng thái",
        "Tổng tiền (đ)",
      ),
      ...orders.map((o) => [
        o.kiotOrderCode || o.code,
        o.customerName,
        orderDate(o),
        orderStatuses[o.status],
        o.totalAmount,
      ]),
    ],
    { columns: [42, 32, 30, 28, 20].map((width) => ({ width })) },
  ).toFile("For-Her-" + range.from + "-" + range.to + ".xlsx");
}

export const orderDate = (o: OrderSummary) =>
  new Date(o.createdAt).toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
