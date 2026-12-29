import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

interface SuccessDialogProps {
  open: boolean;
  message: string;
  title: string;
  icon: "bag" | "hanger";
  onClose: () => void;
  durationMs?: number;
}

function CheckIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

function SuccessIcon({ icon }: Pick<SuccessDialogProps, "icon">) {
  return (
    <div className="relative mx-auto w-fit text-neutral-900" aria-hidden="true">
      <svg viewBox="0 0 120 120" className="size-32 sm:size-36" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        {icon === "hanger" ? (
          <path d="M47 30a13 13 0 1 1 19 11.5C62 44 60 46 60 51v5L10 84a6 6 0 0 0 3 11h94a6 6 0 0 0 3-11L60 56" />
        ) : <>
          <path d="M32 42h56l7 62H25l7-62Z" />
          <path d="M43 55V32a17 17 0 0 1 34 0v23" />
        </>}
      </svg>
      <span className="absolute bottom-1 right-0 flex size-12 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm sm:size-14">
        <CheckIcon className="size-7 sm:size-8" />
      </span>
    </div>
  );
}

export function SuccessDialog({ open, message, title, icon, onClose, durationMs = 2000 }: SuccessDialogProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const timer = window.setTimeout(onClose, durationMs);
    const focusTimer = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener("keydown", closeOnEscape);
      previouslyFocused?.focus();
    };
  }, [open, onClose, durationMs]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className={`flex min-h-20 items-center gap-3 border-b border-neutral-200 px-5 sm:px-7 ${icon === "bag" ? "max-sm:gap-1 max-sm:pl-3 max-sm:pr-1" : ""}`}>
          <span className={`flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white ${icon === "bag" ? "max-sm:size-7" : ""}`}>
            <CheckIcon className="size-5" />
          </span>
          <div className="@container min-w-0 flex-1">
            <p className={`font-semibold sm:text-lg ${icon === "bag" ? "text-[clamp(11px,5.45cqi,1rem)] max-[360px]:tracking-tight" : "text-base"}`}>{message}</p>
          </div>
          <button ref={closeButtonRef} type="button" className="flex size-11 shrink-0 cursor-pointer items-center justify-center text-3xl font-light text-neutral-500 transition-colors hover:text-neutral-900" aria-label="Đóng thông báo" onClick={onClose}>×</button>
        </header>

        <div className={`@container pb-7 pt-8 text-center sm:px-10 sm:pb-9 ${icon === "bag" ? "px-3" : "px-5"}`}>
          <SuccessIcon icon={icon} />
          <h2 id={titleId} className={`mt-6 font-bold uppercase sm:text-2xl sm:tracking-wide ${icon === "bag" ? "text-[min(1.25rem,5cqi)]" : "text-xl tracking-wide"}`}>{title}</h2>
        </div>
      </section>
    </div>,
    document.body,
  );
}
