const highlights = [
  { name: "Áo dài Mộc Tâm", value: 18, width: "100%" },
  { name: "Áo kiểu cổ đức", value: 14, width: "78%" },
  { name: "Đầm thiết kế dáng A", value: 11, width: "61%" },
  { name: "Chân váy xếp ly", value: 8, width: "44%" },
  { name: "Áo bà ba", value: 6, width: "33%" },
] as const;

const recentOrders = [
  ["FH202611250001", "Nguyễn Phát Đạt", "850.000 đ", "Chờ xác nhận", "waiting"],
  ["FH202611250002", "Nguyễn Thành Đạt", "1.410.500 đ", "Đang giao", "shipping"],
  ["FH202611250003", "Lê Đức Quang Huy", "850.000 đ", "Chờ thanh toán", "payment"],
] as const;

export function AdminOverviewPage() {
  return (
    <section className="admin-page">
      <p className="admin-breadcrumb">For Her / Tổng quan</p>
      <h1>Tổng quan</h1>
      <p className="admin-period">1 - 30/11/2026 <span /> Báo cáo theo kỳ</p>

      <div className="admin-stat-grid">
        <article><small>Doanh thu ròng</small><strong>8.200.000 đ</strong><p>Đã giao − nhận hoàn</p></article>
        <article><small>Giá trị đã giao</small><strong>10.000.000 đ</strong><p>Trong kỳ báo cáo</p></article>
        <article><small>Giá trị nhận hoàn</small><strong>1.800.000 đ</strong><p>Trong kỳ báo cáo</p></article>
        <article><small>Đơn đã giao</small><strong>24</strong><p>Đơn giao thành công</p></article>
      </div>

      <div className="admin-overview-grid">
        <article className="admin-panel admin-chart-panel">
          <h2>Giá trị giao và nhận hoàn</h2>
          <p>1 – 30/11 <span /> Đơn vị: VNĐ</p>
          <div className="admin-chart" aria-label="Biểu đồ giá trị giao và nhận hoàn">
            {[58, 80, 65, 100, 44, 88, 65, 91, 125, 72].map((height, index) => (
              <span className="admin-bar-group" key={`${height}-${index}`}>
                <i style={{ height }} />
                <b style={{ height: index % 3 === 1 ? 18 : index % 4 === 0 ? 8 : 0 }} />
                <small>{17 + index}</small>
              </span>
            ))}
          </div>
          <div className="admin-chart-legend"><span className="delivered">Đã giao</span><span className="returned">Nhận hoàn</span></div>
        </article>

        <article className="admin-panel admin-highlights">
          <h2>Sản phẩm nổi bật</h2>
          <p>Top 5 sản phẩm</p>
          {highlights.map((item) => (
            <div className="admin-highlight" key={item.name}>
              <span><strong>{item.name}</strong><b>{item.value}</b></span>
              <i><b style={{ width: item.width }} /></i>
            </div>
          ))}
        </article>
      </div>

      <h2 className="admin-section-title">Đơn hàng gần đây</h2>
      <div className="admin-order-table-wrap">
        <table className="admin-order-table">
          <thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead>
          <tbody>
            {recentOrders.map(([code, customer, total, status, tone]) => (
              <tr key={code}><td data-label="Mã đơn">{code}</td><td data-label="Khách hàng">{customer}</td><td data-label="Tổng tiền">{total}</td><td data-label="Trạng thái"><span className={`admin-status admin-status--${tone}`}>{status}</span></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="admin-footnote">Doanh thu ròng không gồm phí vận chuyển.</p>
    </section>
  );
}
