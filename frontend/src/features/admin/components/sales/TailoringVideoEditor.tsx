import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { guideVideos, saveGuide, type GuideFit } from "@/features/tailoring/api/guideVideos";
import { tailoringErrorMessage } from "@/features/tailoring/api/tailoring.api";
import { GuideVideo } from "@/features/tailoring/components/GuideVideo";
import { fitLabels } from "@/features/tailoring/config/tailoring.constants";
import { AdminToast } from "../shared/AdminToast";

function youtubeId(link: string) {
  try {
    const url = new URL(link.trim());
    const host = url.hostname.replace(/^(www\.|m\.)/, "");
    const [, path, code] = url.pathname.split("/");
    const id = host === "youtu.be" ? path : host === "youtube.com"
      ? path === "watch" ? url.searchParams.get("v") : ["embed", "shorts"].includes(path) && code : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function VideoCard({ fit, source, version, onSaved }: {
  fit: GuideFit; source: string | null; version: number; onSaved: (title: string) => void;
}) {
  const client = useQueryClient();
  const [link, setLink] = useState("");
  const [upload, setUpload] = useState<{ file: File; url: string }>();
  const [warning, setWarning] = useState("");
  useEffect(() => () => { if (upload) URL.revokeObjectURL(upload.url); }, [upload]);
  const id = youtubeId(link);
  const preview = upload?.url || id || source;
  const save = useMutation({
    mutationFn: (video: File | string | null) => saveGuide(fit, version, video),
    retry: false,
    onSuccess: result => {
      client.setQueryData(guideVideos.queryKey, old => old && { ...old, [fit]: result });
      setUpload(undefined);
      setLink("");
      onSaved(`${result.source ? "Đã lưu" : "Đã gỡ"} video hướng dẫn ${fitLabels[fit]}`);
    },
  });
  function clearDraft() {
    setWarning("");
    setUpload(undefined);
    setLink("");
    save.reset();
  }
  const error = warning || (link && !id ? "Link YouTube không hợp lệ." : "") ||
    (save.isError ? tailoringErrorMessage(save.error) : "");
  return <section className="orders-panel min-w-0">
    <h2>{fitLabels[fit]}</h2>
    <fieldset className="tailoring-editor" disabled={save.isPending} aria-label={fitLabels[fit]}>
      {preview ? <GuideVideo source={preview}/> :
        <div className="grid aspect-video place-items-center rounded-lg border border-dashed border-neutral-300 bg-neutral-50 text-sm text-neutral-500">
          Chưa có video
        </div>}
      <div className="flex flex-wrap items-center gap-3">
        <label className="orders-button relative cursor-pointer">Chọn video
          <input className="absolute inset-0 h-full w-full cursor-pointer opacity-0" type="file" accept="video/mp4,.mp4"
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              clearDraft();
              if (file.type !== "video/mp4" || file.size > 50 * 1024 * 1024 || !file.size)
                return setWarning("Chọn tệp MP4 tối đa 50 MB.");
              setUpload({ file, url: URL.createObjectURL(file) });
            }}/>
        </label>
        <span className="min-w-0 truncate text-xs text-neutral-600">{upload?.file.name || "MP4 · Tối đa 50 MB"}</span>
      </div>
      <label>Hoặc dán liên kết YouTube
        <input type="url" value={link} placeholder="https://www.youtube.com/watch?v=…"
          onChange={event => { clearDraft(); setLink(event.target.value); }}/>
      </label>
      {error && <p role="alert" className="text-[#b31f29]">{error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {source && <button type="button" className="orders-button" onClick={() => {
          if (window.confirm("Gỡ video hướng dẫn " + fitLabels[fit] + " khỏi trang đặt may?")) {
            clearDraft();
            save.mutate(null);
          }
        }}>Gỡ video</button>}
        {(upload || link) && <button className="orders-button" type="button" onClick={clearDraft}>Hủy</button>}
        <button type="button" className="orders-button tailoring-primary" disabled={!upload && !id}
          onClick={() => save.mutate(upload?.file ?? id)}>{save.isPending ? "Đang lưu…" : "Lưu video"}</button>
      </div>
    </fieldset>
  </section>;
}

export function TailoringVideoEditor() {
  const [notice, setNotice] = useState("");
  const query = useQuery({ ...guideVideos, refetchOnWindowFocus: false });
  if (query.isPending) return <p role="status">Đang tải video…</p>;
  if (query.isError) return <p role="alert">{tailoringErrorMessage(query.error)} <button onClick={() => void query.refetch()}>Thử lại</button></p>;
  return <div className="grid gap-5 lg:grid-cols-2">
    {notice && <AdminToast title={notice} onClose={() => setNotice("")}/>}
    {(["STRAIGHT", "FITTED"] as const).map(fit => <VideoCard key={fit} fit={fit} onSaved={setNotice} {...query.data[fit]}/>)}
  </div>;
}
