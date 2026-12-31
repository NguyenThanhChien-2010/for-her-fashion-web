import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { clearAuthSession } from "@/features/auth/model/auth.session";
import { BagIcon, CrownIcon, HangerIcon, HeartIcon, MapPinIcon, UserIcon } from "@/features/home/components/home.icons";

import { sectionLabels } from "../config/sectionLabels";

type AccountSection = keyof typeof sectionLabels;

function TicketIcon({ className }: { className: string }) {
  return <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM9 15l6-6M9 9h.1M15 15h.1" />
  </svg>;
}

const links = [
  { key: "profile", to: "/account", icon: UserIcon },
  { key: "addresses", to: "/account?section=addresses", icon: MapPinIcon },
  { key: "orders", to: "/account?section=orders", icon: BagIcon },
  { key: "membership", to: "/account?section=membership", icon: CrownIcon },
  { key: "vouchers", to: "/account?section=vouchers", icon: TicketIcon },
  { key: "wishlist", to: "/wishlist", icon: HeartIcon },
  { key: "tailoring", to: "/account?section=tailoring", icon: HangerIcon },
] as const;

export function AccountMenu({ active }: Readonly<{ active: AccountSection }>) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const ActiveIcon = links.find(link => link.key === active)?.icon ?? UserIcon;
  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent | FocusEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <nav ref={menu} aria-labelledby="account-menu-title"
      className="relative min-w-0 rounded-bl-[20px] rounded-tr-[20px] border border-neutral-200 bg-white p-2 lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto lg:p-3">
      <h2 id="account-menu-title" className="max-lg:sr-only mb-3 border-b border-neutral-200 pt-2 pb-3 text-center text-base font-bold">
        Quản Lý Tài Khoản
      </h2>
      <button type="button" ref={trigger} aria-expanded={open} aria-controls="account-menu-links"
        onClick={() => setOpen(value => !value)}
        className="flex min-h-11 w-full items-center gap-2.5 px-3 text-sm font-semibold lg:hidden">
        <ActiveIcon className="size-[18px]" aria-hidden="true" />
        {sectionLabels[active]}
        <svg className={`ml-auto size-4 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id="account-menu-links" className={`space-y-1 max-lg:absolute max-lg:inset-x-0 max-lg:top-full max-lg:z-30 max-lg:mt-1 max-lg:max-h-[60dvh] max-lg:overflow-y-auto max-lg:rounded-xl max-lg:border max-lg:border-neutral-200 max-lg:bg-white max-lg:p-2 max-lg:shadow-lg ${open ? "" : "max-lg:hidden"}`}>
        {links.map(({ key, to, icon: Icon }) => (
          <Link
            key={key}
            onClick={() => setOpen(false)}
            to={to}
            aria-current={active === key ? "page" : undefined}
            className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-bl-[16px] rounded-tr-[16px] px-3 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 aria-[current=page]:bg-neutral-900 aria-[current=page]:text-white lg:w-full"
          >
            <Icon className="size-[18px] shrink-0" aria-hidden="true" />
            {sectionLabels[key]}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => { clearAuthSession(); window.location.reload(); }}
          className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-bl-[16px] rounded-tr-[16px] px-3 text-sm font-semibold text-[#b31f29] transition hover:bg-red-50 lg:w-full"
        >
          <svg aria-hidden="true" className="size-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M9 12h12m-5-5 5 5-5 5" />
          </svg>
          Đăng xuất
        </button>
      </div>
    </nav>
  );
}
