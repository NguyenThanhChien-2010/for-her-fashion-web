import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { dropdownPosition } from "../../lib/dropdownPosition";
import type { AdminColor } from "../../types/products/products.types";
import { resolveProductColor } from "@/shared/lib/productColor";

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase();

export function ImageColorSelect({ colors, value, preferredIds, onChange, label }: {
  colors: AdminColor[]; value: string; preferredIds: string[];
  onChange: (id: string) => void; label: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<React.CSSProperties>({});
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  useEffect(() => {
    if (!open) return;
    searchInput.current?.focus();
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node) && !menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const reposition = (event: Event) => {
      if (event.target instanceof Node && menu.current?.contains(event.target)) return;
      const rect = trigger.current?.getBoundingClientRect();
      if (rect) setPosition(dropdownPosition(rect, window.innerHeight));
    };
    document.addEventListener("pointerdown", close);
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open]);
  const selected = colors.find(color => color.id === value);
  const results = colors.filter(color => normalize(color.name).includes(normalize(search)))
    .sort((a,b) => Number(preferredIds.includes(b.id))-Number(preferredIds.includes(a.id)));
  function choose(id: string) {
    onChange(id); setOpen(false); trigger.current?.focus();
  }
  return <div className="image-color-select" ref={root} onKeyDown={event=>{
    if(event.key==="Escape" && open){event.stopPropagation();setOpen(false);trigger.current?.focus();}
  }}>
    <button ref={trigger} type="button" aria-label={label} aria-expanded={open}
      onClick={()=>{
        const rect = trigger.current?.getBoundingClientRect();
        if (rect) setPosition(dropdownPosition(rect, window.innerHeight));
        setSearch("");setOpen(!open);
      }}>
      {selected && <i style={{background:resolveProductColor("",selected).hex}}/>}
      <span>{selected?.name ?? "Chọn màu"}</span>
      <svg className="image-color-chevron" viewBox="0 0 24 24" aria-hidden="true"
        style={{transform:open?"rotate(180deg)":undefined}}><path d="m7 10 5 5 5-5"/></svg>
    </button>
    {open && createPortal(<div ref={menu} className="image-color-menu" style={{position:"fixed",...position,zIndex:130}}>
      <input ref={searchInput} type="search" value={search} placeholder="Tìm màu..."
        aria-label="Tìm màu cho ảnh" onChange={event=>setSearch(event.target.value)}
        onKeyDown={event=>{
          if(event.key==="Enter"){event.preventDefault(); if(results.length)choose(results[0].id);}
          if(event.key==="ArrowDown"){event.preventDefault();menu.current?.querySelector<HTMLButtonElement>(".image-color-results button")?.focus();}
        }}/>
      <div className="image-color-results">
        {results.map(color=><button type="button" key={color.id} aria-pressed={value===color.id}
          onClick={()=>choose(color.id)}>
          <i style={{background:resolveProductColor("",color).hex}}/><span>{color.name}</span>
          {preferredIds.includes(color.id) && <small>Đã chọn</small>}
        </button>)}
        {!results.length && <p>Không có màu phù hợp.</p>}
      </div>
    </div>, document.body)}
  </div>;
}
