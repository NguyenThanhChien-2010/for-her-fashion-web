import { useState, type InputHTMLAttributes } from "react";
import type { FieldError } from "react-hook-form";

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  error?: FieldError;
  showRequiredMark?: boolean;
}

function EyeIcon({ hidden }: { hidden: boolean }) {
  return hidden ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 4.3A10.8 10.8 0 0112 4c5.3 0 9 5.4 9 5.4a15.8 15.8 0 01-2.4 2.9M6.2 6.3C4.2 7.6 3 9.4 3 9.4S6.7 14.8 12 14.8c1 0 1.9-.2 2.8-.5" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M3 12s3.7-5.4 9-5.4S21 12 21 12s-3.7 5.4-9 5.4S3 12 3 12z" />
      <circle cx="12" cy="12" r="2.4" />
    </svg>
  );
}

export function PasswordField({
  label,
  error,
  id,
  showRequiredMark = true,
  ...inputProps
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <label htmlFor={id} className="auth-field">
      <span className="auth-control">
        <input
          {...inputProps}
          id={id}
          type={visible ? "text" : "password"}
          placeholder=" "
          className="auth-input pr-11"
          aria-invalid={Boolean(error)}
        />
        <span className="auth-floating-label">
          {label}{showRequiredMark && <> <span className="required-mark">*</span></>}
        </span>
        <button
          type="button"
          className="absolute right-0 top-1/2 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center text-neutral-500 hover:text-[#b31f29]"
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          onClick={() => setVisible((value) => !value)}
        >
          <span className="size-[21px]"><EyeIcon hidden={visible} /></span>
        </button>
      </span>
      {error && <span className="auth-error">{error.message}</span>}
    </label>
  );
}
