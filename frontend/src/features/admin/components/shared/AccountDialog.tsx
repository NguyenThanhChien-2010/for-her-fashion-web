import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface AccountDialogProps {
  title: ReactNode;
  onClose: () => void;
  busy?: boolean;
  className?: string;
  children: ReactNode;
}

export function AccountDialog({ title, onClose, busy = false, className = "", children }: AccountDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog?.showModal();
    return () => { dialog?.close(); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return createPortal(<dialog ref={ref} className={`account-dialog ${className}`} aria-labelledby="account-dialog-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    closedby={busy ? "none" : "any"}>
    <header><h2 id="account-dialog-title">{title}</h2><button type="button" aria-label="Đóng" disabled={busy} onClick={onClose}>×</button></header>
    {children}
  </dialog>, document.body);
}
