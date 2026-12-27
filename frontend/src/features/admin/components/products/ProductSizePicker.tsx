import { getAdminErrorMessage } from "../../api/shared/adminError";
import { useState } from "react";
import { createAdminSize } from "../../api/products/products.api";
import type { AdminSize } from "../../types/products/products.types";

const filters = ["Tất cả", "Quần áo / Chữ", "Số / Giày", "Freesize"];
function sizeGroup(size: AdminSize) {
  if (/^(FREE\s*SIZE|FS|ONE\s*SIZE)$/i.test(size.code) ||
      /free\s*size|one\s*size/i.test(size.label)) return 3;
  return /^\d+$/.test(size.code) ? 2 : 1;
}
const sections = [
  { id: 1, label: "Quần áo / Size chữ" },
  { id: 2, label: "Kích cỡ số (Quần / Giày)" },
  { id: 3, label: "Freesize" },
];

export function ProductSizePicker({ sizes, selected, onChange, onCreated }: {
  sizes: AdminSize[]; selected: string[]; onChange: (codes: string[]) => void;
  onCreated: () => Promise<unknown>;
}) {
  const [filter, setFilter] = useState(0);
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    if (!/^[A-Z0-9]{1,10}$/.test(code) || !name.trim()) {
      setError("Nhập tên size và mã size gồm 1–10 chữ hoặc số."); return;
    }
    setSaving(true); setError("");
    try {
      const size = await createAdminSize({ code, name: name.trim() });
      await onCreated();
      onChange([...new Set([...selected, size.code])]);
      setCreating(false); setCode(""); setName(""); setFilter(0);
    } catch (err) { setError(getAdminErrorMessage(err)); }
    finally { setSaving(false); }
  }
  return <div className="product-size-picker">
    <header>
      <div><strong>Size <em>*</em></strong><p>Chọn kích cỡ sản phẩm</p></div>
      <button type="button" className="product-size-add" onClick={()=>{setCreating(true);setError("");}}>＋ Tạo size mới</button>
    </header>
    <div className="product-size-filters" role="group" aria-label="Lọc nhóm size">
      {filters.map((label,index)=><button type="button" key={label} aria-pressed={filter===index} onClick={()=>setFilter(index)}>{label}</button>)}
    </div>
    {creating && <div className="product-size-create" onKeyDown={event=>{
      if(event.key==="Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
    }}>
      <strong>Tạo size mới</strong>
      {error && <p role="alert">{error}</p>}
      <label>Mã size<input maxLength={10} value={code} disabled={saving} onChange={e=>{
        setCode(e.target.value.toUpperCase());
      }}/></label>
      <label>Tên size<input maxLength={60} value={name} disabled={saving} onChange={e=>setName(e.target.value)}/></label>
      <button type="button" disabled={saving} onClick={()=>void save()}>{saving?"Đang lưu...":"Lưu size"}</button>
      <button type="button" disabled={saving} onClick={()=>setCreating(false)}>Hủy</button>
    </div>}
    {sections.filter(section=>!filter || filter===section.id).map(section=>{
      const items=sizes.filter(size=>sizeGroup(size)===section.id);
      if (section.id === 2) {
        items.sort((a, b) => Number(a.code) - Number(b.code));
      }
      return items.length ? <section key={section.id}>
        <h4>{section.label}</h4>
        <div className="product-size-chips">
          {items.map(size=><button type="button" key={size.code} title={size.label} aria-pressed={selected.includes(size.code)}
            onClick={()=>onChange(selected.includes(size.code)?selected.filter(code=>code!==size.code):[...selected,size.code])}>{size.code}</button>)}
        </div>
      </section> : null;
    })}
    {!sizes.some(size=>!filter || sizeGroup(size)===filter) && <p className="product-size-empty">Chưa có size trong nhóm này.</p>}
  </div>;
}
