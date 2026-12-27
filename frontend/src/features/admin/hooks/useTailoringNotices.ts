import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchNotices, markNoticeRead } from "../api/shared/notifications.api";

export function useTailoringNotices(userId: string) {
  const client = useQueryClient();
  const queryKey = ["admin", "tailoring-notices", userId];
  const inbox = useQuery({
    queryKey,
    queryFn: fetchNotices,
    refetchInterval: 15000,
    refetchOnWindowFocus: "always",
  });
  const read = useMutation({
    mutationFn: markNoticeRead,
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
  function markRead(id: string) {
    read.mutate(id);
    void client.invalidateQueries({ queryKey: ["admin", "tailoring"] });
  }
  return { inbox, markRead };
}
