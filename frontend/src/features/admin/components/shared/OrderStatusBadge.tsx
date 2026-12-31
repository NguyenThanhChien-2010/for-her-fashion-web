import { orderStatuses } from "@/shared/lib/orderLabels";

export function OrderStatusBadge({ status }: Readonly<{ status: keyof typeof orderStatuses }>) {
  return (
    <span className="orders-badge" data-status={status}>
      {orderStatuses[status] ?? status}
    </span>
  );
}
