import { useSyncExternalStore } from "react";
import { getAccessToken, getAuthAccount, subscribeAuthSession } from "@/features/auth/model/auth.session";

function customerId() {
  const account = getAuthAccount();
  return getAccessToken() && account?.role === "CUSTOMER" ? account.id : null;
}

export function useCustomerId() {
  return useSyncExternalStore(subscribeAuthSession, customerId);
}
