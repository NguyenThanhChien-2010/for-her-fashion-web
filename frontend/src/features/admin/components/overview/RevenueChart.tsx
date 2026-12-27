import { useId, useState } from "react";
import { CubicBezierCurve, Vector2 } from "three";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { shortDate } from "../../api/overview/overview.api";
import type { Day } from "../../types/overview/overview.types";
import "../../styles/overview/revenue-chart.css";

const series = [
  { key: "deliveredRevenue", name: "Đã giao", color: "#ba1d2b" },
  { key: "returnedRevenue", name: "Nhận hoàn", color: "#42648c" },
] as const;
// Sample Three.js curves in chart coordinates. Horizontal handles keep each
// segment within the two observed values, including days with zero returns.
function seriesPath(
  days: Day[],
  x: (index: number) => number,
  y: (value: number) => number,
  key: (typeof series)[number]["key"],
) {
  const points = days.map((day, i) => new Vector2(x(i), y(day[key])));
  const samples = points.slice(1).flatMap((end, i) => {
    const start = points[i];
    const offset = (end.x - start.x) * 0.38;
    return new CubicBezierCurve(
      start,
      new Vector2(start.x + offset, start.y),
      new Vector2(end.x - offset, end.y),
      end,
    )
      .getPoints(24)
      .slice(1);
  });
  return (
    "M" +
    [points[0], ...samples]
      .map((p) => p.x.toFixed(3) + "," + p.y.toFixed(3))
      .join(" L")
  );
}

export function RevenueChart({ days }: Readonly<{ days: Day[] }>) {
  const peak = Math.max(
    1000000,
    ...days.map((day) => Math.max(day.deliveredRevenue, day.returnedRevenue)),
  );
  const unit = 10 ** Math.floor(Math.log10(peak / 4));
  const step = Math.ceil(peak / 4 / unit) * unit;
  const ticks = [4, 3, 2, 1, 0].map((n) => n * step);
  const x = (index: number) => (index * 100) / (days.length - 1);
  const y = (value: number) => 100 - (value / ticks[0]) * 100;
  const monthly = days[0].period.length === 7;
  const prefix = monthly ? "Tháng" : "Ngày";
  const labelCount = Math.min(monthly ? 5 : 7, days.length);
  const labels = Array.from({ length: labelCount }, (_, i) =>
    Math.round((i * (days.length - 1)) / (labelCount - 1)),
  );
  const curves = series.map((item) => ({
    ...item,
    path: seriesPath(days, x, y, item.key),
  }));
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  return (
    <article className="admin-panel revenue-chart" aria-labelledby={id}>
      <div className="revenue-heading">
        <div>
          <h2 id={id}>Biểu đồ doanh thu</h2>
          <p>Giá trị hàng giao và nhận hoàn (VNĐ)</p>
        </div>
        <div className="revenue-legend">
          {series.map((item) => (
            <span key={item.key}>
              <i style={{ background: item.color }} />
              {item.name}
            </span>
          ))}
        </div>
      </div>
      <div
        className="revenue-plot"
        data-dense={days.length > 14}
        onPointerLeave={() => setActive(null)}
      >
        {ticks.map((value) => (
          <div
            key={value}
            className="revenue-gridline"
            style={{ top: y(value) + "%" }}
          >
            <span>
              {value.toLocaleString("vi-VN", {
                notation: "compact",
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {curves.map(({ key, path, color }) => (
            <g key={key}>
              <defs>
                <linearGradient id={id + key} x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor={color} stopOpacity=".22" />
                  <stop offset="1" stopColor={color} stopOpacity=".015" />
                </linearGradient>
              </defs>
              <path d={path + " L100,100 H0 Z"} fill={`url(#${id + key})`} />
              <path
                d={path}
                fill="none"
                stroke={color}
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          ))}
        </svg>
        {days.map((day, i) => (
          <button
            type="button"
            key={day.period}
            className="revenue-day"
            style={{ left: x(i) + "%", width: x(1) + "%" }}
            aria-label={`${prefix} ${shortDate(day.period)}, đã giao ${formatCurrency(day.deliveredRevenue)}, nhận hoàn ${formatCurrency(day.returnedRevenue)}`}
            data-active={active === i}
            onPointerEnter={() => setActive(i)}
            onClick={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setActive(null);
            }}
          >
            {series.map(({ key, color }) => (
              <i
                key={key}
                style={{ top: y(day[key]) + "%", background: color }}
              />
            ))}
          </button>
        ))}
        {labels.map((i) => (
          <span key={i} className="revenue-date" style={{ left: x(i) + "%" }}>
            {monthly ? shortDate(days[i].period) : shortDate(days[i].period).slice(0, 5)}
          </span>
        ))}
        {active !== null && (
          <div
            className="revenue-tooltip"
            aria-hidden="true"
            style={{
              left: `clamp(0px, calc(${x(active)}% - 95px), 100% - 190px)`,
            }}
          >
            <strong>{prefix} {shortDate(days[active].period)}</strong>
            {series.map(({ key, color, name }) => (
              <div key={key}>
                <span>
                  <i style={{ background: color }} />
                  {name}
                </span>
                <b>{formatCurrency(days[active][key])}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
