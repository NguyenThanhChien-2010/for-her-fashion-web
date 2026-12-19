import { httpClient } from "@/shared/api/httpClient";

export interface CareerInput {
  title: string;
  note: string;
  phone: string;
  sortOrder: number;
  isActive: boolean;
  sections: { title: string; items: string[] }[];
}

export interface Career extends CareerInput {
  id: number;
  updatedAt: string;
}

export async function fetchCareers(admin = false) {
  const response = await httpClient.get<{ data: Career[] }>(
    admin ? "/admin/careers" : "/careers",
  );
  return response.data.data;
}

export function displayPhone(phone: string) {
  return phone.replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3");
}

export type CareerChange =
  | { action: "create"; input: CareerInput }
  | { action: "edit"; id: number; input: CareerInput }
  | { action: "visibility"; id: number; input: Pick<CareerInput, "isActive"> }
  | { action: "delete"; id: number };

export async function changeCareer(change: CareerChange) {
  if (change.action === "create")
    await httpClient.post("/admin/careers", change.input);
  else if (change.action === "delete")
    await httpClient.delete(`/admin/careers/${change.id}`);
  else await httpClient.patch(`/admin/careers/${change.id}`, change.input);
}
