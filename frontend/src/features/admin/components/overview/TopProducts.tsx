import type { Report } from "../../types/overview/overview.types";

export function TopProducts({ products }: Readonly<Pick<Report, "products">>) {
  return (
    <article className="admin-panel ov-rank">
      <h2>Top 5 bán chạy</h2>
      <p>Số lượng đã giao trừ số lượng nhận hoàn</p>
      {!products.length && (
        <div className="ov-empty">Chưa có sản phẩm bán ra trong kỳ.</div>
      )}
      {products.map((p, i) => (
        <div className="ov-product" key={p.productId}>
          <span>0{i + 1}</span>
          <div>
            {p.name}
            <div className="ov-bar">
              <div
                style={{
                  width: (p.netQuantity / products[0].netQuantity) * 100 + "%",
                }}
              />
            </div>
          </div>
          <b>{p.netQuantity.toLocaleString("vi-VN")}</b>
        </div>
      ))}
    </article>
  );
}
