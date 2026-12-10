ALTER TABLE `orders`
  MODIFY COLUMN `paymentMethod` ENUM('COD', 'MOMO', 'VNPAY') NOT NULL;

ALTER TABLE `payments`
  MODIFY COLUMN `method` ENUM('COD', 'MOMO', 'VNPAY') NOT NULL,
  ADD COLUMN `vnpTxnRef` VARCHAR(100) NULL AFTER `momoTransId`,
  ADD COLUMN `vnpTransactionNo` VARCHAR(64) NULL AFTER `vnpTxnRef`,
  ADD UNIQUE INDEX `payments_vnpTxnRef_key` (`vnpTxnRef`);
