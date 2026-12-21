import { Link, useSearchParams } from "react-router-dom";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { PriceBook } from "../components/PriceBook";
import { DressPreview } from "../components/DressPreview";
import { TailoringForm } from "../components/TailoringForm";
import { TailoringHistory } from "../components/TailoringHistory";
import { TailoringPolicy } from "../components/TailoringPolicy";
import "../styles/tailoring.css";

export function TailoringPage() {
  const user = getAuthAccount();
  const [params] = useSearchParams();
  const history = user?.role === "CUSTOMER" && params.get("view") === "history";
  const prices = params.get("view") === "prices";
  const policy = params.get("view") === "policy";
  const tabs = (
    <nav aria-label="Đặt may">
      <Link aria-current={!history && !prices && !policy ? "page" : undefined} to="/tailoring">Đặt may</Link>
      <Link aria-current={prices ? "page" : undefined} to="?view=prices">Bảng giá đặt may</Link>
      <Link aria-current={policy ? "page" : undefined} to="?view=policy">Quy định và chính sách đặt may</Link>
      {(!user || user.role === "CUSTOMER") && (
        <Link aria-current={history ? "page" : undefined}
          to={user ? "?view=history" : "/account"}
          state={user ? undefined : { from: "/tailoring", view: "history" }}>
          Yêu cầu đã gửi
        </Link>
      )}
    </nav>
  );
  return <>
    <HomeHeader breadcrumb={prices ? "Bảng giá đặt may" : policy ? "Quy định và chính sách đặt may" : history ? "Yêu cầu đã gửi" : "Đặt may"} />
    <main className="atelier site-shell site-gutter">
      <header>
        <h1>Đặt may theo yêu cầu</h1>
        <p>Chọn From dáng và chia sẻ số đo để For Her tư vấn, báo giá cho bạn.</p>
      </header>
      <div className="atelier-layout content-logo-axis">
        {tabs}
        <DressPreview />
        <div className="atelier-panel">
          {prices && <PriceBook />}
          {policy && <TailoringPolicy />}
          {history ? <TailoringHistory userId={user.id} /> : (
            <div hidden={prices || policy}><TailoringForm user={user} /></div>
          )}
        </div>
      </div>
    </main>
    <SiteFooter />
  </>;
}
