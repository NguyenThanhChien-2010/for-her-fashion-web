import type { Notice } from "../types/shared/notifications.types";

const destinations = {
  ORDER_CREATED: { path: "/admin/orders", query: "orders" },
  TAILORING_REQUESTED: { path: "/admin/tailoring-requests", query: "tailoring" },
};

export function noticeDestination({ type, actionUrl, refId }: Notice) {
  const { path, query } = destinations[type];
  const id = actionUrl?.startsWith(path + "/") ? actionUrl.slice(path.length + 1) : null;
  const validId = /^[1-9]\d*$/;
  const target = id && validId.test(id) ? id : refId;
  return { to: target && validId.test(target) ? path + "/" + target : path, query };
}
