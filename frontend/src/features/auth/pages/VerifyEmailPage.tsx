import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { confirmEmail, getAuthErrorMessage } from "../api/auth.api";

export function VerifyEmailPage() {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token") ?? "";
  return <EmailConfirmation key={token} token={token} />;
}

function EmailConfirmation({ token }: { token: string }) {
  const navigate = useNavigate();
  const valid = /^[a-f0-9]{64}$/.test(token);
  const [error, setError] = useState("");
  const pending = useRef<ReturnType<typeof confirmEmail> | null>(null);

  useEffect(() => {
    if (!valid) return;
    let active = true;
    // Reuse the single-use confirmation when React replays the effect.
    pending.current ??= confirmEmail(token);
    pending.current.then(
      () => {
        if (active) navigate("/account", { replace: true });
      },
      reason => {
        if (active) setError(getAuthErrorMessage(reason));
      },
    );
    return () => { active = false; };
  }, [navigate, token, valid]);

  const message = valid ? error : "Liên kết xác thực không hợp lệ.";
  return (
    <main className="grid min-h-screen place-items-center bg-neutral-50 px-4">
      <section className="max-w-md rounded-2xl border border-neutral-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold">Xác thực tài khoản</h1>
        <p className="my-4" role="status">{message || "Đang xác thực địa chỉ email của bạn…"}</p>
        {message && <Link className="underline" to="/account" replace>Đến trang đăng nhập</Link>}
      </section>
    </main>
  );
}
