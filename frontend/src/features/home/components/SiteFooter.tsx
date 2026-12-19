import { useEffect, useRef, useState } from "react";
import {
  FacebookIcon,
  InstagramIcon,
  MailIcon,
  PhoneIcon,
  ShopeeIcon,
  TikTokIcon,
  YoutubeIcon,
} from "./home.icons";

const customerLinks = [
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

const stores = [
  {
    name: "Áo dài For Her",
    address: "1C Lý Chính Thắng, Q.3",
    embedUrl: "https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d59768.76327299417!2d106.687488!3d10.791145!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31752965b99edc09%3A0x61b7b8129a1da0ad!2zw4FvIETDoGkgRm9yIEhlcg!5e1!3m2!1svi!2sus!4v1797527712901!5m2!1svi!2sus",
  },
  {
    name: "For Her Q6",
    address: "152 Hậu Giang, Q.6",
    embedUrl: "https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d1868.0295877211156!2d106.644397!3d10.749908!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31752f78e2a380e5%3A0xe94b40de54b22894!2sFor%20Her%20Shop!5e1!3m2!1sen!2sus!4v1797527746138!5m2!1sen!2sus",
  },
];

const socialLinks = [
  { name: "Instagram", href: "https://www.instagram.com/shop.for.her.hcm/", Icon: InstagramIcon, className: "bg-gradient-to-br from-[#7c3aed] via-[#ef4444] to-[#f59e0b]" },
  { name: "TikTok", href: "https://www.tiktok.com/@forher_since2015", Icon: TikTokIcon, className: "bg-black" },
  { name: "Shopee", href: "https://shopee.vn/forhershop", Icon: ShopeeIcon, className: "bg-[#ee4d2d]" },
  { name: "YouTube", href: "https://www.youtube.com/@ForHerShop", Icon: YoutubeIcon, className: "bg-[#ff0000]" },
];

const facebookPages = [
  { name: "For Her Store", href: "https://www.facebook.com/forherclothingstore" },
  { name: "For Her", href: "https://www.facebook.com/forher2015" },
  { name: "Áo dài For Her", href: "https://www.facebook.com/aodaiforher" },
  { name: "Tiệm Vải Minh Minh", href: "https://www.facebook.com/Vaidepminhminh" },
];

function FacebookMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  function openMenu() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpen(true);
  }

  function scheduleClose() {
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      closeTimerRef.current = null;
    }, 100);
  }

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative"
      onPointerEnter={(event) => event.pointerType === "mouse" && openMenu()}
      onPointerLeave={(event) => event.pointerType === "mouse" && scheduleClose()}
    >
      <button
        type="button"
        className="flex size-7 cursor-pointer items-center justify-center rounded-md bg-[#1877f2] text-white transition hover:-translate-y-0.5"
        aria-label="Danh sách Facebook"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <FacebookIcon className="size-[1.15rem]" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-50 mt-3 w-56 overflow-hidden rounded-lg border border-neutral-200 bg-white py-2 shadow-xl"
        >
          <p className="border-b border-neutral-100 px-4 pb-2 text-xs font-bold uppercase tracking-wide text-neutral-500">
            Facebook For Her
          </p>
          {facebookPages.map((page) => (
            <a
              key={page.href}
              href={page.href}
              target="_blank"
              rel="noreferrer"
              role="menuitem"
              className="flex min-h-10 items-center gap-3 py-2 pl-4 pr-4 text-sm text-neutral-500 transition-[background-color,color,padding-left] duration-150 hover:bg-[#fafafa] hover:pl-5 hover:text-neutral-900 focus:bg-[#fafafa] focus:pl-5 focus:text-neutral-900"
              onClick={() => setOpen(false)}
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#1877f2] text-white">
                <FacebookIcon className="size-3" aria-hidden="true" />
              </span>
              {page.name}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer id="about" className="site-gutter bg-white">
      <div className="content-logo-axis site-shell border-t border-neutral-200 pt-10">
        <div className="grid gap-10 pb-14 md:grid-cols-2 xl:grid-cols-[1.05fr_1.35fr_1fr_1.8fr] xl:gap-0">
          <section className="xl:pr-8" aria-label="Thông tin For Her">
            <a href="/" className="footer-logo-link" aria-label="For Her - Trang chủ">
              <img src="/assets/brand/logo-for-her.png" alt="For Her" className="footer-logo-image" />
            </a>
            <p className="mt-3 max-w-52 text-sm leading-5 text-neutral-700">Thời trang nữ hiện đại, tôn vinh vẻ đẹp của bạn.</p>
            <p className="mt-2 text-sm leading-5 text-neutral-700">Thời gian làm việc: 8h30 – 22h00</p>

            <div className="mt-5 flex items-center gap-3">
              <FacebookMenu />
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={social.name}
                  className={`flex size-7 items-center justify-center rounded-md text-white transition hover:-translate-y-0.5 ${social.className}`}
                >
                  <social.Icon className="size-[1.15rem]" aria-hidden="true" />
                </a>
              ))}
            </div>

            <a href="tel:02866561826" className="mt-7 inline-flex min-h-10 w-52 items-center justify-center bg-neutral-900 text-xs font-bold tracking-wide text-white">
              HOTLINE: 028 6656 1826
            </a>
            <div className="mt-3 h-16 w-52 overflow-hidden">
              <img
                src="/assets/brand/logo-congthuong.png"
                alt="Đã thông báo Bộ Công Thương"
                className="h-auto w-[227px] max-w-none -translate-x-4 -translate-y-5"
                loading="lazy"
              />
            </div>
          </section>

          <section className="border-neutral-200 xl:border-l xl:px-8">
            <h2 className="footer-title">Dịch vụ khách hàng</h2>
            <ul className="footer-content-text mt-4 space-y-1.5 text-neutral-700">
              {customerLinks.map((link) => (
                <li key={link.label}><a href={link.href} className="transition hover:text-[#b31f29]">{link.label}</a></li>
              ))}
            </ul>
          </section>

          <section className="border-neutral-200 xl:border-l xl:px-8">
            <h2 className="footer-title">Liên hệ</h2>
            <div className="footer-content-text mt-4 space-y-5 text-neutral-700">
              <div>
                <p>Hotline</p>
                <a href="tel:02866561826" className="mt-2 flex items-center gap-2 text-[14px] font-bold text-neutral-900">
                  <PhoneIcon className="size-4" /> 028 6656 1826
                </a>
              </div>
              <div>
                <p>Email</p>
                <a href="mailto:admin@forherstore.vn" className="mt-2 flex items-center gap-2 text-[14px] font-bold text-neutral-900">
                  <MailIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span>admin@forherstore.vn</span>
                </a>
              </div>
            </div>
          </section>

          <section className="border-neutral-200 xl:border-l xl:pl-8">
            <h2 className="footer-title">Hệ thống cửa hàng</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {stores.map((store) => (
                <article key={store.name} className="min-w-0">
                  <iframe
                    className="store-map-preview"
                    title={`Bản đồ ${store.name} – ${store.address}`}
                    src={store.embedUrl}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                  <h3 className="footer-store-name mt-3">{store.name}</h3>
                  <address className="mt-2 text-xs not-italic text-neutral-700">{store.address}</address>
                </article>
              ))}
            </div>
          </section>
        </div>

        <div className="border-t border-neutral-200 py-5 text-center text-xs text-neutral-600">
          © 2026 For Her Fashion. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
