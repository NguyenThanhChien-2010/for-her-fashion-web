import { httpClient } from "@/shared/api/httpClient";
import type { Ticket } from "@/features/tailoring/model/tailoring.types";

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
type HistoryEntry = Pick<Ticket, "id" | "status" | "quoteResult" | "consultationContent"> & {
  action: string;
  fromStatus: Status | null;
  actorName: string;
  occurredAt: string;
  description: string;
};
type Page<T> = { items: T[]; pagination: { page: number; limit: number; total: number } };
type Envelope<T> = { data: T };
const url = "/admin/tailoring-requests";
const itemUrl = (id: string) => url + "/" + encodeURIComponent(id);

export async function listRequests(page: number, search: string, status: string) {
  const response = await httpClient.get<Envelope<Page<AdminTicket>>>(url, {
    params: { page, limit: 10, search: search || undefined, status: status || undefined },
  });
  return response.data.data;
}
export async function getRequest(id: string) {
  return (await httpClient.get<Envelope<AdminTicket>>(itemUrl(id))).data.data;
}
export async function getHistory(id: string, page: number) {
  return (await httpClient.get<Envelope<Page<HistoryEntry>>>(itemUrl(id) + "/history", {
    params: { page, limit: 5 },
  })).data.data;
}
export async function updateRequest(id: string, body: {
  expectedCompletionDate?: string | null;
  version: number; quoteAmount?: number; status?: Exclude<Status, "COMPLETED">; consultationContent?: string;
}) {
  return (await httpClient.patch<Envelope<AdminTicket>>(itemUrl(id), body)).data.data;
}
export async function linkOrder(id: string, version: number, kiotOrderCode: string, key: string) {
  const response = await httpClient.post<Envelope<AdminTicket>>(itemUrl(id) + "/kiot-order-links",
    { version, kiotOrderCode }, { headers: { "Idempotency-Key": key } });
  return response.data.data;
}
