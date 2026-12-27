import type { AdminProductImage } from "../../types/products/products.types";
import { AdminSelect } from "../shared/AdminSelect";

interface Props {
  image: AdminProductImage;
  index: number;
  codes: string[];
  disabled: boolean;
  onChange: (sku: string) => void;
}

export function ImageSkuSelect({ image, index, codes, disabled, onChange }: Props) {
  if (codes.length < 2) return null;
  const selected = codes.includes(image.sku ?? "") ? image.sku ?? "" : "";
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
        onChange={onChange}
      />
    </div>
  );
}
