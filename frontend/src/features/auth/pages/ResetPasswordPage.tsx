import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { checkPasswordReset, getAuthErrorMessage, resetPassword } from "../api/auth.api";
import { PasswordField } from "../components/PasswordField";
import { resetPasswordSchema, type ResetPasswordValues } from "../model/auth.schemas";
import { clearAuthSession } from "../model/auth.session";

export function Component() {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token") ?? "";
  return (
    <div className="flex min-h-screen flex-col">
      <HomeHeader />
      <main className="grid flex-1 place-items-center bg-neutral-50 px-4 py-10">
        <section className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-white px-4 py-8 text-center sm:px-8">
          <h1 className="mb-6 text-2xl font-bold">Đặt lại mật khẩu</h1>
          <ResetLink key={token} token={token} />
          <Link className="mt-6 inline-block text-sm underline underline-offset-4 transition-colors duration-[220ms] ease-[ease] hover:text-[#b31f29]" replace to="/forgot-password">
            Yêu cầu liên kết mới
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function ResetLink({ token }: { token: string }) {
  const [status, setStatus] = useState<"checking" | "valid" | "invalid" | "error">("checking");
  useEffect(() => {
    if (!/^[a-f0-9]{64}$/.test(token)) {
      setStatus("invalid");
      return;
    }
    const controller = new AbortController();
    checkPasswordReset(token, controller.signal).then(
      valid => { if (!controller.signal.aborted) setStatus(valid ? "valid" : "invalid"); },
      () => { if (!controller.signal.aborted) setStatus("error"); },
    );
    return () => controller.abort();
  }, [token]);

  if (status === "checking") return <p role="status">Đang kiểm tra liên kết…</p>;
  if (status === "error") return <p role="alert">Chưa thể kiểm tra liên kết. Vui lòng tải lại trang.</p>;
  if (status === "invalid") return (
    <p role="alert">Liên kết không hợp lệ, đã được sử dụng hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.</p>
  );
  return <ResetForm token={token} />;
}

function ResetForm({ token }: { token: string }) {
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors } } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
  });
  const mutation = useMutation({
    mutationFn: (values: ResetPasswordValues) => resetPassword(token, values),
    retry: false,
    onSuccess: () => {
      clearAuthSession();
      navigate("/account", { replace: true, state: { passwordReset: true } });
    },
  });
  return (
    <form className="auth-fields space-y-4 text-left" onSubmit={handleSubmit(values => mutation.mutate(values))}>
      <PasswordField id="reset-password" label="Mật khẩu mới" autoComplete="new-password"
        error={errors.password} {...register("password")} />
      <PasswordField id="reset-confirm" label="Xác nhận mật khẩu mới" autoComplete="new-password"
        error={errors.passwordConfirmation} {...register("passwordConfirmation")} />
      {mutation.isError && <p role="alert" className="text-sm text-red-700">{getAuthErrorMessage(mutation.error)}</p>}
      <button type="submit" disabled={mutation.isPending} className="auth-submit w-full">
        {mutation.isPending ? "ĐANG LƯU…" : "ĐẶT LẠI MẬT KHẨU"}
      </button>
    </form>
  );
}
