-- M13: in-app notifications and per-user read state for ADMIN/STAFF.
CREATE TABLE `admin_notifications` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `type` ENUM('ORDER_CREATED', 'ORDER_CANCELLED', 'PAYMENT_FAILED', 'REFUND_FAILED', 'RETURN_REQUESTED', 'TAILORING_REQUESTED', 'LOW_STOCK', 'OUT_OF_STOCK', 'KIOTVIET_SYNC_FAILED', 'EMAIL_DELIVERY_FAILED') NOT NULL,
  `severity` ENUM('INFO', 'WARNING', 'ERROR') NOT NULL DEFAULT 'INFO',
  `title` VARCHAR(150) NOT NULL,
  `message` VARCHAR(500) NOT NULL,
  `refType` VARCHAR(40) NULL,
  `refId` VARCHAR(100) NULL,
  `actionUrl` VARCHAR(255) NULL,
  `metadata` JSON NULL,
  `dedupeKey` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `admin_notifications_dedupeKey_key`(`dedupeKey`),
  INDEX `admin_notifications_createdAt_idx`(`createdAt`),
  INDEX `admin_notifications_type_createdAt_idx`(`type`, `createdAt`),
  INDEX `admin_notifications_severity_createdAt_idx`(`severity`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `admin_notification_reads` (
  `notificationId` INTEGER NOT NULL,
  `userId` INTEGER NOT NULL,
  `readAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `admin_notification_reads_userId_readAt_idx`(`userId`, `readAt`),
  PRIMARY KEY (`notificationId`, `userId`),
  CONSTRAINT `admin_notification_reads_notificationId_fkey` FOREIGN KEY (`notificationId`) REFERENCES `admin_notifications`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `admin_notification_reads_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
