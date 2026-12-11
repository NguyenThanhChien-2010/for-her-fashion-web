-- Align the stored M12 statuses with the public API contract without losing
-- legacy DONE rows.
ALTER TABLE `tailoring_requests`
  MODIFY `status` ENUM('NEW', 'CONTACTED', 'QUOTED', 'DONE', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'NEW';

ALTER TABLE `tailoring_history`
  MODIFY `fromStatus` ENUM('NEW', 'CONTACTED', 'QUOTED', 'DONE', 'COMPLETED', 'CANCELLED') NULL,
  MODIFY `toStatus` ENUM('NEW', 'CONTACTED', 'QUOTED', 'DONE', 'COMPLETED', 'CANCELLED') NOT NULL;

UPDATE `tailoring_requests` SET `status` = 'COMPLETED' WHERE `status` = 'DONE';
UPDATE `tailoring_history` SET `fromStatus` = 'COMPLETED' WHERE `fromStatus` = 'DONE';
UPDATE `tailoring_history` SET `toStatus` = 'COMPLETED' WHERE `toStatus` = 'DONE';

ALTER TABLE `tailoring_requests`
  MODIFY `status` ENUM('NEW', 'CONTACTED', 'QUOTED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'NEW';

ALTER TABLE `tailoring_history`
  MODIFY `fromStatus` ENUM('NEW', 'CONTACTED', 'QUOTED', 'COMPLETED', 'CANCELLED') NULL,
  MODIFY `toStatus` ENUM('NEW', 'CONTACTED', 'QUOTED', 'COMPLETED', 'CANCELLED') NOT NULL,
  MODIFY `note` TEXT NULL;

CREATE UNIQUE INDEX `tailoring_requests_kiotOrderCode_key`
  ON `tailoring_requests`(`kiotOrderCode`);
