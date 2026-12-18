import { queryOptions } from "@tanstack/react-query";
import { httpClient } from "@/shared/api/httpClient";

export type GuideFit = "STRAIGHT" | "FITTED";
type Guide = { source: string | null; version: number };
type Guides = Record<GuideFit, Guide>;

export const guideVideos = queryOptions({
  queryKey: ["tailoring-guide-videos"],
  queryFn: async () => (await httpClient.get<{ data: Guides }>("/tailoring/guide-videos")).data.data,
  retry: false,
});

export async function saveGuide(fit: GuideFit, version: number, video: File | string | null) {
  const form = new FormData();
  form.set("fit", fit);
  form.set("version", String(version));
  form.set("action", video instanceof File ? "upload" : video ? "youtube" : "remove");
  if (video instanceof File) form.set("file", video);
  else if (video) form.set("youtubeId", video);
  return (await httpClient.put<{ data: Guide }>("/admin/tailoring/guide-video", form, { timeout: 180000 })).data.data;
}
