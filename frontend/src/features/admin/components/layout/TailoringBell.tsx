import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { httpClient } from "@/shared/api/httpClient";

type Notice = { id: string; title: string; message: string; refId: string; createdAt: string };
type Inbox = { data: { items: Notice[]; pagination: { total: number } } };
const endpoint = "/admin/in-app-notifications";

export function TailoringBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const client = useQueryClient();
  const queryKey = ["admin", "tailoring-notices", userId];
  const inbox = useQuery({
    queryKey,
    queryFn: async () => (await httpClient.get<Inbox>(endpoint, {
      params: { type: "TAILORING_REQUESTED", readStatus: "UNREAD", limit: 10 },
    })).data.data,
    refetchInterval: 15000,
    refetchOnWindowFocus: "always",
  });
  const read = useMutation({
    mutationFn: (id: string) => httpClient.patch(endpoint + "/" + id + "/read"),
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const count = inbox.data?.pagination.total ?? 0;
  return <div ref={root} className="relative mr-3" onKeyDown={e => {
    if (e.key === "Escape") { setOpen(false); root.current?.querySelector("button")?.focus(); }
  }}>
    <button type="button" className="relative grid size-10 place-items-center rounded-full hover:bg-neutral-100"
      aria-label={`Thông báo đặt may, ${count} chưa đọc`} aria-expanded={open} onClick={() => {
        if (!open) void inbox.refetch();
        setOpen(!open);
      }}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 8H4c0-2 2-3 2-8ZM10 20a2.5 2.5 0 0 0 4 0"/>
      </svg>
      {count > 0 && <span className="absolute top-0 right-0 rounded-full bg-red-700 px-1 text-[10px] text-white">{count}</span>}
    </button>
    {open && <section className="fixed top-14 right-3 max-h-[70dvh] w-[min(360px,92vw)] overflow-auto rounded-xl border border-neutral-200 bg-white text-sm shadow-lg">
      <h2 className="p-4">Thông báo đặt may ({count})</h2>
      {inbox.isError ? <p className="p-4">Không tải được thông báo.</p> : inbox.isPending ? <p className="p-4">Đang tải…</p> :
        !count ? <p className="p-4">Không có thông báo chưa đọc.</p> :
        inbox.data.items.map(item => <Link key={item.id} to={"/admin/tailoring-requests/" + item.refId}
          className="block border-t border-neutral-100 p-4 hover:bg-neutral-50"
          onClick={() => {
            read.mutate(item.id);
            setOpen(false);
            void client.invalidateQueries({ queryKey: ["admin", "tailoring"] });
          }}>
          {item.title}
          <p className="mt-1 font-normal text-neutral-700">{item.message}</p>
          <small className="font-normal text-neutral-500">{new Date(item.createdAt).toLocaleString("vi-VN")}</small>
        </Link>)}
    </section>}
  </div>;
}
