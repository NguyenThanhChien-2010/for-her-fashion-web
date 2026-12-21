import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Breadcrumb } from "./Breadcrumb";
import { getCategories } from "../api/home.api";
import { useCart } from "@/features/cart/model/cart.store";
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

export function HomeHeader({ breadcrumb }: Readonly<{ breadcrumb?: string }>) {
  return <>
    <SiteHeader />
    {breadcrumb && <Breadcrumb title={breadcrumb} />}
  </>;
}

function SiteHeader() {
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
  const cartCount = useCart().data?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;

  return (
    <header className="sticky top-0 z-50 bg-white">
      <div className="site-shell site-gutter flex h-16 items-center gap-1 sm:h-20 sm:gap-4">
        <button
          type="button"
          className="icon-control lg:hidden"
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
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
          <form action="/products" method="get" role="search" className="relative hidden xl:block">
            <label htmlFor="site-search" className="sr-only">Tìm kiếm sản phẩm</label>
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500" aria-hidden="true" />
            <input
              id="site-search"
              name="q"
              type="search" maxLength={100}
              placeholder="Tìm kiếm sản phẩm..."
              className="h-9 w-[311px] rounded-full border border-neutral-300 bg-white pl-10 pr-4 text-[0.7rem] uppercase outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
            />
          </form>

          <button type="button" className="icon-control xl:hidden" aria-label="Tìm kiếm" aria-expanded={searchOpen} onClick={() => setSearchOpen(!searchOpen)}>
            <SearchIcon className="size-5" />
          </button>
          <Link to="/account" className="icon-control" aria-label="Tài khoản">
            <UserIcon className="size-5" />
          </Link>
          <Link to="/cart" className="icon-control relative" aria-label={`Giỏ hàng${cartCount ? `, ${cartCount} sản phẩm` : ""}`}>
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

      {searchOpen && <form action="/products" role="search" className="flex gap-3 border-b border-neutral-200 p-3 xl:hidden">
        <input type="search" maxLength={100} name="q" aria-label="Tìm kiếm sản phẩm" placeholder="Tìm kiếm sản phẩm..." className="min-w-0 flex-1 rounded-md border border-neutral-300 px-3 text-sm" />
        <button type="submit" className="rounded-md bg-neutral-900 px-4 py-3 text-sm text-white">Tìm</button>
      </form>}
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
