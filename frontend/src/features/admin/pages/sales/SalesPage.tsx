export function SalesPage({ title }: { title: string }) {
  return (
    <section className="admin-page">
      <div className="admin-breadcrumb">For Her / Bán hàng</div>
      <header className="admin-page-heading">
        <div>
          <h1>{title}</h1>
          <p>Trang đang được phát triển.</p>
        </div>
      </header>
    </section>
  );
}
