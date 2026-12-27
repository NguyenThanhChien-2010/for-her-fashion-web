import { getAdminErrorMessage } from "../../api/shared/adminError";
import { useEffect, useRef, useState } from "react";
import { createAdminColor } from "../../api/products/products.api";
import type { AdminColor } from "../../types/products/products.types";
import { resolveProductColor } from "@/shared/lib/productColor";

function swatch(color: AdminColor): string {
  const base = resolveProductColor("", color).hex;
  const name = normalize(color.name);
  // Keep the stored HEX as the base, and indicate patterns separately.
  if (/caro/.test(name)) {
    return `repeating-linear-gradient(0deg, transparent 0 3px, #ffffff99 3px 5px), repeating-linear-gradient(90deg, ${base} 0 3px, #ffffff99 3px 5px)`;
  }
  if (/soc/.test(name)) return `repeating-linear-gradient(45deg, ${base} 0 3px, #ffffffbb 3px 5px)`;
  if (/cham bi|(^| )bi( |$)/.test(name)) {
    return `radial-gradient(circle at 30% 30%, white 0 1px, transparent 1.5px), radial-gradient(circle at 70% 70%, white 0 1px, transparent 1.5px), ${base}`;
  }
  return base;
}

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase();
}

export function ProductColorPicker({ colors, selected, onChange, onCreated }: {
  colors: AdminColor[]; selected: string[]; onChange: (ids: string[]) => void;
  onCreated: () => Promise<unknown>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(selected);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [hex, setHex] = useState("#b31f29");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    function close(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const query = normalize(search);
  const visible = colors.filter(color => normalize(color.name).includes(query));
  function show() {
    if (!open) { setDraft(selected); setOpen(true); }
  }
  async function saveColor() {
    if (!name.trim()) {
      setError("Nhập tên màu."); return;
    }
    if (!/^#[0-9a-f]{6}$/i.test(hex.trim())) { setError("Mã HEX phải có dạng #RRGGBB."); return; }
    setSaving(true); setError("");
    try {
      const color = await createAdminColor({ name: name.trim(), hex: hex.trim().toUpperCase() });
      await onCreated();
      setDraft(ids => [...new Set([...ids, color.id])]);
      setCreating(false); setName("");
    } catch (err) { setError(getAdminErrorMessage(err)); }
    finally { setSaving(false); }
  }
  return <div className="product-color-picker" ref={root} onKeyDown={event => {
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
    if (event.key === "Escape" && open) { event.stopPropagation(); setOpen(false); }
  }}>
    <div className="product-color-heading">
      <strong>Màu sắc <em>*</em></strong>
      <button type="button" onClick={() => { show(); setCreating(true); setError(""); }}>＋ Thêm màu mới</button>
    </div>
    <div className="product-color-control">
      <div className="product-color-search">
        <span aria-hidden="true">⌕</span>
        <input aria-label="Tìm kiếm màu sắc" placeholder="Tìm kiếm hoặc chọn màu sắc..." value={search}
          onFocus={show} onChange={event => { setSearch(event.target.value); show(); }}
          aria-expanded={open} aria-controls={open ? "product-color-options" : undefined} />
        <button type="button" aria-label={open ? "Đóng danh sách màu" : "Mở danh sách màu"}
          onClick={() => open ? setOpen(false) : show()}>⌄</button>
      </div>
      <div className="product-color-selected">
        {colors.filter(color => (open ? draft : selected).includes(color.id)).map(color =>
          <button type="button" key={color.id} onClick={() => {
            if (open) setDraft(ids => ids.filter(id => id !== color.id));
            else onChange(selected.filter(id => id !== color.id));
          }} aria-label={"Bỏ màu " + color.name}>
            <i style={{ background: swatch(color) }} />{color.name}<span aria-hidden="true">×</span>
          </button>)}
        {!(open ? draft : selected).length && <small>Chưa chọn màu sắc</small>}
      </div>
    </div>
    {open && <div className="product-color-panel">
      {creating && <div className="product-color-create">
        <strong>Thêm màu mới</strong>
        {error && <p role="alert">{error}</p>}
        <input aria-label="Tên màu mới" placeholder="Tên màu" maxLength={60} value={name} onChange={e=>setName(e.target.value)} disabled={saving}/>
        <div className="product-color-hex-field">
          <input aria-label="Chọn màu" type="color" value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#b31f29"} onChange={e=>setHex(e.target.value.toUpperCase())} disabled={saving}/>
          <input aria-label="Mã màu HEX" type="text" placeholder="#RRGGBB" maxLength={7} value={hex} onChange={e=>setHex(e.target.value.toUpperCase())} disabled={saving} spellCheck={false}/>
        </div>
        <button type="button" disabled={saving} onClick={()=>void saveColor()}>{saving ? "Đang lưu..." : "Lưu màu"}</button>
        <button type="button" disabled={saving} onClick={()=>setCreating(false)}>Hủy</button>
      </div>}
      <div className="product-color-options" id="product-color-options" role="group" aria-label="Chọn màu sắc">
        {visible.map(color=><label key={color.id}>
          <input type="checkbox" checked={draft.includes(color.id)} onChange={e=>setDraft(ids=>
            e.target.checked ? [...ids,color.id] : ids.filter(id=>id!==color.id))}/>
          <i style={{background:swatch(color)}}/><span>{color.name}</span>
        </label>)}
        {!visible.length && <p>Không có màu phù hợp.</p>}
      </div>
      <footer><span>{visible.length}/{colors.length} màu</span><button type="button" onClick={()=>{
        onChange(draft); setOpen(false); setSearch("");
      }}>Áp dụng</button></footer>
    </div>}
  </div>;
}
