import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchNotices, fetchUnreadCount, markNoticeRead, markNoticesRead,
} from "../api/shared/notifications.api";
import type { NoticeType } from "../types/shared/notifications.types";

const polling = {
  staleTime: 0,
  refetchInterval: 15_000,
  refetchOnWindowFocus: "always",
} as const;

export function useAdminNotices(userId: string, open: boolean, type?: NoticeType) {
  const client = useQueryClient();
  const key = ["admin", "notifications", userId];
  const inbox = useQuery({
    ...polling,
    queryKey: [...key, "inbox", type],
    queryFn: ({ signal }) => fetchNotices(type, signal),
    enabled: open,
  });
  // The unfiltered inbox already includes the full unread count.
  const badge = useQuery({
    ...polling,
    queryKey: [...key, "count"],
    queryFn: ({ signal }) => fetchUnreadCount(signal),
    enabled: !open || !!type,
  });
  const count = open && !type && inbox.data ? inbox.data.pagination.total : badge.data;
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const read = useMutation({ mutationFn: markNoticeRead, onSettled: refresh });
  const readAll = useMutation({ mutationFn: markNoticesRead, onSettled: refresh });

  function openNotice(id: string, query: string) {
    read.mutate(id);
    void client.invalidateQueries({ queryKey: ["admin", query] });
  }

  return { inbox, count, openNotice, read, readAll };
}
