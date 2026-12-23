interface Props {
  label: string;
  align?: "center" | "end";
  pagination?: { page: number; limit: number; total: number };
  onChange: (page: number) => void;
}

export function AccountPagination({ label, pagination, onChange, align = "center" }: Readonly<Props>) {
  if (!pagination) return null;
  const { page, limit, total } = pagination;
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages === 1 && page === 1) return null;
  const button = "min-h-10 rounded-bl-xl rounded-tr-xl border border-neutral-300 px-4 text-sm font-semibold enabled:hover:bg-neutral-900 enabled:hover:text-white disabled:opacity-40";
  return (
    <nav aria-label={label} className={`mt-5 flex items-center text-sm ${align === "end" ? "justify-end gap-2 sm:gap-4" : "justify-center gap-4"}`}>
      <button type="button" className={button} disabled={page <= 1} onClick={() => onChange(Math.min(page - 1, pages))}>Trước</button>
      <span aria-live="polite">Trang {page} / {pages}</span>
      <button type="button" className={button} disabled={page >= pages} onClick={() => onChange(page + 1)}>Sau</button>
    </nav>
  );
}
