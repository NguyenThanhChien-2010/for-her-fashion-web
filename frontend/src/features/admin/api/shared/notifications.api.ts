import { httpClient } from "@/shared/api/httpClient";
import type { Inbox, NoticeType } from "../../types/shared/notifications.types";

const endpoint = "/admin/in-app-notifications";

export async function fetchUnreadCount(signal: AbortSignal) {
  const response = await httpClient.get<{ data: { count: number } }>(
    endpoint + "/unread-count", { signal },
  );
  return response.data.data.count;
}

export async function fetchNotices(type: NoticeType | undefined, signal: AbortSignal) {
  const response = await httpClient.get<{ data: Inbox }>(endpoint, {
    params: { type, readStatus: "UNREAD", limit: 10 },
    signal,
  });
  return response.data.data;
}

export function markNoticeRead(id: string) {
  return httpClient.patch(endpoint + "/" + encodeURIComponent(id) + "/read");
}

export function markNoticesRead(type?: NoticeType) {
  return httpClient.patch(endpoint + "/read-all", undefined, { params: { type } });
}
