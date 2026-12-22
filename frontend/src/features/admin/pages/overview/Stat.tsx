import { formatCurrency } from "@/shared/lib/formatCurrency";
const paths = [
  "M3 7h17v14H3z M3 7V5l14-3v5 M20 12h-6v4h6",
  "M4 7h16l1 14H3L4 7Z M8 9V6a4 4 0 0 1 8 0v3",
  "M15 20v-1a6 6 0 0 0-12 0v1 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M19 8v6m-3-3h6",
  "M8 4 3 9l5 5 M3 9h12a5 5 0 0 1 0 10H9",
  "M4 5h16v16H4z M8 3v4m8-4v4M4 10h16",
  "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  "M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10 M7.5 5l9 4",
];

export function Icon({ index }: Readonly<{ index: number }>) {
  return (
    <svg
      width="18"
      height="18"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[index]} />
    </svg>
  );
}

const number = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

export function Stat({
  card,
  index,
  unit,
  lowerIsBetter = false,
}: Readonly<{
  card: { label: string; value: number | null; prior: number | null };
  index: number;
  unit: "money" | "count" | "rate";
  lowerIsBetter?: boolean;
}>) {
  const { label, value, prior } = card;
  const rate = unit === "rate";
  const diff = value === null || prior === null ? null : value - prior;
  let change = "Chưa có cơ sở so sánh";
  if (diff === 0) change = "Không đổi";
  else if (diff !== null && rate) change = number(Math.abs(diff)) + " điểm %";
  else if (diff !== null && prior)
    change = number(Math.abs((100 * diff) / prior)) + "%";
  else if (diff !== null)
    change =
      unit === "money"
        ? formatCurrency(Math.abs(diff))
        : number(Math.abs(diff));
  const trend = diff ? (diff > 0 !== lowerIsBetter ? "up" : "down") : "";
  return (
    <article>
      <div className="ov-line">
        {label}
        <i>
          <Icon index={index} />
        </i>
      </div>
      <strong>
        {value === null
          ? "—"
          : unit === "money"
            ? formatCurrency(value)
            : number(value) + (rate ? "%" : "")}
      </strong>
      <p>
        <b className={trend}>
          {diff ? (diff > 0 ? "↑ " : "↓ ") : ""}
          {change}
        </b>
        {diff !== null && " so với kỳ trước"}
      </p>
    </article>
  );
}
