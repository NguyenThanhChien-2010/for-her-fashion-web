import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listTickets } from "../api/tailoring.api";

export function tailoringHistoryKey(userId: string) {
  return ["tailoring", userId] as const;
}

export function useTailoringHistory(userId: string) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: [...tailoringHistoryKey(userId), page],
    queryFn: () => listTickets(page),
    retry: false,
    refetchOnWindowFocus: "always",
    refetchInterval: query => query.state.data?.items.some(t =>
      t.quoteAmount && (t.status === "QUOTED" || (t.status === "DEPOSITED" && t.paidAmount > 0))
    ) ? 30000 : false,
  });
  return { page, setPage, query };
}
