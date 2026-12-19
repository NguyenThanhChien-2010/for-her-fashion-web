import { useLayoutEffect, useRef, type RefObject } from "react";

export function AdminBrand({ ref, onError }: {
  ref?: RefObject<HTMLDivElement | null>;
  onError?: () => void;
}) {
  return (
    <div className="admin-brand-content" ref={ref}>
      <img src="/assets/brand/logo-for-her.png" width="1833" height="858"
        fetchPriority="high" alt="For Her" onError={onError} />
      <p>Không gian quản trị</p>
    </div>
  );
}

interface IntroProps {
  brand: RefObject<HTMLDivElement | null>;
  toggle: RefObject<HTMLButtonElement | null>;
  onFinish: () => void;
}

export function AdminLoginIntro({ brand, toggle, onFinish }: IntroProps) {
  const overlay = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const layer = overlay.current;
    const target = window.matchMedia("(max-width: 900px)").matches
      ? toggle.current
      : brand.current;
    if (!layer || !target) return;

    const rect = target.getBoundingClientRect();
    layer.style.setProperty("--intro-x", `${rect.left + rect.width / 2 - layer.clientWidth / 2}px`);
    layer.style.setProperty("--intro-y", `${rect.top + rect.height / 2 - layer.clientHeight / 2}px`);

    const timeout = window.setTimeout(onFinish, 3400);
    window.addEventListener("resize", onFinish);
    window.addEventListener("keydown", onFinish);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("resize", onFinish);
      window.removeEventListener("keydown", onFinish);
    };
  }, [brand, toggle, onFinish]);

  return (
    <div className="admin-login-intro" ref={overlay} aria-hidden="true" onPointerDown={onFinish}>
      <div className="admin-intro-flight" onAnimationEnd={onFinish}>
        <AdminBrand onError={onFinish} />
      </div>
    </div>
  );
}
