import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";

export function RouteLayout() {
  const { pathname } = useLocation();
  const previousPathRef = useRef<string | null>(null);

  useEffect(() => {
    const previousPath = previousPathRef.current;
    const switchingPolicyTab = previousPath?.startsWith("/policies/") && pathname.startsWith("/policies/");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    previousPathRef.current = pathname;

    if (!switchingPolicyTab || reduceMotion) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      return;
    }

    const startPosition = window.scrollY;
    const startTime = performance.now();
    const duration = 250;
    let animationFrame = 0;

    const scrollStep = (currentTime: number) => {
      const progress = Math.min((currentTime - startTime) / duration, 1);
      const easedProgress = 1 - (1 - progress) ** 3;
      window.scrollTo(0, startPosition * (1 - easedProgress));

      if (progress < 1) animationFrame = window.requestAnimationFrame(scrollStep);
    };

    animationFrame = window.requestAnimationFrame(scrollStep);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [pathname]);

  return <Outlet />;
}
