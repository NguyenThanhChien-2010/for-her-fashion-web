ALTER TABLE `notification_templates`
  ADD COLUMN `name` VARCHAR(150) NOT NULL DEFAULT '' AFTER `code`;

CREATE INDEX `notification_template_versions_createdBy_idx`
  ON `notification_template_versions`(`createdBy`);

ALTER TABLE `notification_template_versions`
  ADD CONSTRAINT `notification_template_versions_createdBy_fkey`
  FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
