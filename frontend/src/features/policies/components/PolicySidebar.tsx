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
  return (
    <aside className="lg:sticky lg:top-28" aria-label="Danh mục chính sách">
      <nav className="overflow-hidden rounded-bl-[28px] rounded-tr-[28px] border border-neutral-200 bg-neutral-50 p-3">
        <h2 className="whitespace-nowrap px-4 pb-3 pt-2 text-center text-sm font-bold uppercase tracking-[0.06em] text-neutral-950">
          Chính sách khách hàng
        </h2>
        <ul className="border-t border-neutral-200 pt-2">
          {policyLinks.map((link) => {
            const current = link.href === currentPath;

            return (
              <li key={link.label}>
                <Link
                  to={link.href}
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
