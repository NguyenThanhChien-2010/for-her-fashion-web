import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { getAuthErrorMessage, register } from "../api/auth.api";
import { registerSchema, type RegisterFormValues } from "../model/auth.schemas";
import { PasswordField } from "./PasswordField";

export function RegisterForm({ onLogin }: { onLogin: () => void }) {
  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      dateOfBirth: "",
      password: "",
      passwordConfirmation: "",
      acceptTerms: false,
    },
  });
  const mutation = useMutation({ mutationFn: register });
  const { isSuccess, reset } = mutation;
  useEffect(() => {
    if (!isSuccess) return;
    const timer = window.setTimeout(reset, 3000);
    return () => window.clearTimeout(timer);
  }, [isSuccess, reset]);
  const acceptedTerms = useWatch({ control: form.control, name: "acceptTerms" });

  const handleSubmit = form.handleSubmit((values) => {
    mutation.reset();
    mutation.mutate(values);
  });

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mb-5 text-center">
        <h1 className="text-[22px] font-bold">Tạo tài khoản mới</h1>
        <p className="auth-intro mt-2 w-full text-neutral-500">
          <span className="block">Tham gia For Her Fashion để mua sắm nhanh</span>
          <span className="block">và tích điểm thành viên!</span>
        </p>
      </div>

      <div className="auth-fields space-y-3">
        <label htmlFor="register-name" className="auth-field">
          <span className="auth-control">
            <input id="register-name" className="auth-input" placeholder=" " autoComplete="name" {...form.register("fullName")} />
            <span className="auth-floating-label">Họ và tên <span className="required-mark">*</span></span>
          </span>
          {form.formState.errors.fullName && <span className="auth-error">{form.formState.errors.fullName.message}</span>}
        </label>

        <label htmlFor="register-email" className="auth-field">
          <span className="auth-control">
            <input id="register-email" type="email" className="auth-input" placeholder=" " autoComplete="email" {...form.register("email")} />
            <span className="auth-floating-label">Email <span className="required-mark">*</span></span>
          </span>
          {form.formState.errors.email && <span className="auth-error">{form.formState.errors.email.message}</span>}
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label htmlFor="register-phone" className="auth-field">
            <span className="auth-control">
              <input id="register-phone" type="tel" className="auth-input" placeholder=" " autoComplete="tel" {...form.register("phone")} />
              <span className="auth-floating-label">Số điện thoại <span className="required-mark">*</span></span>
            </span>
            {form.formState.errors.phone && <span className="auth-error">{form.formState.errors.phone.message}</span>}
          </label>
          <label htmlFor="register-birth-date" className="auth-field">
            <span className="auth-control">
              <input id="register-birth-date" type="date" className="auth-input auth-input--date" placeholder=" " autoComplete="bday" required {...form.register("dateOfBirth")} />
              <span className="auth-floating-label">Ngày sinh <span className="required-mark">*</span></span>
            </span>
            {form.formState.errors.dateOfBirth && <span className="auth-error">{form.formState.errors.dateOfBirth.message}</span>}
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <PasswordField id="register-password" label="Mật khẩu" autoComplete="new-password" error={form.formState.errors.password} {...form.register("password")} />
          <PasswordField id="register-confirm-password" label="Xác nhận mật khẩu" autoComplete="new-password" error={form.formState.errors.passwordConfirmation} {...form.register("passwordConfirmation")} />
        </div>
      </div>

      <label className="auth-legal-copy auth-width mt-4 flex cursor-pointer items-start gap-2 text-neutral-500">
        <input type="checkbox" className="auth-checkbox mt-0.5" {...form.register("acceptTerms")} />
        <span>Tôi đồng ý với <a href="/policies/usage-terms" className="text-blue-600 underline">Điều khoản sử dụng</a> và <a href="/policies/privacy" className="text-blue-600 underline">Chính sách bảo mật</a> của For Her Fashion. Sau khi xác thực email, họ tên, email, số điện thoại và ngày sinh sẽ được đồng bộ với KiotViet để quản lý quyền lợi thành viên.</span>
      </label>
      {form.formState.errors.acceptTerms && <span className="auth-error auth-width mt-1 block">{form.formState.errors.acceptTerms.message}</span>}

      {mutation.isError && <p className="auth-alert auth-alert--error auth-width">{getAuthErrorMessage(mutation.error)}</p>}
      {mutation.isSuccess && <p className="auth-alert auth-alert--success auth-width">{mutation.data.message}</p>}

      <button
        type="submit"
        className="auth-submit auth-width"
        disabled={!acceptedTerms || mutation.isPending}
        aria-disabled={!acceptedTerms || mutation.isPending}
      >
        {mutation.isPending ? "ĐANG TẠO TÀI KHOẢN..." : "TẠO TÀI KHOẢN"}
      </button>

      <p className="auth-copy auth-width mt-4 text-center text-neutral-500">
        Đã có tài khoản?{" "}
        <button type="button" onClick={onLogin} className="auth-link">Đăng nhập</button>
      </p>
    </form>
  );
}
