import { httpClient } from "@/shared/api/httpClient";
import type { Inbox } from "../../types/shared/notifications.types";

const endpoint = "/admin/in-app-notifications";

export async function fetchNotices() {
  return (await httpClient.get<Inbox>(endpoint, {
    params: { type: "TAILORING_REQUESTED", readStatus: "UNREAD", limit: 10 },
  })).data.data;
}

export function markNoticeRead(id: string) {
  return httpClient.patch(endpoint + "/" + id + "/read");
}
