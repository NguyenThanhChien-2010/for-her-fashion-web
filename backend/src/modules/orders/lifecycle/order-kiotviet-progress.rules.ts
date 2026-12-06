import type { LifecyclePersistenceResult } from './order-lifecycle-persistence.service';

const processingRank = new Map([
  ['AWAITING_CONFIRMATION', 0],
  ['CONFIRMED', 1],
  ['PREPARING', 2],
  ['SHIPPING', 3],
  ['DELIVERED', 4],
]);

export function kiotVietProgressSteps(from: string, to: string): number {
  const fromRank = processingRank.get(from);
  const toRank = processingRank.get(to);
  return fromRank === undefined || toRank === undefined ? 0 : toRank - fromRank;
}

export function kiotVietProgressDeliveryStatus(to: string) {
  if (to === 'DELIVERED') return 'DELIVERED';
  if (to === 'SHIPPING') return 'IN_TRANSIT';
  return 'NOT_SHIPPED';
}

export function isKiotVietProgress(
  result: Readonly<LifecyclePersistenceResult>,
): boolean {
  const steps = kiotVietProgressSteps(result.fromStatus, result.toStatus);
  return (
    result.historySource === 'KIOTVIET' &&
    result.requiresReturnReconciliation === false &&
    result.deliveryStatus === kiotVietProgressDeliveryStatus(result.toStatus) &&
    steps > 0 &&
    (steps === 1
      ? result.reason === null
      : typeof result.reason === 'string' && result.reason.trim().length > 0)
  );
}
