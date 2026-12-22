import { useState } from "react";
import { Link } from "react-router-dom";

const policyLinks = [
  { label: "Chính sách bảo mật thông tin", href: "/policies/privacy" },
  { label: "Chính sách bảo hành sản phẩm", href: "/policies/warranty" },
  { label: "Chính sách kiểm hàng", href: "/policies/inspection" },
  { label: "Chính sách đổi trả hàng", href: "/policies/exchange" },
  { label: "Chính sách thanh toán", href: "#" },
  { label: "Chính sách giao nhận, vận chuyển", href: "/policies/shipping" },
  { label: "Chính sách ưu đãi", href: "/policies/benefits" },
  { label: "Thông tin điều khoản giao dịch chung", href: "/policies/terms" },
  { label: "Chính sách giá", href: "/policies/pricing" },
  { label: "Điều khoản sử dụng", href: "/policies/usage-terms" },
];

export function PolicySidebar({ currentPath }: { currentPath: string }) {
  const [open, setOpen] = useState(false);

  return (
    <aside className="lg:sticky lg:top-28" aria-label="Danh mục chính sách">
      <nav className="overflow-hidden rounded-bl-[18px] rounded-tr-[18px] border border-neutral-200 bg-neutral-50 px-3 lg:rounded-bl-[28px] lg:rounded-tr-[28px] lg:py-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="policy-links"
          onClick={() => setOpen(!open)}
          className="flex min-h-13 w-full items-center justify-between gap-2 px-1 py-3 text-left text-[13px] font-bold uppercase tracking-[0.04em] text-neutral-950 lg:hidden"
        >
          Chính sách khách hàng
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
            className={`size-5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}>
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h2 className="hidden whitespace-nowrap px-4 pb-3 pt-2 text-center text-sm font-bold uppercase tracking-[0.06em] text-neutral-950 lg:block">
          Chính sách khách hàng
        </h2>
        <ul id="policy-links" className={`border-t border-neutral-200 py-2 lg:block lg:pb-0 ${open ? "" : "hidden"}`}>
          {policyLinks.map((link) => {
            const current = link.href === currentPath;

            return (
              <li key={link.label}>
                <Link
                  to={link.href}
                  onClick={() => setOpen(false)}
                  aria-current={current ? "page" : undefined}
                  className={`flex min-h-11 items-center border-l-2 px-4 py-2.5 text-[13px] leading-5 transition-colors duration-300 ease-out ${
                    current
                      ? "border-[#b31f29] bg-white font-bold text-[#b31f29]"
                      : "border-transparent text-neutral-600 hover:bg-white hover:text-neutral-950"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
