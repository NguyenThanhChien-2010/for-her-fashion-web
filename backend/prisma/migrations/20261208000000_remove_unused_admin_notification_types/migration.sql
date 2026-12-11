-- M13 no longer exposes refund or return-request notifications.
DELETE FROM `admin_notifications`
WHERE `type` IN ('REFUND_FAILED', 'RETURN_REQUESTED');

ALTER TABLE `admin_notifications`
  MODIFY `type` ENUM(
    'ORDER_CREATED',
    'ORDER_CANCELLED',
    'PAYMENT_FAILED',
    'TAILORING_REQUESTED',
    'LOW_STOCK',
    'OUT_OF_STOCK',
    'KIOTVIET_SYNC_FAILED',
    'EMAIL_DELIVERY_FAILED'
  ) NOT NULL;
