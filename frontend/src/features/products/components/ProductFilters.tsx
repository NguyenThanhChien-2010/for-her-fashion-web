import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { CheckIcon, ChevronRightIcon } from "@/features/home/components/home.icons";
import { httpClient } from "@/shared/api/httpClient";
import "./product-filters.css";

interface Filters {
  colors: { id: string; name: string; hex: string | null }[];
  sizes: { code: string; label: string }[];
  maxPrice: number;
}

function checkColor(hex: string | null) {
  const rgb = Number.parseInt((hex ?? "#eeeeee").slice(1), 16);
  const brightness = (rgb >> 16) * 299 + ((rgb >> 8) & 255) * 587 + (rgb & 255) * 114;
  return brightness < 140000 ? "#fff" : "#171717";
}

function Group({ title, children }: Readonly<{title: ReactNode; children: ReactNode}>) {
  return <details className="group border-b border-neutral-200 last-of-type:border-0">
    <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-sm font-bold [&::-webkit-details-marker]:hidden">
      {title}
      <ChevronRightIcon className="size-4 shrink-0 text-neutral-500 transition-transform group-open:rotate-90" />
    </summary>
    <div className="pb-4">{children}</div>
  </details>;
}

const advancedFilters = [
  { name: "inStock", label: "Chỉ hiển thị còn hàng" },
  { name: "isNew", label: "Hàng New" },
  { name: "isBestSeller", label: "Hàng Best Seller" },
];

const money = (price: number) => price.toLocaleString("vi-VN") + " đ";

function PriceRange({ limit, low, high, setLow, setHigh }: Readonly<{
  limit: number; low: number; high: number;
  setLow: (n: number) => void; setHigh: (n: number) => void;
}>) {
  return <>
    <div className="filter-track">
      <div className="filter-fill" style={{ left: low / limit * 100 + "%", right: (1 - high / limit) * 100 + "%" }} />
      <input aria-label="Giá từ" aria-valuetext={money(low)} name="minPrice" type="range" min={0} max={limit}
        step={10000} value={low} style={{ zIndex: high === limit ? 2 : 1 }}
        onChange={event => setLow(Math.min(high, event.target.valueAsNumber))} />
      <input aria-label="Giá đến" aria-valuetext={money(high)} name="maxPrice" type="range" min={0} max={limit}
        step={10000} value={high} onChange={event => setHigh(Math.max(low, event.target.valueAsNumber))} />
    </div>
    <div className="mt-2 flex justify-between text-xs text-neutral-500">
      <span>{money(low)}</span><span>{money(high)}</span>
    </div>
  </>;
}

function DiscountRange({ value, change }: Readonly<{value: number; change: (n: number) => void}>) {
  return <div className="px-2 pt-8">
    <div className="filter-track filter-discount">
      <output className="absolute -top-8 -translate-x-1/2 rounded-md bg-neutral-800 px-2 py-1 text-xs text-white"
        style={{ left: "clamp(12px, " + value + "%, 100% - 12px)" }}>{value}%</output>
      <div className="filter-fill" style={{width: value + "%"}} />
      <input aria-label="Mức ưu đãi tối thiểu" aria-valuetext={value + "%"} name="minDiscountPercent"
        type="range" min={0} max={100} value={value} onChange={event => change(event.target.valueAsNumber)} />
    </div>
    <div className="mt-1 flex justify-between text-[11px] text-neutral-500">
      {[0, 25, 50, 75, 100].map(n => <button key={n} type="button" onClick={() => change(n)}
        className="flex w-0 cursor-pointer flex-col items-center gap-2 hover:text-black">
        <span className="h-1 w-px bg-neutral-400" />{n}%
      </button>)}
    </div>
  </div>;
}

export function ProductFilters({ categoryId }: Readonly<{categoryId?: string}>) {
  const [params, setParams] = useSearchParams();
  const [expanded, setExpanded] = useState(false);
  const filters = useQuery({
    queryKey: ["product-filters", categoryId],
    queryFn: async () => (await httpClient.get<{data: Filters}>("/products/filters", { params: { categoryId } })).data.data,
    select: data => ({
      ...data,
      sizes: [...data.sizes].sort((a, b) => Number(a.code === "FREESIZE") - Number(b.code === "FREESIZE")),
    }),
  });
  const limit = Math.max(10000000, Math.ceil((filters.data?.maxPrice ?? 0) / 10000) * 10000);
  const [low, setLow] = useState(Number(params.get("minPrice")) || 0);
  const [high, setHigh] = useState(params.has("maxPrice") ? Number(params.get("maxPrice")) : null);
  const [discount, setDiscount] = useState(Number(params.get("minDiscountPercent")) || 0);
  const [sizes, setSizes] = useState(params.getAll("sizeCodes"));
  const [colors, setColors] = useState(params.getAll("colorIds"));
  const colorNames = filters.data?.colors.filter(color => colors.includes(color.id)).map(color => color.name).join(", ");
  const [flags, setFlags] = useState(() =>
    advancedFilters.map(filter => filter.name).filter(name => params.get(name) === "true"),
  );

  function baseParams() {
    const next = new URLSearchParams(params);
    for (const field of ["minPrice", "maxPrice", "minDiscountPercent", "sizeCodes", "colorIds"]) next.delete(field);
    for (const { name } of advancedFilters) next.delete(name);
    return next;
  }
  function clear() {
    setLow(0);
    setHigh(null);
    setDiscount(0);
    setSizes([]);
    setColors([]);
    setFlags([]);
    setParams(baseParams());
  }
  function apply() {
    const next = baseParams();
    for (const size of sizes) next.append("sizeCodes", size);
    for (const color of colors) next.append("colorIds", color);
    if (low) next.set("minPrice", String(low));
    if (high !== null && high < limit) next.set("maxPrice", String(high));
    if (discount) next.set("minDiscountPercent", String(discount));
    for (const name of flags) next.set(name, "true");
    setParams(next);
    setExpanded(false);
  }
  return <aside className="self-start rounded-lg border border-neutral-200 bg-white p-4 text-neutral-800">
    <div className="flex items-center justify-between">
      <h2 className="hidden font-bold uppercase lg:block">Bộ lọc</h2>
      <button type="button" className="flex items-center gap-2 font-bold uppercase lg:hidden"
        aria-controls="collection-filters" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        Bộ lọc <ChevronRightIcon className={expanded ? "size-4 -rotate-90" : "size-4 rotate-90"} />
      </button>
      <button type="button" onClick={clear} className="cursor-pointer text-xs text-neutral-500 hover:text-black hover:underline">Xóa tất cả</button>
    </div>
    <form id="collection-filters" aria-label="Bộ lọc sản phẩm" className={expanded ? "mt-4" : "mt-4 hidden lg:block"}
      onSubmit={event => { event.preventDefault(); apply(); }}>
      {filters.isError && <p role="alert" className="text-sm text-red-700">Không tải được màu và size. <button type="button" className="underline" onClick={() => void filters.refetch()}>Thử lại</button></p>}
      {filters.isLoading && <p role="status" className="text-sm">Đang tải bộ lọc…</p>}
      {!!filters.data?.colors.length && <Group title={<span className="min-w-0 wrap-anywhere">
        Màu sắc{colorNames && <span className="font-medium">: {colorNames}</span>}
      </span>}>
        <div className="flex flex-wrap gap-1">
          {filters.data.colors.map(color => <button type="button" key={color.id} aria-label={color.name} title={color.name}
            aria-pressed={colors.includes(color.id)} onClick={() => setColors(toggle(colors, color.id))}
            className="group/color grid size-9 cursor-pointer place-items-center">
            <span style={{backgroundColor: color.hex ?? "#eee", color: checkColor(color.hex)}}
              className="grid size-[21px] place-items-center rounded-full border border-black/10 ring-offset-2 group-hover/color:ring-1 group-hover/color:ring-neutral-400">
              {colors.includes(color.id) && <CheckIcon aria-hidden="true" className="size-4" strokeWidth={2.6} />}
            </span>
          </button>)}
        </div>
      </Group>}
      {!!filters.data?.sizes.length && <Group title="Size">
        <div className="flex flex-wrap gap-2">
          {filters.data.sizes.map(({code}) => <button type="button" key={code} aria-pressed={sizes.includes(code)}
            onClick={() => setSizes(toggle(sizes, code))}
            className="h-10 min-w-10 cursor-pointer rounded border border-neutral-200 px-2 text-sm hover:border-neutral-800 aria-pressed:border-neutral-800 aria-pressed:bg-neutral-800 aria-pressed:font-bold aria-pressed:text-white">{code}</button>)}
        </div>
      </Group>}
      <Group title="Khoảng giá"><PriceRange limit={limit} low={low} high={high ?? limit} setLow={setLow} setHigh={setHigh} /></Group>
      <Group title="Mức ưu đãi"><DiscountRange value={discount} change={setDiscount} /></Group>
      <Group title="Nâng cao">
        {advancedFilters.map(({ name, label }) => (
          <label key={name} className="flex cursor-pointer items-center gap-2 py-2 text-sm">
            <input className="size-5 cursor-pointer accent-neutral-800" name={name} type="checkbox"
              checked={flags.includes(name)} onChange={() => setFlags(current => toggle(current, name))} />
            {label}
          </label>
        ))}
      </Group>
      <button type="submit" className="mt-4 h-11 w-full cursor-pointer rounded bg-neutral-800 text-xs font-bold uppercase text-white transition-colors hover:bg-black">Áp dụng</button>
    </form>
  </aside>;
}

function toggle(values: string[], value: string) {
  return values.includes(value) ? values.filter(item => item !== value) : [...values, value];
}
