import { useRef, useState, useSyncExternalStore } from "react";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { LoginForm } from "../components/LoginForm";
import { RegisterForm } from "../components/RegisterForm";
import { getAccessToken, subscribeAuthSession } from "../model/auth.session";
import { CustomerAccountPage } from "@/features/customer-account/pages/CustomerAccountPage";

type AccountTab = "login" | "register";

export function AccountPage() {
  const token = useSyncExternalStore(subscribeAuthSession, getAccessToken);
  return token ? <CustomerAccountPage /> : <GuestAccountPage />;
}

function GuestAccountPage() {
  const [activeTab, setActiveTab] = useState<AccountTab>("login");
  const accountPanelRef = useRef<HTMLElement>(null);

  function switchTabAndScroll(tab: AccountTab) {
    setActiveTab(tab);
    window.requestAnimationFrame(() => {
      accountPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#account-content" className="skip-link">Đi đến nội dung chính</a>
      <div className="min-h-screen bg-white">
        <HomeHeader />
        <main id="account-content" className="site-shell site-gutter flex justify-center bg-neutral-50 py-7 sm:py-10">
          <section
            ref={accountPanelRef}
            className="w-full min-w-0 max-w-[34rem] scroll-mt-24 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm sm:p-4"
            aria-label="Tài khoản khách hàng"
          >
            <div className="account-tabs mb-6 grid grid-cols-2 rounded-lg border border-neutral-200 bg-neutral-50 p-1" role="tablist" aria-label="Chọn loại tài khoản">
              <span
                className={`account-tab-indicator ${activeTab === "register" ? "account-tab-indicator--right" : ""}`}
                aria-hidden="true"
              />
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "login"}
                className={`account-tab ${activeTab === "login" ? "account-tab--active" : ""}`}
                onClick={() => setActiveTab("login")}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "register"}
                className={`account-tab ${activeTab === "register" ? "account-tab--active" : ""}`}
                onClick={() => setActiveTab("register")}
              >
                Khách hàng mới
              </button>
            </div>

            {activeTab === "login" ? (
              <LoginForm onRegister={() => switchTabAndScroll("register")} />
            ) : (
              <RegisterForm onLogin={() => switchTabAndScroll("login")} />
            )}
          </section>
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}
