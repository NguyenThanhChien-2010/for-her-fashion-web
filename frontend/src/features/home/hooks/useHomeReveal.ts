import { useLayoutEffect, useRef } from "react";

const targets = [
  "main > section > h2",
  "main .product-carousel",
  "main .ao-dai-banner-carousel",
  "main .collection-carousel",
  "main .outline-button",
  "footer section",
].join(", ");

export function useHomeReveal(ready: boolean) {
  const pageRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!ready || !page || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Observe each row as a unit so horizontal swipes never replay the entrance.
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        target.classList.replace("home-reveal-pending", "home-reveal");
      }
    });

    const elements = page.querySelectorAll(targets);
    elements.forEach((element) => {
      element.classList.add("home-reveal-pending");
      observer.observe(element);
    });

    return () => {
      observer.disconnect();
      elements.forEach((element) => {
        element.classList.remove("home-reveal-pending", "home-reveal");
      });
    };
  }, [ready]);

  return pageRef;
}
