import type { Ticket } from "@/features/tailoring/types/tailoring.types";

export type Status = Ticket["status"];
export type AdminTicket = Omit<Ticket, "size" | "measurements" | "note"> & {
  size: string | null;
  note: string | null;
  measurements: Record<string, number | null>;
  accountId: string;
  version: number;
  kiotOrderCode: string | null;
  kiotLinkedAt: string | null;
  kiotLinkStatus: "LINKED" | "NOT_LINKED";
};
export type HistoryEntry = Pick<Ticket, "id" | "status" | "quoteResult" | "consultationContent"> & {
  action: string;
  fromStatus: Status | null;
  actorName: string;
  occurredAt: string;
  description: string;
};
export type Page<T> = { items: T[]; pagination: { page: number; limit: number; total: number } };
