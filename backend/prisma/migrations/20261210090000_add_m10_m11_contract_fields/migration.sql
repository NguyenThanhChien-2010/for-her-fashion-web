ALTER TABLE `reviews`
  ADD COLUMN `moderationReason` TEXT NULL AFTER `content`;

ALTER TABLE `return_request_items`
  ADD COLUMN `inspectionNote` TEXT NULL AFTER `refundedNetAmount`;

ALTER TABLE `return_requests`
  MODIFY COLUMN `reason` TEXT NOT NULL,
  MODIFY COLUMN `adminNote` TEXT NULL;

ALTER TABLE `return_history`
  MODIFY COLUMN `note` TEXT NULL;

ALTER TABLE `return_receipts`
  MODIFY COLUMN `note` TEXT NULL;
