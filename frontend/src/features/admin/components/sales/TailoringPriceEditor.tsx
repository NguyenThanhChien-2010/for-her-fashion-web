import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { defaultPriceSheet, priceSheetQuery, publishPriceSheet } from "@/features/tailoring/api/priceSheet.api";
import { tailoringErrorMessage } from "@/features/tailoring/api/tailoring.api";
import { AdminToast } from "../shared/AdminToast";

export function TailoringPriceEditor() {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return <>
    <button type="button" className="orders-button" onClick={() => { setSaved(false); setOpen(true); }}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M3 15h18M14 9v12"/>
      </svg>
      Bảng giá đặt may
    </button>
    {open && <PriceDialog close={() => setOpen(false)} onSaved={() => { setOpen(false); setSaved(true); }} />}
    {saved && <AdminToast title="Đã cập nhật bảng giá đặt may" onClose={() => setSaved(false)} />}
  </>;
}

function PriceDialog({ close, onSaved }: { close: () => void; onSaved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<{ file: File; url: string; version: number }>();
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const client = useQueryClient();
  const sheet = useQuery({ ...priceSheetQuery, refetchOnWindowFocus: false });
  const save = useMutation({
    mutationFn: (selected: NonNullable<typeof draft>) => publishPriceSheet(selected.file, selected.version),
    retry: false,
    onSuccess: result => {
      client.setQueryData(priceSheetQuery.queryKey, result);
      onSaved();
    },
    onError: reason => setError(tailoringErrorMessage(reason)),
  });
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.url); }, [draft]);

  function select(file?: File) {
    if (!file || !sheet.data) return;
    setReady(false);
    setDraft(undefined);
    if (!["image/jpeg", "image/png"].includes(file.type) || !file.size || file.size > 5 * 1024 ** 2) {
      setError("Chọn ảnh JPG hoặc PNG có dung lượng tối đa 5 MB.");
      return;
    }
    setError("");
    setDraft({ file, url: URL.createObjectURL(file), version: sheet.data.version });
  }
  return <dialog ref={dialog} className="tailoring-price-dialog" aria-labelledby="price-title"
    onCancel={event => { event.preventDefault(); if (!save.isPending) close(); }}>
    <header>
      <h2 id="price-title">Bảng giá đặt may</h2>
      <button type="button" className="cursor-pointer text-2xl" aria-label="Đóng" onClick={close} disabled={save.isPending}>×</button>
    </header>
    <div className="tailoring-price-body">
      {sheet.isError ? <button className="orders-button" onClick={() => sheet.refetch()}>Tải lại bảng giá</button>
        : !sheet.data ? <p>Đang tải bảng giá…</p> : <>
          <div className="tailoring-price-preview">
            <img key={draft?.url ?? "published"} src={draft?.url ?? sheet.data.url ?? defaultPriceSheet}
              alt={draft ? "Xem trước bảng giá mới" : "Bảng giá đang hiển thị"}
              onLoad={() => setReady(Boolean(draft))}
              onError={() => { setReady(false); setError("Không đọc được ảnh. Vui lòng chọn ảnh khác."); }}/>
          </div>
          <div className="tailoring-price-file">
            <div><strong>{draft ? draft.file.name : "Ảnh đang hiển thị"}</strong><small>JPG, PNG · Tối đa 5 MB</small></div>
            <input ref={input} type="file" hidden accept="image/jpeg,image/png"
              onChange={e => { select(e.target.files?.[0]); e.target.value = ""; }}/>
            <button className="orders-button" type="button" disabled={save.isPending || sheet.isFetching} onClick={() => input.current?.click()}>
              {draft ? "Chọn ảnh khác" : "Tải ảnh lên"}
            </button>
          </div>
        </>}
      {error && <p role="alert" className="text-[#b31f29]">{error}</p>}
    </div>
    <footer>
      <button type="button" className="orders-button" disabled={save.isPending} onClick={close}>Hủy</button>
      <button className="orders-button tailoring-primary" disabled={!draft || !ready || save.isPending}
        onClick={() => draft && save.mutate(draft)}>{save.isPending ? "Đang lưu…" : "Lưu bảng giá"}</button>
    </footer>
  </dialog>;
}
