import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { fetchProductSizeChart } from "../api/products.api";

const labels: Record<string, string> = {
  length: "Dài", sleeveLength: "Dài tay", shirtLength: "Dài áo", bottomLength: "Dài",
  chest: "Ngực", waist: "Eo", hip: "Hông", shoulder: "Vai", v1: "V1", v2: "V2",
  neck: "Cổ", height: "Chiều cao", weight: "Cân nặng",
};
const sizeOrder = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];

export function ProductSizeGuide({ productId, productName, onClose }: {
  productId: string; productName: string; onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const chart = useQuery({
    queryKey: ["products", productId, "size-chart"],
    queryFn: () => fetchProductSizeChart(productId),
    retry: false,
  });
  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog?.showModal();
    return () => {
      dialog?.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  const rows = [...(chart.data?.rows ?? [])].sort((a, b) => {
    const left = sizeOrder.indexOf(a.sizeCode.toUpperCase());
    const right = sizeOrder.indexOf(b.sizeCode.toUpperCase());
    return (left < 0 ? 99 : left) - (right < 0 ? 99 : right) ||
      a.sizeCode.localeCompare(b.sizeCode, "vi", { numeric: true });
  });
  const fields = Array.from(new Set(rows.flatMap((row) => Object.keys(row.measurements))));
  const preferred = fields.includes("v1") ? ["v1", "sleeveLength", "shirtLength"]
    : fields.includes("v2") ? ["v2", "bottomLength"]
    : ["length", "sleeveLength", "shoulder", "chest", "waist", "hip"];
  fields.sort((a, b) => (preferred.includes(a) ? preferred.indexOf(a) : 99) -
    (preferred.includes(b) ? preferred.indexOf(b) : 99));
  const unavailable = isAxiosError(chart.error) && chart.error.response?.status === 404;

  return createPortal(
    <dialog ref={dialogRef} className="product-size-guide" aria-labelledby="product-size-guide-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <button type="button" className="product-size-guide-close" aria-label="Đóng bảng tư vấn size" onClick={onClose}>×</button>
      <h2 id="product-size-guide-title">BẢNG TƯ VẤN SIZE</h2>
      <p className="product-size-guide-product">{productName}</p>
      {chart.isPending ? <p className="product-size-guide-state" role="status">Đang tải bảng size...</p>
        : chart.isError ? <div className="product-size-guide-state" role="alert">
          <p>{unavailable ? "Sản phẩm chưa có bảng hướng dẫn size phù hợp." : "Không thể tải bảng size. Vui lòng thử lại."}</p>
          {!unavailable && <button type="button" onClick={() => void chart.refetch()}>Thử lại</button>}
        </div>
        : !rows.length || !fields.length ? <p className="product-size-guide-state">Bảng size chưa có số đo.</p>
        : <>
          <div className="product-size-guide-table">
            <table>
              <caption><span>Đơn vị: {chart.data.unit}</span></caption>
              <thead><tr><th scope="col">STT</th><th scope="col">TÊN GỌI / SIZE</th>
                {rows.map((row) => <th scope="col" key={row.sizeCode}>{row.sizeCode}</th>)}
              </tr></thead>
              <tbody>{fields.map((field, index) => <tr key={field}>
                <td>{index + 1}</td><th scope="row">{labels[field] ?? field}</th>
                {rows.map((row) => <td key={row.sizeCode}>{row.measurements[field] ?? "—"}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
          {chart.data.instructions && <p className="product-size-guide-instructions">{chart.data.instructions}</p>}
        </>}
    </dialog>, document.body,
  );
}
