import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getCategories } from "../api/home.api";
import { useCartStore } from "@/features/cart/model/cart.store";
import {
  BagIcon,
  CloseIcon,
  HeadphonesIcon,
  MailIcon,
  MenuIcon,
  PhoneIcon,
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

function SupportMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  function openMenu() {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
    setOpen(true);
  }

  function scheduleClose() {
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      closeTimerRef.current = null;
    }, 120);
  }

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative hidden sm:block"
      onPointerEnter={(event) => event.pointerType === "mouse" && openMenu()}
      onPointerLeave={(event) => event.pointerType === "mouse" && scheduleClose()}
    >
      <button
        type="button"
        className="icon-control"
        aria-label="Thông tin hỗ trợ"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <HeadphonesIcon className="size-5" />
      </button>

      <div
        role="menu"
        className={`absolute right-0 top-full z-[70] mt-2 w-[170px] overflow-hidden bg-white py-3 shadow-[0_12px_32px_rgba(0,0,0,0.1)] transition-[opacity,transform,visibility] duration-[180ms] ease-out ${open ? "visible translate-y-0 opacity-100" : "invisible translate-y-2 opacity-0"}`}
      >
        <a
          href="tel:02866561826"
          role="menuitem"
          className="flex min-h-11 items-center gap-3 py-[0.65rem] pl-4 pr-[45px] text-sm leading-[1.35] text-neutral-500 transition-[background-color,color,padding-left] duration-150 hover:bg-[#fafafa] hover:pl-5 hover:text-neutral-900 focus-visible:bg-[#fafafa] focus-visible:pl-5 focus-visible:text-neutral-900"
          onClick={() => setOpen(false)}
        >
          <PhoneIcon className="size-5 shrink-0" aria-hidden="true" />
          <span className="font-semibold">Hotline</span>
        </a>
        <a
          href="mailto:admin@forherstore.vn"
          role="menuitem"
          className="flex min-h-11 items-center gap-3 py-[0.65rem] pl-4 pr-[45px] text-sm leading-[1.35] text-neutral-500 transition-[background-color,color,padding-left] duration-150 hover:bg-[#fafafa] hover:pl-5 hover:text-neutral-900 focus-visible:bg-[#fafafa] focus-visible:pl-5 focus-visible:text-neutral-900"
          onClick={() => setOpen(false)}
        >
          <MailIcon className="size-5 shrink-0" aria-hidden="true" />
          <span className="font-semibold">Email</span>
        </a>
      </div>
    </div>
  );
}

export function HomeHeader() {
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
  const cartCount = useCartStore((state) => state.items.reduce((total, item) => total + item.quantity, 0));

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
              type="search"
              placeholder="Tìm kiếm sản phẩm..."
              className="h-9 w-56 rounded-full border border-neutral-300 bg-white pl-10 pr-4 text-[0.7rem] uppercase outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 lg:w-64"
            />
          </form>

          <button type="button" className="icon-control xl:hidden" aria-label="Tìm kiếm">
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
          <SupportMenu />
        </div>
      </div>

      <div className="site-shell site-gutter" aria-hidden="true">
        <div className="content-logo-axis border-b border-neutral-200" />
      </div>

      {menuOpen && (
        <nav className="border-t border-neutral-200 bg-white px-5 py-3 lg:hidden" aria-label="Điều hướng di động">
          {navigation.map((item) => (
            <a
              key={item.label}
              href={item.href}
              aria-current={activeHref === item.href ? "page" : undefined}
              className="block border-b border-neutral-100 py-4 text-sm font-semibold uppercase tracking-wide last:border-0 aria-[current=page]:underline decoration-[#b31f29] decoration-[1.8px] underline-offset-8"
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
