import { useCallback, useEffect, useRef, useState } from "react";
import { AdminBrand, AdminLoginIntro } from "./AdminLoginIntro";
import { AdminNotificationBell } from "./AdminNotificationBell";
import {
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  clearAuthSession,
  getAuthAccount,
} from "@/features/auth/model/auth.session";

import { paymentMenuItems } from "../../config/paymentMenu";

interface AdminMenuItem {
  number: string;
  label: string;
  to: string;
  end?: boolean;
}

const menuItems: AdminMenuItem[] = [
  { number: "1", label: "Tổng quan", to: "/admin", end: true },
  { number: "2", label: "Bán hàng", to: "/admin/sales" },
  { number: "3", label: "Sản phẩm & kho", to: "/admin/products" },
  { number: "4", label: "Khách hàng", to: "/admin/customers" },
  { number: "5", label: "Thanh toán & ưu đãi", to: "/admin/payments" },
  { number: "6", label: "Báo cáo kinh doanh", to: "/admin/reports" },
  { number: "7", label: "Quản lý banner", to: "/admin/banners" },
  { number: "8", label: "Quản lý tuyển dụng", to: "/admin/careers" },
];

const productMenuItems = [
  { label: "Sản phẩm", to: "/admin/products", icon: "product" },
  { label: "Danh mục", to: "/admin/categories", icon: "category" },
  { label: "Tồn kho", to: "/admin/inventory", icon: "inventory" },
  { label: "Bảng size", to: "/admin/sizes", icon: "size" },
  { label: "Bảng màu", to: "/admin/colors", icon: "color" },
] as const;

const customerMenuItems = [
  { label: "Tài khoản", to: "/admin/accounts", icon: "account" },
  { label: "Thành viên", to: "/admin/members", icon: "member" },
  { label: "Đánh giá", to: "/admin/reviews", icon: "review" },
] as const;

const salesMenuItems = [
  { label: "Đơn hàng", to: "/admin/orders", icon: "order" },
  { label: "Đặt may", to: "/admin/tailoring-requests", icon: "tailoring" },
  { label: "Đổi trả", to: "/admin/returns", icon: "return" },
] as const;

const groups = [
  { number: "2", items: salesMenuItems },
  { number: "3", items: productMenuItems },
  { number: "4", items: customerMenuItems },
  { number: "5", items: paymentMenuItems },
] as const;

function SubmenuIcon({ type }: { type: (typeof groups)[number]["items"][number]["icon"] }) {
  if (type === "transaction" || type === "refund" || type === "voucher") {
    const paths = {
      transaction: "M3 5h18v14H3z M3 10h18 M7 15h4",
      refund: "M8 4 3 9l5 5 M3 9h12a5 5 0 0 1 0 10H9",
      voucher: "M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4z M9 15l6-6 M9 9h.1 M15 15h.1",
    };
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[type]} /></svg>;
  }
  if (type === "order" || type === "tailoring" || type === "return") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {type === "order" ? <path d="M5 4h14v17l-3-2-4 2-4-2-3 2V4Zm4 5h6m-6 5h6" />
          : type === "tailoring" ? <path d="M9 3a3 3 0 0 0 6 0l7 4-3 5-2-1v10H7V11l-2 1-3-5 7-4Z" />
          : <path d="M9 4 3 10l6 6M3 10h12a6 6 0 0 1 0 12h-4" />}
      </svg>
    );
  }
  if (type !== "account" && type !== "member" && type !== "review") {
    return <ProductSubmenuIcon type={type} />;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true">
    {type === "account" ? <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>
      : type === "member" ? <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8" cy="10" r="2" /><path d="M5 16a3 3 0 0 1 6 0M14 10h4M14 14h4" /></>
        : <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />}
  </svg>;
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H10M14 8l4 4-4 4M9 12h9" />
    </svg>
  );
}

function ProductSubmenuIcon({
  type,
}: {
  type: (typeof productMenuItems)[number]["icon"];
}) {
  if (type === "product") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 13 13 20 4 11V4h7l9 9Z" />
        <circle cx="8.5" cy="8.5" r="1" />
      </svg>
    );
  }
  if (type === "category") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 7h7l2 2h9l-2 10H4L3 7Z" />
        <path d="M5 7V5h5l2 2" />
      </svg>
    );
  }
  if (type === "inventory") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m3 9 9-5 9 5v11H3V9Z" />
        <path d="M8 20v-6h8v6M8 10h2M14 10h2" />
      </svg>
    );
  }
  if (type === "size") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m5 15 10-10 4 4-10 10-4-4Z" />
        <path d="m12 8 2 2m-5 1 2 2m-5 1 2 2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 0-4H12a1.5 1.5 0 0 1 0-3h3a6 6 0 0 0 0-12h-3Z" />
      <circle cx="7.5" cy="10" r="1" />
      <circle cx="10" cy="6.5" r="1" />
      <circle cx="15" cy="7" r="1" />
    </svg>
  );
}

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarHidden, setSidebarHidden] = useState(() => window.matchMedia("(max-width: 900px)").matches);
  function closeMobileMenu() {
    if (window.matchMedia("(max-width: 900px)").matches) setSidebarHidden(true);
  }
  const sidebarToggle = useRef<HTMLButtonElement>(null);
  const brand = useRef<HTMLDivElement>(null);
  const [showIntro, setShowIntro] = useState(() =>
    location.state?.showAdminIntro === true &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const finishIntro = useCallback(() => setShowIntro(false), []);
  useEffect(() => {
    if (location.state?.showAdminIntro) {
      void navigate(".", { replace: true, state: null, preventScrollReset: true });
    }
  }, [location.state, navigate]);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 900px)");
    const changed = () => setSidebarHidden(media.matches);
    media.addEventListener("change", changed);
    return () => media.removeEventListener("change", changed);
  }, []);
  useEffect(() => {
    if (sidebarHidden) return;
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") { setSidebarHidden(true); sidebarToggle.current?.focus(); }
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [sidebarHidden]);
  const account = getAuthAccount();
  const isAdmin = account?.role === "ADMIN" || account?.role === "STAFF";
  const currentGroup = groups.find(({ items }) =>
    items.some(({ to }) => location.pathname === to || location.pathname.startsWith(`${to}/`)),
  )?.number;
  const [menuState, setMenuState] = useState<{
    pathname: string;
    group: (typeof groups)[number]["number"] | null;
  } | null>(null);
  const openGroup = menuState?.pathname === location.pathname ? menuState.group : currentGroup;

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);

  if (!isAdmin) return <Navigate to="/account" replace />;

  const initials = account.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0])
    .join("")
    .toLocaleUpperCase("vi");

  function handleLogout() {
    clearAuthSession();
    navigate("/account", { replace: true });
  }

  return (
    <div className={`admin-shell${sidebarHidden ? " admin-shell--sidebar-hidden" : ""}`}>
      {!sidebarHidden && <button type="button" className="admin-sidebar-backdrop" aria-label="Đóng menu" onClick={() => { setSidebarHidden(true); sidebarToggle.current?.focus(); }} />}
          <button ref={sidebarToggle} type="button" className="admin-sidebar-toggle" aria-label={sidebarHidden ? "Hiện thanh điều hướng" : "Ẩn thanh điều hướng"}
            title={sidebarHidden ? "Hiện menu" : "Ẩn menu"} aria-controls="admin-sidebar" aria-expanded={!sidebarHidden}
            onClick={() => setSidebarHidden((hidden) => !hidden)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
      <aside id="admin-sidebar" className="admin-sidebar" inert={sidebarHidden}>
        <button type="button" className="admin-sidebar-mobile-close" aria-label="Đóng menu" onClick={() => { setSidebarHidden(true); sidebarToggle.current?.focus(); }}>×</button>
        <div className="admin-brand">
          <AdminBrand ref={brand} />
        </div>

        <nav className="admin-nav" aria-label="Điều hướng quản trị">
          {menuItems.filter(item => item.to !== "/admin/reports" || account.role === "ADMIN").map((item, index) => {
            const group = groups.find(({ number }) => number === item.number);
            if (group) {
              const expanded = openGroup === group.number;
              const active = (openGroup ?? currentGroup) === group.number;
              const submenuId = `admin-submenu-${group.number}`;
              return (
                <div className="admin-nav-group" key={item.number}>
                  <button
                    type="button"
                    className={`admin-nav-item admin-nav-group-trigger${expanded ? " admin-nav-group-trigger--open" : ""}${active ? " admin-nav-item--active" : ""}`}
                    aria-expanded={expanded}
                    aria-controls={submenuId}
                    onClick={() => setMenuState({ pathname: location.pathname, group: expanded ? null : group.number })}
                  >
                    <span className="admin-nav-number">{item.number}</span>
                    <span className="admin-nav-label">{item.label}</span>
                    <ChevronIcon />
                  </button>
                  {expanded && (
                    <div id={submenuId} className="admin-nav-submenu">
                      {group.items.map((subItem) => (
                        <NavLink
                          key={subItem.to}
                          to={subItem.to}
                          onClick={closeMobileMenu}
                          className={({ isActive }) =>
                            `admin-nav-subitem${isActive ? " admin-nav-subitem--active" : ""}`
                          }
                        >
                          <SubmenuIcon type={subItem.icon} />
                          <span>{subItem.label}</span>
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={item.number}
                to={item.to}
                onClick={closeMobileMenu}
                end={item.end}
                className={({ isActive }) =>
                  `admin-nav-item admin-nav-item--without-chevron${isActive ? " admin-nav-item--active" : ""}`
                }
              >
                <span className="admin-nav-number">{index + 1}</span>
                <span className="admin-nav-label">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="admin-sidebar-logout">
          <button type="button" onClick={handleLogout}>
            <LogoutIcon />
            Đăng xuất
          </button>
        </div>
      </aside>
      {showIntro && (
        <AdminLoginIntro brand={brand} toggle={sidebarToggle} onFinish={finishIntro} />
      )}

      <div className="admin-workspace">
        <header className="admin-topbar">
          <AdminNotificationBell key={account.id} userId={account.id} />
          <div className="admin-topbar-account">
            <div className="admin-topbar-trigger">
              <span>
                {account.role === "ADMIN" ? "Quản trị viên" : "Nhân viên"}
              </span>
              <span className="admin-topbar-avatar">{initials}</span>
            </div>
          </div>
        </header>
        <main className="admin-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
