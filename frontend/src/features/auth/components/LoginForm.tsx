import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getAuthErrorMessage, login } from "../api/auth.api";
import { loginSchema, type LoginFormValues } from "../model/auth.schemas";
import { saveAuthSession } from "../model/auth.session";
import { PasswordField } from "./PasswordField";

export function LoginForm({ onRegister }: { onRegister: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    if (!location.state?.passwordReset) return;
    const timer = window.setTimeout(() => {
      navigate(location, { replace: true, state: { ...location.state, passwordReset: false } });
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [location, navigate]);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "", rememberMe: false },
  });
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (result, variables) => {
      saveAuthSession(result, variables.rememberMe);
      const opensAdmin = result.account.role === "ADMIN" || result.account.role === "STAFF";
      const returnTo = location.state?.cartReturnTo;
      if (!opensAdmin && typeof returnTo === "string" && /^\/(?![\\/])/.test(returnTo)) {
        navigate(returnTo, { replace: true });
        return;
      }
      if (!opensAdmin && location.state?.from === "/tailoring") {
        navigate(location.state.view === "history" ? "/tailoring?view=history" : "/tailoring", {
          replace: true, state: { fit: location.state.fit },
        });
        return;
      }
      navigate(opensAdmin ? "/admin" : "/account", {
        replace: true,
        state: opensAdmin ? { showAdminIntro: true } : null,
      });
    },
  });

  const handleSubmit = form.handleSubmit((values) => {
    mutation.reset();
    mutation.mutate(values);
  });

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-6 text-center">
        <h1 className="text-[22px] font-bold">Chào mừng bạn quay lại</h1>
        <p className="auth-intro mt-2 w-full text-neutral-500">
          <span className="block">Đăng nhập để tích điểm mỗi đơn và nhận ưu đãi</span>
          <span className="block">độc quyền dành cho hội viên For Her!</span>
        </p>
      </div>

      {location.state?.passwordReset && (
        <p role="status" className="auth-alert auth-alert--success auth-width mb-4">
          Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.
        </p>
      )}
      <div className="auth-fields space-y-3.5">
        <label htmlFor="login-identifier" className="auth-field">
          <span className="auth-control">
            <input
              id="login-identifier"
              type="email"
              autoComplete="email"
              placeholder=" "
              className="auth-input"
              aria-invalid={Boolean(form.formState.errors.identifier)}
              {...form.register("identifier")}
            />
            <span className="auth-floating-label">Email</span>
          </span>
          {form.formState.errors.identifier && <span className="auth-error">{form.formState.errors.identifier.message}</span>}
        </label>

        <PasswordField
          id="login-password"
          label="Mật khẩu"
          autoComplete="current-password"
          error={form.formState.errors.password}
          showRequiredMark={false}
          {...form.register("password")}
        />
      </div>

      <div className="auth-copy auth-width mt-4 flex items-center justify-between gap-3 text-neutral-500">
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" className="auth-checkbox" {...form.register("rememberMe")} />
          Ghi nhớ đăng nhập
        </label>
        <Link to="/forgot-password" className="auth-link auth-link--hover-red">Quên mật khẩu?</Link>
      </div>

      {mutation.isError && <p className="auth-alert auth-alert--error auth-width">{getAuthErrorMessage(mutation.error)}</p>}
      {mutation.isSuccess && <p className="auth-alert auth-alert--success auth-width">Đăng nhập thành công.</p>}

      <button type="submit" className="auth-submit auth-width" disabled={mutation.isPending}>
        {mutation.isPending ? "ĐANG ĐĂNG NHẬP..." : "ĐĂNG NHẬP"}
      </button>

      <p className="auth-copy auth-width mt-5 text-center text-neutral-500">
        Chưa có tài khoản?{" "}
        <button type="button" onClick={onRegister} className="auth-link">Đăng ký</button>
      </p>
    </form>
  );
}
