import { Link } from "react-router-dom";

export function Breadcrumb({ title }: Readonly<{ title: string }>) {
  return (
    <nav aria-label="Đường dẫn trang" className="site-shell site-gutter content-logo-axis bg-white">
      <ol className="flex items-baseline gap-3 py-4 text-[11.5px] font-normal leading-5 sm:text-[12.5px]">
        <li className="shrink-0">
          <Link to="/" className="text-neutral-500 uppercase transition-colors hover:text-[#b31f29]">Trang chủ</Link>
        </li>
        <li aria-hidden="true" className="text-neutral-400">–</li>
        <li aria-current="page" className="min-w-0 wrap-anywhere text-neutral-900 uppercase">{title}</li>
      </ol>
    </nav>
  );
}
