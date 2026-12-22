import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { getAuthErrorMessage, requestPasswordReset } from "../api/auth.api";
import { forgotPasswordSchema, type ForgotPasswordFormValues } from "../model/auth.schemas";
import "../styles/forgot-password.css";

function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M19 12H5m6 6-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ForgotPasswordPage() {
  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const mutation = useMutation({ mutationFn: requestPasswordReset });
  const { isSuccess, reset } = mutation;

  useEffect(() => {
    if (!isSuccess) return;
    const timer = window.setTimeout(reset, 3000);
    return () => window.clearTimeout(timer);
  }, [isSuccess, reset]);

  const handleSubmit = form.handleSubmit((values) => {
    mutation.reset();
    mutation.mutate(values);
  });

  return (
    <div className="min-h-screen bg-white text-neutral-800">
      <a href="#forgot-password-content" className="skip-link">Đi đến nội dung chính</a>
      <div className="min-h-screen bg-white">
        <HomeHeader />
        <main id="forgot-password-content" className="forgot-password-main site-shell site-gutter">
          <section className="forgot-password-card" aria-labelledby="forgot-password-title">
            <div className="forgot-password-heading">
              <h1 id="forgot-password-title" className="forgot-password-title">Quên mật khẩu?</h1>
              <p className="forgot-password-description auth-intro">
                <span className="block sm:whitespace-nowrap">Nhập email bạn đã dùng đăng ký, For Her sẽ gửi liên kết</span>
                <span className="block sm:whitespace-nowrap">tạo mật khẩu mới ngay nhé.</span>
              </p>
            </div>

            <form className="forgot-password-form" onSubmit={handleSubmit} noValidate>
              <div className="auth-fields">
                <label htmlFor="forgot-password-email" className="auth-field">
                  <span className="auth-control">
                    <input
                      id="forgot-password-email"
                      type="email"
                      autoComplete="email"
                      placeholder=" "
                      className="auth-input"
                      aria-required="true"
                      aria-invalid={Boolean(form.formState.errors.email)}
                      aria-describedby={form.formState.errors.email ? "forgot-password-email-error" : undefined}
                      {...form.register("email")}
                    />
                    <span className="auth-floating-label">
                      Email <span className="required-mark" aria-hidden="true">*</span>
                    </span>
                  </span>
                  {form.formState.errors.email && (
                    <span id="forgot-password-email-error" className="auth-error" role="alert">
                      {form.formState.errors.email.message}
                    </span>
                  )}
                </label>
              </div>

              <div className="auth-width" aria-live="polite" aria-atomic="true">
                {mutation.isError && <p className="auth-alert auth-alert--error">{getAuthErrorMessage(mutation.error)}</p>}
                {isSuccess && (
                  <div role="status" className="mt-3 flex items-start gap-2.5 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-[13px] leading-5 text-emerald-900">
                    <svg aria-hidden="true" className="size-5 shrink-0 text-emerald-700" viewBox="0 0 20 20" fill="none">
                      <circle cx="10" cy="10" r="9" fill="currentColor" />
                      <path d="m6 10 2.5 2.5L14 7" stroke="white" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div>
                      <p className="font-bold">Đã nhận yêu cầu đặt lại mật khẩu</p>
                      <p className="mt-0.5">Hãy kiểm tra hộp thư đến và thư rác để tìm liên kết đặt lại mật khẩu.</p>
                    </div>
                  </div>
                )}
              </div>

              <button type="submit" className="forgot-password-submit" disabled={mutation.isPending}>
                {mutation.isPending ? "ĐANG GỬI..." : "GỬI LIÊN KẾT"}
              </button>
            </form>

            <div className="forgot-password-back-wrap">
              <Link to="/account" className="forgot-password-back auth-copy">
                <span className="forgot-password-back-icon"><ArrowLeftIcon /></span>
                Quay lại đăng nhập
              </Link>
            </div>
          </section>
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}
