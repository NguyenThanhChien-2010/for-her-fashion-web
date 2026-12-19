import { isAxiosError } from "axios";
import { httpClient } from "@/shared/api/httpClient";
import type { RequestData, Ticket } from "../model/tailoring.types";

export const ticketsPerPage = 5;
const endpoint = "/me/tailoring-requests";
type Envelope<T> = { data: T };

export type PaymentMethod = "MOMO" | "VNPAY";
export async function paymentMethods() {
  type Methods = Record<PaymentMethod, boolean> & { vnpayDemoUrl: string | null };
  return (await httpClient.get<Envelope<Methods>>(endpoint + "/payments/methods")).data.data;
}

export async function confirmDemoPayment(ticket: Ticket, plan: "DEPOSIT" | "FULL", key: string) {
  await httpClient.post(endpoint + "/" + ticket.id + "/vnpay-mock-confirm",
    { plan, version: ticket.version }, { headers: { "Idempotency-Key": key } });
}

export async function startPayment(ticket: Ticket, provider: PaymentMethod, plan: "DEPOSIT" | "FULL") {
  const response = await httpClient.post<Envelope<{ paymentUrl: string; amount: number }>>(
    endpoint + "/" + ticket.id + "/payment-attempts", { provider, plan, version: ticket.version },
    { headers: { "Idempotency-Key": crypto.randomUUID() } },
  );
  return response.data.data;
}

export async function listTickets(page: number) {
  type List = { items: Ticket[]; pagination: { total: number } };
  const response = await httpClient.get<Envelope<List>>(endpoint, { params: { page, limit: ticketsPerPage } });
  return response.data.data;
}

export async function uploadReferenceImage(file: File) {
  const body = new FormData();
  body.append("purpose", "TAILORING_REFERENCE");
  body.append("file", file);
  const response = await httpClient.post<Envelope<{ id: string }>>("/uploads", body);
  return response.data.data.id;
}

export async function submitTicket(data: RequestData, key: string) {
  const response = await httpClient.post<Envelope<Ticket>>(endpoint, data, {
    headers: { "Idempotency-Key": key },
  });
  return response.data.data;
}

export function tailoringErrorMessage(error: unknown) {
  if (isAxiosError(error)) {
    if (error.response?.status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    const message = error.response?.data?.error?.message ?? error.response?.data?.message;
    if (typeof message === "string") return message;
  }
  return "Không thể kết nối với For Her. Vui lòng thử lại.";
}
