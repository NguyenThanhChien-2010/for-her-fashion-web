import { useId, useRef, useState } from "react";
import type { Selection } from "../types/vouchers.types";
import { VoucherList } from "./VoucherList";

export function VoucherPicker(selection: Selection) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  return (
    <div className="col-start-1 mt-2 min-w-0"
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          setOpen(false);
          trigger.current?.focus();
        }
      }}>
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={panelId}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-neutral-200 px-3 text-left text-sm font-semibold hover:border-neutral-400"
        onClick={() => setOpen(value => !value)}>
        Chọn mã ưu đãi có sẵn
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          className={`size-4 shrink-0 motion-safe:transition-transform motion-safe:duration-200 ${open ? "rotate-180" : ""}`}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div id={panelId} inert={!open}
        className={`grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-250 motion-safe:ease-in-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="min-h-0 overflow-hidden">
          <div className="mt-1 max-h-64 overflow-y-auto [scrollbar-width:none]">
            <VoucherList selection={selection} />
          </div>
        </div>
      </div>
    </div>
  );
}
