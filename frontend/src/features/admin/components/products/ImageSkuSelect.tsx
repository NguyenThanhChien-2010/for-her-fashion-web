import type { AdminProductImage, AdminProductVariant } from "../../api/products/products.api";
import { AdminSelect } from "../shared/AdminSelect";

interface Props {
  image: AdminProductImage;
  index: number;
  codes: string[];
  variants: AdminProductVariant[];
  sizes: string[];
  disabled: boolean;
  onChange: (sku: string, sizeCode?: string) => void;
}

export function ImageSkuSelect({ image, index, codes, variants, sizes, disabled, onChange }: Props) {
  if (codes.length < 2) return null;
  const selected = codes.includes(image.sku ?? "") ? image.sku ?? "" : "";
  const sizeFor = (sku: string) => variants.find(v =>
    v.sku.toUpperCase() === sku && v.colorId === image.colorId && sizes.includes(v.sizeCode)
  )?.sizeCode;
  return (
    <div className="image-sku-select">
      <AdminSelect
        id={`image-sku-${index}`}
        ariaLabel={`SKU của ảnh ${index + 1}`}
        value={selected}
        portal
        searchable={codes.length > 5}
        searchLabel="Tìm SKU"
        disabled={disabled}
        options={[{ value: "", label: "Chọn SKU" }, ...codes.map(code => ({ value: code, label: code }))]}
        onChange={sku => onChange(sku, sku ? sizeFor(sku) : undefined)}
      />
      {selected && sizes.length > 1 && (
        <select value={image.sizeCode ?? ""} aria-label={`Size cho SKU ảnh ${index + 1}`} disabled={disabled}
          onChange={event => onChange(selected, event.target.value)}>
          <option value="">Chọn size cho SKU</option>
          {sizes.map(code => <option key={code} value={code}>Size {code}</option>)}
        </select>
      )}
    </div>
  );
}
