import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { getProductPage } from "../api/home.api";
import { SearchIcon } from "./home.icons";

export function ProductSearch({ mobile = false, onClose }: { mobile?: boolean; onClose?: () => void }) {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const keyword = value.trim().replace(/\s+/g, " ");
  const show = open && keyword.length >= 2;
  const url = "/products?" + new URLSearchParams({ q: keyword });

  function closeSearch() {
    setOpen(false);
    input.current?.blur();
    onClose?.();
  }

  function finishSearch() {
    setValue("");
    setTerm("");
    closeSearch();
  }

  useEffect(() => {
    if (!show) return;
    // Mobile browsers can blur the input before a tapped link receives its click.
    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !form.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("focusin", dismissOutside, true);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("focusin", dismissOutside, true);
    };
  }, [show]);

  useEffect(() => {
    if (!show) return;
    const timer = window.setTimeout(() => setTerm(keyword), 300);
    return () => window.clearTimeout(timer);
  }, [keyword, show]);

  const results = useQuery({
    queryKey: ["product-suggestions", term],
    queryFn: ({ signal }) => getProductPage({ q: term, limit: 4 }, signal),
    enabled: show && term === keyword,
    retry: false,
  });

  return <form ref={form} role="search" className={mobile
    ? "relative border-b border-neutral-200 p-3 xl:hidden"
    : "relative hidden w-[311px] xl:block"}
    onKeyDown={event => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeSearch();
      }
    }}
    onSubmit={event => {
      event.preventDefault();
      if (!keyword) return input.current?.focus();
      finishSearch();
      navigate(url);
      window.scrollTo(0, 0);
    }}>
    <div className="relative">
      <input ref={input} autoFocus={mobile} type="search" enterKeyHint="search" maxLength={100}
        aria-label="Tìm kiếm sản phẩm" placeholder="Tìm kiếm sản phẩm..." autoComplete="off"
        value={value} onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onChange={event => { setValue(event.target.value); setOpen(true); }}
        className="h-11 w-full rounded-full border border-neutral-300 bg-white pl-11 pr-4 text-base outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 xl:h-9 xl:pl-10 xl:text-[0.7rem] xl:uppercase" />
      <button type="submit" aria-label="Tìm sản phẩm" className="absolute inset-y-0 left-0 grid w-11 place-items-center text-neutral-500 hover:text-black xl:w-10">
        <SearchIcon className="size-4" />
      </button>
    </div>
    {show && <div className="absolute inset-x-3 top-full z-50 max-h-[55dvh] overflow-y-auto overscroll-contain rounded-xl border border-neutral-200 bg-white text-sm shadow-lg xl:inset-x-0 xl:mt-2">
      {term !== keyword || results.isPending ? <p role="status" className="p-4">Đang tìm sản phẩm…</p>
        : results.isError ? <p role="alert" className="p-4">Không tải được gợi ý. Nhấn Enter để tìm lại.</p>
        : !results.data.items.length ? <p role="status" className="p-4">Không tìm thấy sản phẩm phù hợp.</p>
        : <>
          {results.data.items.map(product => <Link key={product.id} to={"/products/" + product.slug} onClick={finishSearch}
            className="flex items-center gap-3 border-b border-neutral-100 px-4 py-3 hover:bg-neutral-50 focus:bg-neutral-50">
            {product.images[0] && <img alt="" src={resolveAssetUrl(product.images[0].url)} className="h-16 w-12 shrink-0 object-cover" />}
            <span className="min-w-0">
              <span className="line-clamp-2 font-semibold">{product.name}</span>
              <span className="mt-1 block text-xs">{formatCurrency(product.salePrice)}</span>
            </span>
          </Link>)}
          <Link to={url} onClick={finishSearch} className="block py-3 text-center text-xs font-bold hover:text-[#b31f29]">
            Xem tất cả {results.data.pagination.total} kết quả →
          </Link>
        </>}
    </div>}
  </form>;
}
