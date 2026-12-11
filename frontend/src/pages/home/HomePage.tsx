export function HomePage() {
  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between px-5">
          <a className="text-xl font-bold" href="/">For Her Fashion</a>
          <nav aria-label="Điều hướng chính" className="flex gap-5 text-sm font-medium">
            <a className="hover:text-rose-700" href="#about">Giới thiệu</a>
            <a className="hover:text-rose-700" href="#services">Dịch vụ</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 py-20 text-center sm:py-28">
          <p className="text-sm font-semibold uppercase tracking-widest text-rose-700">Thời trang dành cho nữ</p>
          <h1 className="mx-auto mt-4 max-w-3xl text-balance text-4xl font-bold leading-tight sm:text-6xl">
            Tự tin theo phong cách riêng của bạn
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-stone-600">
            Khám phá sản phẩm thời trang nữ và dịch vụ đặt may theo yêu cầu.
          </p>
          <a className="mt-8 inline-flex min-h-12 items-center rounded-full bg-stone-900 px-6 font-semibold text-white hover:bg-rose-700" href="#services">
            Khám phá ngay
          </a>
        </section>

        <section id="services" className="bg-white py-16">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-center text-3xl font-bold">Dịch vụ nổi bật</h2>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                ["Sản phẩm mới", "Cập nhật những thiết kế mới nhất."],
                ["Đặt may riêng", "May theo form và số đo của khách hàng."],
                ["Tư vấn tận tâm", "Hỗ trợ chọn kiểu dáng và chất liệu phù hợp."],
              ].map(([title, description]) => (
                <article key={title} className="rounded-2xl border border-stone-200 bg-stone-50 p-6">
                  <h3 className="text-xl font-semibold">{title}</h3>
                  <p className="mt-3 leading-7 text-stone-600">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
