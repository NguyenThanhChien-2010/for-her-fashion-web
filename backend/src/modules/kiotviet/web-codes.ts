import { createHash } from "node:crypto";

export function webCustomerCode(userId: number): string {
  // Stable across retries and order sync. Keep the full ID after the four-digit prefix.
  const seed = createHash("sha256").update(`KHWEB:${userId}`).digest().readUInt32BE(0);
  const prefix = 1000 + (seed % 9000);
  return `KHWEB${prefix}${String(userId).padStart(2, "0")}`;
}

export function displayOrderCode(kiotCode?: string | null): string {
  return kiotCode?.trim() || "Chờ đồng bộ";
}
