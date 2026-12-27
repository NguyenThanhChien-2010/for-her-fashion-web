import { httpClient } from "@/shared/api/httpClient";
import type { PublicPolicy } from "../types/membership-policy.types";

export async function fetchPolicy() {
  return (await httpClient.get<{ data: PublicPolicy }>("/membership-policy")).data.data;
}
