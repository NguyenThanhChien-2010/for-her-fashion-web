import { useEffect, useState } from "react";
import { checkPasswordReset } from "../api/auth.api";

export function useResetLinkStatus(token: string) {
  const [status, setStatus] = useState<"checking" | "valid" | "invalid" | "error">("checking");
  const validFormat = /^[a-f0-9]{64}$/.test(token);

  useEffect(() => {
    if (!validFormat) return;
    const controller = new AbortController();
    checkPasswordReset(token, controller.signal).then(
      valid => { if (!controller.signal.aborted) setStatus(valid ? "valid" : "invalid"); },
      () => { if (!controller.signal.aborted) setStatus("error"); },
    );
    return () => controller.abort();
  }, [token, validFormat]);

  return validFormat ? status : "invalid";
}
