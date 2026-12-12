const technologies = [
  "React",
  "TypeScript",
  "Vite",
  "Tailwind CSS",
  "React Router",
  "TanStack Query",
  "Zustand",
];

export function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <a href="/" className="text-lg font-bold">
            For Her Fashion
          </a>

          <nav aria-label="Điều hướng chính" className="flex gap-6 text-sm font-medium">
            <a href="/" className="text-blue-600">
              Trang chủ
            </a>
            <a href="#about" className="hover:text-blue-600">
              Giới thiệu
            </a>
          </nav>
        </div>
      </header>

      <main className="flex flex-1 items-center px-5 py-16">
        <section className="mx-auto w-full max-w-3xl text-center" aria-labelledby="page-title">
          <span className="inline-flex rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-700">
            Frontend đã sẵn sàng
          </span>

          <h1 id="page-title" className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl">
            For Her Fashion
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
            Đây là trang Home demo cơ bản dùng để kiểm tra cấu hình frontend và Docker.
          </p>

          <a
            href="#about"
            className="mt-8 inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Xem cấu hình
          </a>

          <div id="about" className="mt-12 rounded-xl border border-slate-200 bg-white p-6 text-left shadow-sm sm:p-8">
            <h2 className="text-xl font-semibold">Công nghệ đã cài đặt</h2>
            <div className="mt-5 flex flex-wrap gap-2">
              {technologies.map((technology) => (
                <span key={technology} className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">
                  {technology}
                </span>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-5 py-5 text-center text-sm text-slate-500">
        © 2026 For Her Fashion
      </footer>
    </div>
  );
}
