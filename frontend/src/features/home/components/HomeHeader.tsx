import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Breadcrumb } from "./Breadcrumb";
import { ProductSearch } from "./ProductSearch";
import { getCategories } from "../api/home.api";
import { useCartCount } from "@/features/shopping/cart/hooks/useCart";
import {
  BagIcon,
  CloseIcon,
  MenuIcon,
  SearchIcon,
  UserIcon,
} from "./home.icons";

const navigation = [
  { label: "Bộ sưu tập", href: "/products" },
  { label: "Đặt may", href: "/tailoring" },
  { label: "Về chúng tôi", href: "/about" },
];

const aboutLinks = [
  { label: "Về For Her", href: "/about" },
  { label: "Tuyển Dụng", href: "/careers" },
];

export function HomeHeader({ breadcrumb, cartCountOverride }: Readonly<{ breadcrumb?: string; cartCountOverride?: number }>) {
  return <>
    <SiteHeader key={useLocation().key} cartCountOverride={cartCountOverride} />
    {breadcrumb && <Breadcrumb title={breadcrumb} />}
  </>;
}

function SiteHeader({ cartCountOverride }: { cartCountOverride?: number }) {
  const { pathname, hash } = useLocation();
  const section = "/" + pathname.split("/")[1];
  const activeHref = section === "/careers" || hash === "#about" ? "/about"
    : hash === "#collections" ? "/products" : section;
  const categoriesQuery = useQuery({
    queryKey: ["categories", "public"],
    queryFn: getCategories,
  });
  const collectionCategories = (categoriesQuery.data ?? []).map(category => ({
    label: category.name,
    href: "/products?category=" + encodeURIComponent(category.slug),
  }));
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const currentCount = useCartCount();
  const cartCount = cartCountOverride ?? currentCount;

  return (
    <header className="sticky top-0 z-50 bg-white">
      <div className="site-shell site-gutter flex h-16 items-center gap-1 sm:h-20 sm:gap-4">
        <button
          type="button"
          className="icon-control lg:hidden"
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={menuOpen}
          onClick={() => { setSearchOpen(false); setMenuOpen(open => !open); }}
        >
          {menuOpen ? <CloseIcon className="size-6" /> : <MenuIcon className="size-6" />}
        </button>

        <a href="/" className="brand-logo-link" aria-label="For Her - Trang chủ">
          <img
            src="/assets/brand/logo-for-her.png"
            alt="For Her"
            className="brand-logo-image"
          />
        </a>

        <nav className="ml-3 hidden items-center gap-5 lg:flex xl:ml-5 xl:gap-8" aria-label="Điều hướng chính">
          {navigation.map((item, index) => {
            const dropdownItems = index === 0 ? collectionCategories : index === 2 ? aboutLinks : null;

            return dropdownItems ? (
              <div key={item.label} className="collection-nav">
                <button type="button" className="nav-link" aria-haspopup="true"
                  aria-current={activeHref === item.href ? "page" : undefined}>
                  {item.label}
                </button>
                <ul className={`collection-dropdown ${index === 2 ? "about-dropdown" : ""}`} aria-label={`Danh mục ${item.label}`}>
                  {dropdownItems.map((dropdownItem) => (
                    <li key={dropdownItem.label}>
                      <a href={dropdownItem.href} className="collection-dropdown-link">{dropdownItem.label}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <a key={item.label} href={item.href} className="nav-link"
                aria-current={activeHref === item.href ? "page" : undefined}>
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-0.5">
          <ProductSearch />
          <button type="button" className="icon-control xl:hidden" aria-label="Tìm kiếm" aria-expanded={searchOpen}
            onClick={() => { setMenuOpen(false); setSearchOpen(open => !open); }}>
            <SearchIcon className="size-5" />
          </button>
          <Link to="/account" className="icon-control" aria-label="Tài khoản">
            <UserIcon className="size-5" />
          </Link>
          <Link to="/cart" data-cart-target className="icon-control relative" aria-label={`Giỏ hàng${cartCount ? `, ${cartCount} sản phẩm` : ""}`}>
            <BagIcon className="size-5" />
            {cartCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex min-w-4 items-center justify-center rounded-full bg-[#b31f29] px-1 text-[0.6rem] font-bold leading-4 text-white" aria-hidden="true">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      <div className="site-shell site-gutter" aria-hidden="true">
        <div className="content-logo-axis border-b border-neutral-200" />
      </div>

      {searchOpen && <ProductSearch mobile onClose={() => setSearchOpen(false)} />}
      {menuOpen && (
        <nav className="border-t border-neutral-200 bg-white px-5 py-3 lg:hidden" aria-label="Điều hướng di động">
          {navigation.map((item) => (
            <a
              key={item.label}
              href={item.href}
              aria-current={activeHref === item.href ? "page" : undefined}
              className="block border-b border-neutral-100 py-4 text-sm font-semibold uppercase tracking-wide last:border-0"
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
