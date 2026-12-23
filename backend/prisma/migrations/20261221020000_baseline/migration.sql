-- 20261128000000_baseline
-- CreateTable
CREATE TABLE `users` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `fullName` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `role` ENUM('CUSTOMER', 'STAFF', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER',
    `status` ENUM('ACTIVE', 'LOCKED') NOT NULL DEFAULT 'ACTIVE',
    `emailVerifiedAt` DATETIME(3) NULL,
    `lockedReason` VARCHAR(255) NULL,
    `createdBy` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    UNIQUE INDEX `users_phone_key`(`phone`),
    INDEX `users_role_status_idx`(`role`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_addresses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `recipientName` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `addressLine` VARCHAR(255) NOT NULL,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `user_addresses_userId_isDefault_idx`(`userId`, `isDefault`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `auth_tokens` (
    `revokedAt` DATETIME(3) NULL,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `type` ENUM('VERIFY_EMAIL', 'RESET_PASSWORD') NOT NULL,
    `tokenHash` VARCHAR(128) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `auth_tokens_tokenHash_key`(`tokenHash`),
    INDEX `auth_tokens_userId_type_idx`(`userId`, `type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `categories` (
    `sizeChartId` INTEGER NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `parentId` INTEGER NULL,
    `name` VARCHAR(150) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `categories_slug_key`(`slug`),
    INDEX `categories_parentId_idx`(`parentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `color_groups` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(60) NOT NULL,

    UNIQUE INDEX `color_groups_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `colors` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `groupId` INTEGER NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `hex` VARCHAR(7) NULL,
    `skuSuffix` VARCHAR(10) NOT NULL,

    UNIQUE INDEX `colors_name_key`(`name`),
    UNIQUE INDEX `colors_skuSuffix_key`(`skuSuffix`),
    INDEX `colors_groupId_idx`(`groupId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `products` (
    `sizeChartId` INTEGER NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `categoryId` INTEGER NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `slug` VARCHAR(255) NOT NULL,
    `baseCode` VARCHAR(40) NOT NULL,
    `description` TEXT NULL,
    `price` DECIMAL(12, 0) NOT NULL,
    `status` ENUM('DRAFT', 'ACTIVE', 'HIDDEN', 'DISCONTINUED') NOT NULL DEFAULT 'DRAFT',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `products_slug_key`(`slug`),
    UNIQUE INDEX `products_baseCode_key`(`baseCode`),
    INDEX `products_categoryId_status_idx`(`categoryId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_variants` (
    `kiotvietVariantId` VARCHAR(64) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `productId` INTEGER NOT NULL,
    `colorId` INTEGER NOT NULL,
    `sizeCode` VARCHAR(10) NOT NULL,
    `sku` VARCHAR(80) NOT NULL,
    `price` DECIMAL(12, 0) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `colorDisplayLabel` VARCHAR(100) NULL,
    `sizeDisplayLabel` VARCHAR(100) NULL,

    UNIQUE INDEX `product_variants_kiotvietVariantId_key`(`kiotvietVariantId`),
    UNIQUE INDEX `product_variants_sku_key`(`sku`),
    UNIQUE INDEX `product_variants_productId_colorId_sizeCode_key`(`productId`, `colorId`, `sizeCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_images` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `productId` INTEGER NOT NULL,
    `colorId` INTEGER NULL,
    `fileId` INTEGER NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `product_images_productId_sortOrder_idx`(`productId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `size_chart_rows` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `chartId` INTEGER NOT NULL,
    `sizeCode` VARCHAR(10) NOT NULL,
    `measurements` JSON NOT NULL,

    UNIQUE INDEX `size_chart_rows_chartId_sizeCode_key`(`chartId`, `sizeCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventories` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `sourceQuantity` INTEGER NULL,
    `lastConfirmedAt` DATETIME(3) NULL,
    `sourceVersion` VARCHAR(100) NULL,
    `syncStatus` ENUM('PENDING', 'CONFIRMED', 'NEEDS_RECONCILIATION') NOT NULL DEFAULT 'PENDING',
    `variantId` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`variantId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_movements` (
    `operationKey` VARCHAR(191) NOT NULL,
    `sourceDocumentId` VARCHAR(100) NULL,
    `inventoryVersion` INTEGER NOT NULL,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `variantId` INTEGER NOT NULL,
    `delta` INTEGER NOT NULL,
    `reason` ENUM('ORDER_CREATED', 'ORDER_CANCELLED', 'PAYMENT_EXPIRED', 'RETURN_RECEIVED', 'ADMIN_ADJUST') NOT NULL,
    `refType` VARCHAR(30) NULL,
    `refId` INTEGER NULL,
    `note` VARCHAR(255) NULL,
    `createdBy` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `inventory_movements_operationKey_key`(`operationKey`),
    INDEX `inventory_movements_variantId_createdAt_idx`(`variantId`, `createdAt`),
    INDEX `inventory_movements_refType_refId_idx`(`refType`, `refId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `carts` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `carts_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cart_items` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cartId` INTEGER NOT NULL,
    `variantId` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `selected` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `cart_items_cartId_variantId_key`(`cartId`, `variantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `buy_now_sessions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `variantId` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `buy_now_sessions_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wishlist_items` (
    `userId` INTEGER NOT NULL,
    `productId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`userId`, `productId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vouchers` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(40) NOT NULL,
    `discountType` ENUM('PERCENT', 'FIXED') NOT NULL,
    `discountValue` DECIMAL(12, 2) NOT NULL,
    `maxDiscount` DECIMAL(12, 0) NULL,
    `minOrderAmount` DECIMAL(12, 0) NOT NULL DEFAULT 0,
    `startsAt` DATETIME(3) NOT NULL,
    `endsAt` DATETIME(3) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `vouchers_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `orders` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `deliveryStatus` ENUM('NOT_SHIPPED', 'IN_TRANSIT', 'FAILED', 'RETURNING', 'DELIVERED', 'RETURNED') NOT NULL DEFAULT 'NOT_SHIPPED',
    `paymentExpiresAt` DATETIME(3) NULL,
    `deliveredAt` DATETIME(3) NULL,
    `deliveryUnsuccessfulAt` DATETIME(3) NULL,
    `promotionType` ENUM('NONE', 'VOUCHER', 'MEMBER', 'BIRTHDAY') NOT NULL DEFAULT 'NONE',
    `promotionPercent` DECIMAL(5, 2) NULL,
    `membershipTierName` VARCHAR(60) NULL,
    `membershipPolicyVersion` INTEGER NULL,
    `checkoutQuoteId` INTEGER NULL,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `userId` INTEGER NOT NULL,
    `status` VARCHAR(40) NOT NULL,
    `paymentMethod` ENUM('COD', 'MOMO') NOT NULL,
    `paymentStatus` ENUM('UNPAID', 'PAID', 'NEEDS_RECONCILIATION') NOT NULL DEFAULT 'UNPAID',
    `subtotal` DECIMAL(12, 0) NOT NULL,
    `shippingFee` DECIMAL(12, 0) NOT NULL DEFAULT 30000,
    `discountAmount` DECIMAL(12, 0) NOT NULL DEFAULT 0,
    `total` DECIMAL(12, 0) NOT NULL,
    `voucherId` INTEGER NULL,
    `voucherCode` VARCHAR(40) NULL,
    `shipName` VARCHAR(150) NOT NULL,
    `shipPhone` VARCHAR(20) NOT NULL,
    `shipEmail` VARCHAR(191) NOT NULL,
    `shipAddress` VARCHAR(255) NOT NULL,
    `shipWard` VARCHAR(100) NULL,
    `shipDistrict` VARCHAR(100) NULL,
    `shipProvince` VARCHAR(100) NOT NULL,
    `shipPostalCode` VARCHAR(10) NULL,
    `note` VARCHAR(500) NULL,
    `cancelReason` VARCHAR(255) NULL,
    `idempotencyKey` VARCHAR(128) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `orders_checkoutQuoteId_key`(`checkoutQuoteId`),
    UNIQUE INDEX `orders_code_key`(`code`),
    INDEX `orders_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `orders_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `orders_paymentMethod_paymentStatus_idx`(`paymentMethod`, `paymentStatus`),
    UNIQUE INDEX `orders_userId_idempotencyKey_key`(`userId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_items` (
    `discountAmount` DECIMAL(12, 0) NOT NULL DEFAULT 0,
    `netAmount` DECIMAL(12, 0) NOT NULL,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `variantId` INTEGER NOT NULL,
    `productName` VARCHAR(255) NOT NULL,
    `sku` VARCHAR(80) NOT NULL,
    `colorName` VARCHAR(60) NOT NULL,
    `sizeCode` VARCHAR(10) NOT NULL,
    `unitPrice` DECIMAL(12, 0) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `lineTotal` DECIMAL(12, 0) NOT NULL,

    INDEX `order_items_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_status_history` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `fromStatus` VARCHAR(40) NULL,
    `toStatus` VARCHAR(40) NOT NULL,
    `source` ENUM('CUSTOMER', 'ADMIN', 'KIOTVIET', 'SYSTEM') NOT NULL,
    `actorId` INTEGER NULL,
    `note` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `order_status_history_orderId_createdAt_idx`(`orderId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payments` (
    `refundedAmount` DECIMAL(12, 0) NOT NULL DEFAULT 0,
    `reservedRefundAmount` DECIMAL(12, 0) NOT NULL DEFAULT 0,
    `provider` VARCHAR(30) NOT NULL,
    `providerTransactionKey` VARCHAR(191) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `method` ENUM('COD', 'MOMO') NOT NULL,
    `status` ENUM('PENDING', 'SUCCEEDED', 'FAILED', 'EXPIRED', 'UNKNOWN') NOT NULL DEFAULT 'PENDING',
    `amount` DECIMAL(12, 0) NOT NULL,
    `momoOrderId` VARCHAR(64) NULL,
    `momoRequestId` VARCHAR(64) NULL,
    `momoTransId` VARCHAR(64) NULL,
    `payUrl` VARCHAR(500) NULL,
    `expiresAt` DATETIME(3) NULL,
    `paidAt` DATETIME(3) NULL,
    `rawResponse` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payments_providerTransactionKey_key`(`providerTransactionKey`),
    UNIQUE INDEX `payments_momoOrderId_key`(`momoOrderId`),
    INDEX `payments_orderId_idx`(`orderId`),
    INDEX `payments_status_expiresAt_idx`(`status`, `expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_reconciliations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reconDate` DATE NOT NULL,
    `expectedCount` INTEGER NOT NULL,
    `expectedTotal` DECIMAL(14, 0) NOT NULL,
    `actualCount` INTEGER NOT NULL,
    `actualTotal` DECIMAL(14, 0) NOT NULL,
    `status` ENUM('MATCHED', 'MISMATCHED') NOT NULL,
    `detail` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `payment_reconciliations_reconDate_key`(`reconDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kiotviet_order_links` (
    `orderId` INTEGER NOT NULL,
    `kiotvietOrderId` VARCHAR(64) NULL,
    `kiotvietCode` VARCHAR(64) NULL,
    `lastKvStatus` VARCHAR(40) NULL,
    `lastSyncedAt` DATETIME(3) NULL,

    UNIQUE INDEX `kiotviet_order_links_kiotvietOrderId_key`(`kiotvietOrderId`),
    PRIMARY KEY (`orderId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kiotviet_status_mappings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `kiotvietStatus` VARCHAR(40) NOT NULL,
    `orderStatus` VARCHAR(40) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `kiotviet_status_mappings_kiotvietStatus_key`(`kiotvietStatus`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sync_outbox` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `type` ENUM('PUSH_ORDER', 'SYNC_STATUS', 'SYNC_INVENTORY', 'SYNC_PAYMENT', 'SYNC_RETURN', 'SYNC_CUSTOMER', 'SYNC_INVOICE') NOT NULL,
    `payload` JSON NOT NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'DONE', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `nextRetryAt` DATETIME(3) NULL,
    `lastError` VARCHAR(500) NULL,
    `idempotencyKey` VARCHAR(100) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `sync_outbox_idempotencyKey_key`(`idempotencyKey`),
    INDEX `sync_outbox_status_nextRetryAt_idx`(`status`, `nextRetryAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sync_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NULL,
    `direction` ENUM('OUTBOUND', 'INBOUND') NOT NULL,
    `endpoint` VARCHAR(150) NULL,
    `request` JSON NULL,
    `response` JSON NULL,
    `httpStatus` INTEGER NULL,
    `success` BOOLEAN NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `sync_logs_orderId_createdAt_idx`(`orderId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `membership_tiers` (
    `regularDiscountPercent` DECIMAL(5, 2) NOT NULL,
    `birthdayDiscountPercent` DECIMAL(5, 2) NOT NULL,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(60) NOT NULL,
    `minSpent` DECIMAL(14, 0) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `membership_tiers_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `member_profiles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `verifiedPhone` VARCHAR(20) NULL,
    `sourceCustomerId` VARCHAR(100) NULL,
    `dateOfBirth` DATE NULL,
    `dateOfBirthVerifiedAt` DATETIME(3) NULL,
    `sourceSyncStatus` ENUM('PENDING', 'CONFIRMED', 'NEEDS_RECONCILIATION') NOT NULL DEFAULT 'PENDING',
    `sourceLastSyncedAt` DATETIME(3) NULL,
    `accumulatedTierId` INTEGER NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `userId` INTEGER NULL,
    `tierId` INTEGER NULL,
    `totalSpent` DECIMAL(14, 0) NOT NULL DEFAULT 0,
    `points` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `member_profiles_verifiedPhone_key`(`verifiedPhone`),
    UNIQUE INDEX `member_profiles_sourceCustomerId_key`(`sourceCustomerId`),
    UNIQUE INDEX `member_profiles_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_entries` (
    `memberProfileId` INTEGER NOT NULL,
    `sourceSystem` VARCHAR(30) NOT NULL,
    `sourceEventKey` VARCHAR(191) NOT NULL,
    `sourceInvoiceId` VARCHAR(100) NULL,
    `sourceChannel` VARCHAR(30) NOT NULL,
    `occurredAt` DATETIME(3) NOT NULL,
    `returnReceiptId` INTEGER NULL,
    `tierBefore` VARCHAR(60) NULL,
    `tierAfter` VARCHAR(60) NULL,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NULL,
    `orderId` INTEGER NULL,
    `type` ENUM('EARN', 'REVERSE', 'ADJUST') NOT NULL,
    `spentDelta` DECIMAL(14, 0) NOT NULL,
    `pointsDelta` INTEGER NOT NULL,
    `balanceSpent` DECIMAL(14, 0) NOT NULL,
    `balancePoints` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `loyalty_entries_userId_createdAt_idx`(`userId`, `createdAt`),
    UNIQUE INDEX `loyalty_entries_sourceSystem_sourceEventKey_key`(`sourceSystem`, `sourceEventKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reviews` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `productId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `orderItemId` INTEGER NOT NULL,
    `rating` TINYINT NOT NULL,
    `content` TEXT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'HIDDEN') NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `reviews_orderItemId_key`(`orderItemId`),
    INDEX `reviews_productId_status_idx`(`productId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `review_images` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `reviewId` INTEGER NOT NULL,
    `fileId` INTEGER NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `review_images_reviewId_idx`(`reviewId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_rating_stats` (
    `productId` INTEGER NOT NULL,
    `avgRating` DECIMAL(3, 2) NOT NULL DEFAULT 0,
    `reviewCount` INTEGER NOT NULL DEFAULT 0,
    `star1` INTEGER NOT NULL DEFAULT 0,
    `star2` INTEGER NOT NULL DEFAULT 0,
    `star3` INTEGER NOT NULL DEFAULT 0,
    `star4` INTEGER NOT NULL DEFAULT 0,
    `star5` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`productId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_requests` (
    `activeSlot` INTEGER NULL DEFAULT 1,
    `requestType` ENUM('REFUND', 'EXCHANGE') NOT NULL DEFAULT 'REFUND',
    `kiotReturnDocumentId` VARCHAR(100) NULL,
    `replacementKiotOrderId` VARCHAR(100) NULL,
    `completedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `orderId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `status` ENUM('REQUESTED', 'APPROVED', 'REJECTED', 'RECEIVED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'REQUESTED',
    `reason` VARCHAR(500) NOT NULL,
    `adminNote` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `return_requests_code_key`(`code`),
    INDEX `return_requests_orderId_idx`(`orderId`),
    INDEX `return_requests_status_createdAt_idx`(`status`, `createdAt`),
    UNIQUE INDEX `return_requests_orderId_activeSlot_key`(`orderId`, `activeSlot`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_request_items` (
    `approvedQuantity` INTEGER NOT NULL DEFAULT 0,
    `receivedQuantity` INTEGER NOT NULL DEFAULT 0,
    `acceptedQuantity` INTEGER NOT NULL DEFAULT 0,
    `resalableQuantity` INTEGER NOT NULL DEFAULT 0,
    `reservedQuantity` INTEGER NOT NULL DEFAULT 0,
    `refundedNetAmount` DECIMAL(12, 0) NOT NULL DEFAULT 0,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `requestId` INTEGER NOT NULL,
    `orderItemId` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,

    INDEX `return_request_items_orderItemId_idx`(`orderItemId`),
    UNIQUE INDEX `return_request_items_requestId_orderItemId_key`(`requestId`, `orderItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_request_images` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `requestId` INTEGER NOT NULL,
    `fileId` INTEGER NOT NULL,

    INDEX `return_request_images_requestId_idx`(`requestId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_history` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `requestId` INTEGER NOT NULL,
    `fromStatus` ENUM('REQUESTED', 'APPROVED', 'REJECTED', 'RECEIVED', 'COMPLETED', 'CANCELLED') NULL,
    `toStatus` ENUM('REQUESTED', 'APPROVED', 'REJECTED', 'RECEIVED', 'COMPLETED', 'CANCELLED') NOT NULL,
    `actorId` INTEGER NULL,
    `note` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `return_history_requestId_createdAt_idx`(`requestId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tailoring_requests` (
    `garmentType` VARCHAR(150) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `kiotOrderId` VARCHAR(100) NULL,
    `kiotOrderCode` VARCHAR(100) NULL,
    `kiotLinkVerifiedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `userId` INTEGER NOT NULL,
    `status` ENUM('NEW', 'CONTACTED', 'QUOTED', 'DONE', 'CANCELLED') NOT NULL DEFAULT 'NEW',
    `fullName` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `email` VARCHAR(191) NULL,
    `description` TEXT NOT NULL,
    `details` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `tailoring_requests_code_key`(`code`),
    INDEX `tailoring_requests_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tailoring_history` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `requestId` INTEGER NOT NULL,
    `fromStatus` ENUM('NEW', 'CONTACTED', 'QUOTED', 'DONE', 'CANCELLED') NULL,
    `toStatus` ENUM('NEW', 'CONTACTED', 'QUOTED', 'DONE', 'CANCELLED') NOT NULL,
    `actorId` INTEGER NULL,
    `note` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `tailoring_history_requestId_createdAt_idx`(`requestId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notification_templates` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(60) NOT NULL,
    `subject` VARCHAR(255) NOT NULL,
    `body` TEXT NOT NULL,
    `variables` JSON NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `notification_templates_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notification_logs` (
    `subjectSnapshot` VARCHAR(255) NOT NULL,
    `bodySnapshot` TEXT NOT NULL,
    `templateVersion` INTEGER NULL,
    `queuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `attemptedAt` DATETIME(3) NULL,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `templateId` INTEGER NULL,
    `event` VARCHAR(60) NOT NULL,
    `toEmail` VARCHAR(191) NOT NULL,
    `userId` INTEGER NULL,
    `refType` VARCHAR(30) NULL,
    `refId` INTEGER NULL,
    `status` ENUM('SENT', 'FAILED') NOT NULL,
    `error` VARCHAR(500) NULL,
    `sentAt` DATETIME(3) NULL,

    INDEX `notification_logs_refType_refId_idx`(`refType`, `refId`),
    INDEX `notification_logs_status_sentAt_idx`(`status`, `sentAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `files` (
    `purpose` VARCHAR(40) NOT NULL,
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `storageKey` VARCHAR(255) NOT NULL,
    `originalName` VARCHAR(255) NOT NULL,
    `mimeType` VARCHAR(100) NOT NULL,
    `sizeBytes` INTEGER NOT NULL,
    `uploadedBy` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `files_storageKey_key`(`storageKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `actorId` INTEGER NULL,
    `action` VARCHAR(80) NOT NULL,
    `entityType` VARCHAR(60) NOT NULL,
    `entityId` VARCHAR(60) NULL,
    `before` JSON NULL,
    `after` JSON NULL,
    `ip` VARCHAR(45) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_entityType_entityId_idx`(`entityType`, `entityId`),
    INDEX `audit_logs_actorId_createdAt_idx`(`actorId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `system_configs` (
    `version` INTEGER NOT NULL DEFAULT 1,
    `key` VARCHAR(100) NOT NULL,
    `value` JSON NOT NULL,
    `updatedBy` INTEGER NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `idempotency_keys` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(128) NOT NULL,
    `subjectKey` VARCHAR(100) NOT NULL,
    `state` VARCHAR(30) NOT NULL DEFAULT 'PROCESSING',
    `resourceId` VARCHAR(100) NULL,
    `scope` VARCHAR(191) NOT NULL,
    `requestHash` VARCHAR(64) NULL,
    `response` JSON NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idempotency_keys_expiresAt_idx`(`expiresAt`),
    UNIQUE INDEX `idempotency_keys_subjectKey_scope_key_key`(`subjectKey`, `scope`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event_outbox` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `eventType` VARCHAR(60) NOT NULL,
    `aggregateType` VARCHAR(40) NOT NULL,
    `aggregateId` VARCHAR(40) NOT NULL,
    `payload` JSON NOT NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'DONE', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `processedAt` DATETIME(3) NULL,

    INDEX `event_outbox_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `auth_sessions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `refreshTokenHash` VARCHAR(128) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `rotatedAt` DATETIME(3) NULL,

    UNIQUE INDEX `auth_sessions_refreshTokenHash_key`(`refreshTokenHash`),
    INDEX `auth_sessions_userId_revokedAt_idx`(`userId`, `revokedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sizes` (
    `code` VARCHAR(10) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `skuSuffix` VARCHAR(10) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `sizes_skuSuffix_key`(`skuSuffix`),
    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `size_charts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(150) NOT NULL,
    `unit` VARCHAR(10) NOT NULL DEFAULT 'cm',
    `instructions` TEXT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pending_inventory_effects` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `variantId` INTEGER NOT NULL,
    `orderId` INTEGER NULL,
    `operationKey` VARCHAR(191) NOT NULL,
    `delta` INTEGER NOT NULL,
    `sourceDocumentId` VARCHAR(100) NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'NEEDS_RECONCILIATION') NOT NULL DEFAULT 'PENDING',
    `sourceAcknowledgedAt` DATETIME(3) NULL,
    `releasedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `pending_inventory_effects_operationKey_key`(`operationKey`),
    INDEX `pending_inventory_effects_variantId_status_idx`(`variantId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_adjustments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `variantId` INTEGER NOT NULL,
    `expectedVersion` INTEGER NOT NULL,
    `requestedQuantity` INTEGER NOT NULL,
    `reason` VARCHAR(2000) NOT NULL,
    `actorId` INTEGER NOT NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'NEEDS_RECONCILIATION') NOT NULL DEFAULT 'PENDING',
    `operationKey` VARCHAR(191) NOT NULL,
    `sourceDocumentId` VARCHAR(100) NULL,
    `sourceVersion` VARCHAR(100) NULL,
    `resultQuantity` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `confirmedAt` DATETIME(3) NULL,

    UNIQUE INDEX `inventory_adjustments_operationKey_key`(`operationKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_summaries` (
    `orderId` INTEGER NOT NULL,
    `status` ENUM('UNPAID', 'PAID', 'NEEDS_RECONCILIATION') NOT NULL DEFAULT 'UNPAID',
    `paidAmount` DECIMAL(14, 0) NOT NULL DEFAULT 0,
    `refundedAmount` DECIMAL(14, 0) NOT NULL DEFAULT 0,
    `reservedRefundAmount` DECIMAL(14, 0) NOT NULL DEFAULT 0,
    `version` INTEGER NOT NULL DEFAULT 1,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`orderId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refunds` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `paymentId` INTEGER NOT NULL,
    `returnRequestId` INTEGER NULL,
    `basisType` ENUM('CANCELLATION', 'RETURN', 'OVERPAYMENT') NOT NULL,
    `basisKey` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(12, 0) NOT NULL,
    `reservedAmount` DECIMAL(12, 0) NOT NULL DEFAULT 0,
    `status` ENUM('PENDING_APPROVAL', 'APPROVED', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'REJECTED', 'NEEDS_RECONCILIATION') NOT NULL DEFAULT 'PENDING_APPROVAL',
    `reason` VARCHAR(500) NOT NULL,
    `requestedBy` INTEGER NULL,
    `approvedBy` INTEGER NULL,
    `approvedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `refunds_basisKey_key`(`basisKey`),
    INDEX `refunds_paymentId_status_idx`(`paymentId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refund_attempts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `refundId` INTEGER NOT NULL,
    `attemptNo` INTEGER NOT NULL,
    `momoRefundOrderId` VARCHAR(64) NULL,
    `momoRequestId` VARCHAR(64) NULL,
    `momoOriginalTransId` VARCHAR(64) NULL,
    `momoRefundTransId` VARCHAR(64) NULL,
    `status` ENUM('PENDING', 'SUCCEEDED', 'FAILED', 'EXPIRED', 'UNKNOWN') NOT NULL DEFAULT 'PENDING',
    `amount` DECIMAL(12, 0) NOT NULL,
    `requestSnapshot` JSON NULL,
    `sentAt` DATETIME(3) NULL,
    `lastCheckedAt` DATETIME(3) NULL,
    `resultCode` VARCHAR(60) NULL,
    `rawResponse` JSON NULL,
    `evidenceFileId` INTEGER NULL,
    `manualConfirmedBy` INTEGER NULL,
    `manualConfirmedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `refund_attempts_momoRefundOrderId_key`(`momoRefundOrderId`),
    UNIQUE INDEX `refund_attempts_momoRequestId_key`(`momoRequestId`),
    UNIQUE INDEX `refund_attempts_refundId_attemptNo_key`(`refundId`, `attemptNo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refund_history` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `refundId` INTEGER NOT NULL,
    `attemptId` INTEGER NULL,
    `action` VARCHAR(60) NOT NULL,
    `actorId` INTEGER NULL,
    `detail` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `refund_history_refundId_createdAt_idx`(`refundId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_reconciliation_cases` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `paymentId` INTEGER NOT NULL,
    `caseKey` VARCHAR(191) NOT NULL,
    `reason` VARCHAR(500) NOT NULL,
    `status` ENUM('OPEN', 'RESOLVED') NOT NULL DEFAULT 'OPEN',
    `resolution` TEXT NULL,
    `resolvedBy` INTEGER NULL,
    `resolvedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `payment_reconciliation_cases_caseKey_key`(`caseKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `membership_policies` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `version` INTEGER NOT NULL,
    `effectiveFrom` DATETIME(3) NOT NULL,
    `birthdayDaysBefore` INTEGER NOT NULL DEFAULT 15,
    `birthdayDaysAfter` INTEGER NOT NULL DEFAULT 15,
    `unrankedBirthdayThreshold` DECIMAL(14, 0) NOT NULL DEFAULT 3000000,
    `unrankedBirthdayPercent` DECIMAL(5, 2) NOT NULL DEFAULT 10,
    `tierRules` JSON NOT NULL,
    `createdBy` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `membership_policies_version_key`(`version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `birthday_usages` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `profileId` INTEGER NOT NULL,
    `birthdayYear` INTEGER NOT NULL,
    `orderId` INTEGER NULL,
    `sourceInvoiceId` VARCHAR(100) NULL,
    `status` ENUM('HELD', 'USED', 'RELEASED', 'PENDING_VERIFICATION') NOT NULL DEFAULT 'HELD',
    `activeSlot` INTEGER NULL DEFAULT 1,
    `heldAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `usedAt` DATETIME(3) NULL,
    `releasedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `birthday_usages_orderId_key`(`orderId`),
    UNIQUE INDEX `birthday_usages_profileId_birthdayYear_activeSlot_key`(`profileId`, `birthdayYear`, `activeSlot`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_receipts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `requestId` INTEGER NOT NULL,
    `operationKey` VARCHAR(191) NOT NULL,
    `kiotDocumentId` VARCHAR(100) NULL,
    `receivedAt` DATETIME(3) NOT NULL,
    `actorId` INTEGER NOT NULL,
    `note` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `return_receipts_operationKey_key`(`operationKey`),
    INDEX `return_receipts_receivedAt_idx`(`receivedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `return_receipt_items` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `receiptId` INTEGER NOT NULL,
    `requestItemId` INTEGER NOT NULL,
    `receivedQuantity` INTEGER NOT NULL,
    `acceptedQuantity` INTEGER NOT NULL,
    `resalableQuantity` INTEGER NOT NULL,
    `netAmountDelta` DECIMAL(12, 0) NOT NULL,

    UNIQUE INDEX `return_receipt_items_receiptId_requestItemId_key`(`receiptId`, `requestItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `delivery_return_receipts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `sourceKey` VARCHAR(191) NOT NULL,
    `kiotDocumentId` VARCHAR(100) NOT NULL,
    `receivedAt` DATETIME(3) NOT NULL,
    `actorId` INTEGER NULL,

    UNIQUE INDEX `delivery_return_receipts_sourceKey_key`(`sourceKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `delivery_return_items` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `receiptId` INTEGER NOT NULL,
    `orderItemId` INTEGER NOT NULL,
    `receivedQuantity` INTEGER NOT NULL,
    `resalableQuantity` INTEGER NOT NULL,

    UNIQUE INDEX `delivery_return_items_receiptId_orderItemId_key`(`receiptId`, `orderItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `checkout_contexts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `source` VARCHAR(20) NOT NULL,
    `items` JSON NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `checkout_quotes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `contextId` INTEGER NOT NULL,
    `subtotal` DECIMAL(12, 0) NOT NULL,
    `discountAmount` DECIMAL(12, 0) NOT NULL,
    `shippingFee` DECIMAL(12, 0) NOT NULL,
    `totalAmount` DECIMAL(12, 0) NOT NULL,
    `promotionSnapshot` JSON NOT NULL,
    `itemsSnapshot` JSON NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `source_invoices` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `sourceSystem` VARCHAR(30) NOT NULL,
    `sourceInvoiceId` VARCHAR(100) NOT NULL,
    `sourceCustomerId` VARCHAR(100) NOT NULL,
    `channel` VARCHAR(30) NOT NULL,
    `memberProfileId` INTEGER NULL,
    `webOrderId` INTEGER NULL,
    `eligibleRevenue` DECIMAL(14, 0) NOT NULL,
    `occurredAt` DATETIME(3) NOT NULL,
    `sourceVersion` VARCHAR(100) NULL,
    `payload` JSON NULL,
    `verifiedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `source_invoices_memberProfileId_occurredAt_idx`(`memberProfileId`, `occurredAt`),
    UNIQUE INDEX `source_invoices_sourceSystem_sourceInvoiceId_key`(`sourceSystem`, `sourceInvoiceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notification_template_versions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `templateId` INTEGER NOT NULL,
    `version` INTEGER NOT NULL,
    `subject` VARCHAR(255) NOT NULL,
    `body` TEXT NOT NULL,
    `variables` JSON NULL,
    `createdBy` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `notification_template_versions_templateId_version_key`(`templateId`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_addresses` ADD CONSTRAINT `user_addresses_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `auth_tokens` ADD CONSTRAINT `auth_tokens_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `categories` ADD CONSTRAINT `categories_sizeChartId_fkey` FOREIGN KEY (`sizeChartId`) REFERENCES `size_charts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `categories` ADD CONSTRAINT `categories_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `colors` ADD CONSTRAINT `colors_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `color_groups`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `products` ADD CONSTRAINT `products_sizeChartId_fkey` FOREIGN KEY (`sizeChartId`) REFERENCES `size_charts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `products` ADD CONSTRAINT `products_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_variants` ADD CONSTRAINT `product_variants_sizeCode_fkey` FOREIGN KEY (`sizeCode`) REFERENCES `sizes`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_variants` ADD CONSTRAINT `product_variants_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_variants` ADD CONSTRAINT `product_variants_colorId_fkey` FOREIGN KEY (`colorId`) REFERENCES `colors`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_images` ADD CONSTRAINT `product_images_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_images` ADD CONSTRAINT `product_images_colorId_fkey` FOREIGN KEY (`colorId`) REFERENCES `colors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_images` ADD CONSTRAINT `product_images_fileId_fkey` FOREIGN KEY (`fileId`) REFERENCES `files`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `size_chart_rows` ADD CONSTRAINT `size_chart_rows_chartId_fkey` FOREIGN KEY (`chartId`) REFERENCES `size_charts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `size_chart_rows` ADD CONSTRAINT `size_chart_rows_sizeCode_fkey` FOREIGN KEY (`sizeCode`) REFERENCES `sizes`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventories` ADD CONSTRAINT `inventories_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `product_variants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_movements` ADD CONSTRAINT `inventory_movements_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `product_variants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `carts` ADD CONSTRAINT `carts_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cart_items` ADD CONSTRAINT `cart_items_cartId_fkey` FOREIGN KEY (`cartId`) REFERENCES `carts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cart_items` ADD CONSTRAINT `cart_items_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `product_variants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `buy_now_sessions` ADD CONSTRAINT `buy_now_sessions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `buy_now_sessions` ADD CONSTRAINT `buy_now_sessions_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `product_variants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wishlist_items` ADD CONSTRAINT `wishlist_items_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `wishlist_items` ADD CONSTRAINT `wishlist_items_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_checkoutQuoteId_fkey` FOREIGN KEY (`checkoutQuoteId`) REFERENCES `checkout_quotes`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_voucherId_fkey` FOREIGN KEY (`voucherId`) REFERENCES `vouchers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `product_variants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_status_history` ADD CONSTRAINT `order_status_history_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kiotviet_order_links` ADD CONSTRAINT `kiotviet_order_links_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sync_outbox` ADD CONSTRAINT `sync_outbox_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sync_logs` ADD CONSTRAINT `sync_logs_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `member_profiles` ADD CONSTRAINT `member_profiles_accumulatedTierId_fkey` FOREIGN KEY (`accumulatedTierId`) REFERENCES `membership_tiers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `member_profiles` ADD CONSTRAINT `member_profiles_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `member_profiles` ADD CONSTRAINT `member_profiles_tierId_fkey` FOREIGN KEY (`tierId`) REFERENCES `membership_tiers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_entries` ADD CONSTRAINT `loyalty_entries_memberProfileId_fkey` FOREIGN KEY (`memberProfileId`) REFERENCES `member_profiles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_entries` ADD CONSTRAINT `loyalty_entries_returnReceiptId_fkey` FOREIGN KEY (`returnReceiptId`) REFERENCES `return_receipts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_entries` ADD CONSTRAINT `loyalty_entries_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_entries` ADD CONSTRAINT `loyalty_entries_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_orderItemId_fkey` FOREIGN KEY (`orderItemId`) REFERENCES `order_items`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `review_images` ADD CONSTRAINT `review_images_reviewId_fkey` FOREIGN KEY (`reviewId`) REFERENCES `reviews`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `review_images` ADD CONSTRAINT `review_images_fileId_fkey` FOREIGN KEY (`fileId`) REFERENCES `files`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_rating_stats` ADD CONSTRAINT `product_rating_stats_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_requests` ADD CONSTRAINT `return_requests_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_requests` ADD CONSTRAINT `return_requests_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_request_items` ADD CONSTRAINT `return_request_items_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `return_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_request_items` ADD CONSTRAINT `return_request_items_orderItemId_fkey` FOREIGN KEY (`orderItemId`) REFERENCES `order_items`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_request_images` ADD CONSTRAINT `return_request_images_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `return_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_request_images` ADD CONSTRAINT `return_request_images_fileId_fkey` FOREIGN KEY (`fileId`) REFERENCES `files`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_history` ADD CONSTRAINT `return_history_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `return_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tailoring_requests` ADD CONSTRAINT `tailoring_requests_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tailoring_history` ADD CONSTRAINT `tailoring_history_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `tailoring_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification_logs` ADD CONSTRAINT `notification_logs_templateId_fkey` FOREIGN KEY (`templateId`) REFERENCES `notification_templates`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `auth_sessions` ADD CONSTRAINT `auth_sessions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pending_inventory_effects` ADD CONSTRAINT `pending_inventory_effects_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `product_variants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pending_inventory_effects` ADD CONSTRAINT `pending_inventory_effects_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_adjustments` ADD CONSTRAINT `inventory_adjustments_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `product_variants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_summaries` ADD CONSTRAINT `payment_summaries_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_returnRequestId_fkey` FOREIGN KEY (`returnRequestId`) REFERENCES `return_requests`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_attempts` ADD CONSTRAINT `refund_attempts_refundId_fkey` FOREIGN KEY (`refundId`) REFERENCES `refunds`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_attempts` ADD CONSTRAINT `refund_attempts_evidenceFileId_fkey` FOREIGN KEY (`evidenceFileId`) REFERENCES `files`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_history` ADD CONSTRAINT `refund_history_refundId_fkey` FOREIGN KEY (`refundId`) REFERENCES `refunds`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund_history` ADD CONSTRAINT `refund_history_attemptId_fkey` FOREIGN KEY (`attemptId`) REFERENCES `refund_attempts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_reconciliation_cases` ADD CONSTRAINT `payment_reconciliation_cases_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `birthday_usages` ADD CONSTRAINT `birthday_usages_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `member_profiles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `birthday_usages` ADD CONSTRAINT `birthday_usages_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_receipts` ADD CONSTRAINT `return_receipts_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `return_requests`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_receipt_items` ADD CONSTRAINT `return_receipt_items_receiptId_fkey` FOREIGN KEY (`receiptId`) REFERENCES `return_receipts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `return_receipt_items` ADD CONSTRAINT `return_receipt_items_requestItemId_fkey` FOREIGN KEY (`requestItemId`) REFERENCES `return_request_items`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `delivery_return_receipts` ADD CONSTRAINT `delivery_return_receipts_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `delivery_return_items` ADD CONSTRAINT `delivery_return_items_receiptId_fkey` FOREIGN KEY (`receiptId`) REFERENCES `delivery_return_receipts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `delivery_return_items` ADD CONSTRAINT `delivery_return_items_orderItemId_fkey` FOREIGN KEY (`orderItemId`) REFERENCES `order_items`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `checkout_contexts` ADD CONSTRAINT `checkout_contexts_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `checkout_quotes` ADD CONSTRAINT `checkout_quotes_contextId_fkey` FOREIGN KEY (`contextId`) REFERENCES `checkout_contexts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `source_invoices` ADD CONSTRAINT `source_invoices_memberProfileId_fkey` FOREIGN KEY (`memberProfileId`) REFERENCES `member_profiles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `source_invoices` ADD CONSTRAINT `source_invoices_webOrderId_fkey` FOREIGN KEY (`webOrderId`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification_template_versions` ADD CONSTRAINT `notification_template_versions_templateId_fkey` FOREIGN KEY (`templateId`) REFERENCES `notification_templates`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- 20261129120000_add_product_discount_and_manual_labels
ALTER TABLE `products`
  ADD COLUMN `discountPercent` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `isNew` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `isBestSeller` BOOLEAN NOT NULL DEFAULT false;

-- 20261129130000_initialize_inventory_for_existing_variants
-- Create a zeroed inventory record for existing variants that do not have one.
-- Existing inventory quantities and synchronization state are left unchanged.
INSERT INTO `inventories` (
    `variantId`,
    `quantity`,
    `version`,
    `sourceQuantity`,
    `lastConfirmedAt`,
    `sourceVersion`,
    `syncStatus`,
    `updatedAt`
)
SELECT
    `variants`.`id`,
    0,
    1,
    NULL,
    NULL,
    NULL,
    'PENDING',
    CURRENT_TIMESTAMP(3)
FROM `product_variants` AS `variants`
LEFT JOIN `inventories` AS `existing`
    ON `existing`.`variantId` = `variants`.`id`
WHERE `existing`.`variantId` IS NULL;

-- 20261130100000_internal_account_password_setup
ALTER TABLE `users`
  MODIFY `passwordHash` VARCHAR(255) NULL;

ALTER TABLE `auth_tokens`
  MODIFY `type` ENUM('VERIFY_EMAIL', 'RESET_PASSWORD', 'SET_PASSWORD') NOT NULL;

-- 20261201090000_add_recently_viewed_products
CREATE TABLE `recently_viewed_products` (
    `userId` INTEGER NOT NULL,
    `productId` INTEGER NOT NULL,
    `viewedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `recently_viewed_products_productId_idx`(`productId`),
    INDEX `recently_viewed_products_userId_viewedAt_idx`(`userId`, `viewedAt`),
    PRIMARY KEY (`userId`, `productId`),
    CONSTRAINT `recently_viewed_products_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `recently_viewed_products_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 20261201100000_add_product_details
ALTER TABLE `products`
  ADD COLUMN `productDetails` TEXT NULL;

-- 20261203000000_add_kiotviet_source_modified_at
ALTER TABLE `kiotviet_order_links`
    ADD COLUMN `lastSourceModifiedAt` DATETIME(3) NULL;

-- 20261203160000_add_banners
CREATE TABLE `banners` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `fileId` INTEGER NOT NULL,
  `title` VARCHAR(200) NULL,
  `description` TEXT NULL,
  `buttonText` VARCHAR(100) NULL,
  `linkUrl` VARCHAR(2048) NULL,
  `position` ENUM('HOME_HERO', 'HOME_AO_DAI', 'HOME_GALLERY') NOT NULL,
  `sortOrder` INTEGER NOT NULL DEFAULT 0,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  INDEX `banners_position_isActive_sortOrder_idx`(`position`, `isActive`, `sortOrder`),
  INDEX `banners_fileId_idx`(`fileId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `banners`
  ADD CONSTRAINT `banners_fileId_fkey`
  FOREIGN KEY (`fileId`) REFERENCES `files`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- 20261204000000_remove_banner_copy_fields
ALTER TABLE `banners`
    DROP COLUMN `title`,
    DROP COLUMN `description`;

-- 20261205000000_add_admin_in_app_notifications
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

-- 20261205010000_complete_m13_notification_templates
ALTER TABLE `notification_templates`
  ADD COLUMN `name` VARCHAR(150) NOT NULL DEFAULT '' AFTER `code`;

CREATE INDEX `notification_template_versions_createdBy_idx`
  ON `notification_template_versions`(`createdBy`);

ALTER TABLE `notification_template_versions`
  ADD CONSTRAINT `notification_template_versions_createdBy_fkey`
  FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 20261208000000_remove_unused_admin_notification_types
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

-- 20261210090000_add_m10_m11_contract_fields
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

-- 20261210120000_add_vnpay_payment
ALTER TABLE `orders`
  MODIFY COLUMN `paymentMethod` ENUM('COD', 'MOMO', 'VNPAY') NOT NULL;

ALTER TABLE `payments`
  MODIFY COLUMN `method` ENUM('COD', 'MOMO', 'VNPAY') NOT NULL,
  ADD COLUMN `vnpTxnRef` VARCHAR(100) NULL AFTER `momoTransId`,
  ADD COLUMN `vnpTransactionNo` VARCHAR(64) NULL AFTER `vnpTxnRef`,
  ADD UNIQUE INDEX `payments_vnpTxnRef_key` (`vnpTxnRef`);

-- 20261210160000_align_m12_tailoring_contract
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

-- 20261211180000_add_review_deleted_at
ALTER TABLE `reviews` ADD COLUMN `deletedAt` DATETIME(3) NULL;

-- 20261214120000_rename_home_gallery_to_collection
ALTER TABLE `banners`
  MODIFY `position` ENUM('HOME_HERO', 'HOME_AO_DAI', 'HOME_GALLERY', 'HOME_COLLECTION') NOT NULL;

UPDATE `banners`
SET `position` = 'HOME_COLLECTION'
WHERE `position` = 'HOME_GALLERY';

ALTER TABLE `banners`
  MODIFY `position` ENUM('HOME_HERO', 'HOME_AO_DAI', 'HOME_COLLECTION') NOT NULL;

-- 20261214183000_add_banner_crop_state
ALTER TABLE `banners`
  ADD COLUMN `cropX` DOUBLE NOT NULL DEFAULT 0.5,
  ADD COLUMN `cropY` DOUBLE NOT NULL DEFAULT 0.5,
  ADD COLUMN `cropZoom` DOUBLE NOT NULL DEFAULT 1;

-- 20261216120000_add_careers
CREATE TABLE `careers` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(120) NOT NULL,
  `note` VARCHAR(500) NOT NULL,
  `phone` VARCHAR(16) NOT NULL,
  `sections` JSON NOT NULL,
  `sortOrder` INTEGER NOT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT false,
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `careers_isActive_sortOrder_idx`(`isActive`, `sortOrder`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `careers` (title, note, phone, sections, sortOrder, isActive, updatedAt) VALUES
('Kế toán bán hàng', 'Chỉ tuyển ứng viên tại TP. Hồ Chí Minh', '0918704705', '[{"title":"Công việc","items":["Theo dõi và đối soát COD với các đơn vị vận chuyển: GHTK, Shopee, TikTok.","Kiểm tra dòng tiền chuyển khoản vào tài khoản.","Cập nhật file doanh thu, chi phí và hàng hoàn.","Báo cáo kết quả hàng tuần và tổng kết lãi/lỗ hàng tháng."]},{"title":"Yêu cầu","items":["Có kinh nghiệm làm kế toán nội bộ shop từ 2 năm trở lên.","Trung thực, cẩn thận, nắm rõ quy trình bán hàng online và vận hành giao hàng.","Sử dụng thành thạo các phần mềm bán hàng, ưu tiên KiotViet.","Làm việc online; mỗi tháng đến văn phòng Quận 6 một lần để báo cáo hoặc hỗ trợ kiểm kê tại shop."]}]', 1, true, UTC_TIMESTAMP(3)),
('Nhân viên bán hàng', '', '0918704705', '[{"title":"Thời gian làm việc","items":["Theo ca: sáng 8h30–16h00 hoặc chiều 15h30–22h00."]},{"title":"Yêu cầu","items":["Sinh viên Cao đẳng, Đại học; sinh năm 2000 trở về sau.","Nhanh nhẹn, vui vẻ và siêng năng.","Có khả năng giao tiếp tốt.","Yêu thích thời trang.","Ưu tiên ứng viên có kinh nghiệm bán hàng."]}]', 2, true, UTC_TIMESTAMP(3)),
('Nhân viên livestream', '', '0918704705', '[{"title":"Thời gian làm việc","items":["Theo khung giờ livestream: 11h00–14h00 hoặc 18h30–21h30."]},{"title":"Yêu cầu","items":["Sinh viên Cao đẳng, Đại học.","Nữ, cao từ 1m58 trở lên.","Yêu thích thời trang.","Có khả năng nói chuyện lưu loát.","Đã có kinh nghiệm livestream."]}]', 3, true, UTC_TIMESTAMP(3));

-- 20261217163000_kiotviet_inventory_source
ALTER TABLE `inventory_movements` MODIFY `reason`
  ENUM('ORDER_CREATED', 'ORDER_CANCELLED', 'PAYMENT_EXPIRED', 'RETURN_RECEIVED', 'ADMIN_ADJUST', 'KIOTVIET_SYNC') NOT NULL;

-- Keep the old count and ledger for audit, but a product-form edit never
-- constituted confirmation from KiotViet. Leave later order changes alone.
UPDATE `inventories` i
JOIN `inventory_movements` m
  ON m.variantId = i.variantId AND m.inventoryVersion = i.version
SET i.syncStatus = 'PENDING', i.lastConfirmedAt = NULL,
    i.version = i.version + 1, i.updatedAt = CURRENT_TIMESTAMP(3)
WHERE m.refType = 'MANUAL_PRODUCT' AND i.syncStatus = 'CONFIRMED'
  AND i.sourceQuantity IS NULL AND i.sourceVersion IS NULL
  AND NOT EXISTS (SELECT 1 FROM pending_inventory_effects p
                  WHERE p.variantId = i.variantId AND p.releasedAt IS NULL);

-- 20261217190000_product_image_sku
-- The image points to the product/color/size combination. Its SKU stays on the variant.
ALTER TABLE `product_images` ADD COLUMN `sizeCode` VARCHAR(10) NULL;
ALTER TABLE `product_variants` ADD COLUMN `manualSku` BOOLEAN NOT NULL DEFAULT FALSE;

-- 20261217200000_product_sku_choices
ALTER TABLE `products` ADD COLUMN `additionalSkus` JSON NULL;

-- 20261218140000_about_banners
ALTER TABLE `banners`
  MODIFY `position` ENUM('HOME_HERO', 'HOME_AO_DAI', 'HOME_COLLECTION', 'ABOUT') NOT NULL;

-- Register the existing storefront assets once so deleted slides stay deleted.
START TRANSACTION;
INSERT INTO files (purpose, storageKey, originalName, mimeType, sizeBytes) VALUES
('BANNER','assets/about/for-her-store-sign.png','for-her-store-sign.png','image/png',2516999),
('BANNER','assets/about/for-her-team.png','for-her-team.png','image/png',4288975),
('BANNER','assets/about/for-her-christmas-team.png','for-her-christmas-team.png','image/png',792951),
('BANNER','assets/about/for-her-fabric-space.png','for-her-fabric-space.png','image/png',455639),
('BANNER','assets/about/for-her-team-dinner-portrait.png','for-her-team-dinner-portrait.png','image/png',414421),
('BANNER','assets/about/for-her-team-dinner-riverside.png','for-her-team-dinner-riverside.png','image/png',432230),
('BANNER','assets/about/for-her-team-gathering.png','for-her-team-gathering.png','image/png',461636);

INSERT INTO banners (fileId, position, sortOrder, buttonText, cropY, updatedAt)
SELECT id, 'ABOUT', slides.slideOrder,
  CASE originalName
    WHEN 'for-her-store-sign.png' THEN 'Không gian For Her'
    WHEN 'for-her-fabric-space.png' THEN 'Chất liệu & sắc màu'
    ELSE 'Những khoảnh khắc cùng nhau'
  END,
  IF(originalName = 'for-her-team-dinner-portrait.png', 0.59, 0.5), NOW(3)
FROM files JOIN (
  SELECT 0 AS slideOrder, 'for-her-store-sign.png' AS filename
  UNION ALL SELECT 1, 'for-her-team.png'
  UNION ALL SELECT 2, 'for-her-christmas-team.png'
  UNION ALL SELECT 3, 'for-her-fabric-space.png'
  UNION ALL SELECT 4, 'for-her-team-dinner-portrait.png'
  UNION ALL SELECT 5, 'for-her-team-dinner-riverside.png'
  UNION ALL SELECT 6, 'for-her-team-gathering.png'
) AS slides ON files.storageKey = CONCAT('assets/about/', slides.filename);
COMMIT;

-- 20261218160000_tailoring_deposit
ALTER TABLE `tailoring_requests`
  MODIFY `status` ENUM('NEW','CONTACTED','QUOTED','DEPOSITED','COMPLETED','CANCELLED') NOT NULL DEFAULT 'NEW';
ALTER TABLE `tailoring_history`
  MODIFY `fromStatus` ENUM('NEW','CONTACTED','QUOTED','DEPOSITED','COMPLETED','CANCELLED') NULL,
  MODIFY `toStatus` ENUM('NEW','CONTACTED','QUOTED','DEPOSITED','COMPLETED','CANCELLED') NOT NULL;

-- 20261218170000_tailoring_payments
ALTER TABLE tailoring_requests
  ADD quoteAmount DECIMAL(12,0) NULL,
  ADD paidAmount DECIMAL(12,0) NOT NULL DEFAULT 0,
  MODIFY status ENUM('NEW','CONTACTED','QUOTED','DEPOSITED','PAID','COMPLETED','CANCELLED') NOT NULL DEFAULT 'NEW';
ALTER TABLE tailoring_history
  MODIFY fromStatus ENUM('NEW','CONTACTED','QUOTED','DEPOSITED','PAID','COMPLETED','CANCELLED') NULL,
  MODIFY toStatus ENUM('NEW','CONTACTED','QUOTED','DEPOSITED','PAID','COMPLETED','CANCELLED') NOT NULL;
CREATE TABLE tailoring_payments (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  requestId INT NOT NULL,
  reference VARCHAR(64) NOT NULL UNIQUE,
  provider VARCHAR(12) NOT NULL,
  amount DECIMAL(12,0) NOT NULL,
  quoteAmount DECIMAL(12,0) NOT NULL,
  paidBefore DECIMAL(12,0) NOT NULL,
  status ENUM('PENDING','SUCCEEDED','FAILED','EXPIRED','UNKNOWN') NOT NULL DEFAULT 'PENDING',
  gatewayKey VARCHAR(100) NULL UNIQUE,
  paymentUrl TEXT NULL,
  expiresAt DATETIME(3) NOT NULL,
  verifiedAt DATETIME(3) NULL,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX tailoring_payments_requestId_status_expiresAt_idx(requestId,status,expiresAt),
  FOREIGN KEY (requestId) REFERENCES tailoring_requests(id) ON UPDATE CASCADE ON DELETE RESTRICT
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 20261221000000_customer_sync
ALTER TABLE member_profiles
  ADD COLUMN sourceCustomerCode VARCHAR(100) NULL,
  ADD COLUMN sourceEmailVerifiedAt DATETIME(3) NULL,
  ADD COLUMN customerSyncDueAt DATETIME(3) NULL,
  ADD COLUMN customerSyncAttempts INT NOT NULL DEFAULT 0,
  ADD COLUMN customerSyncIssue VARCHAR(80) NULL,
  ADD COLUMN openingRevenueAt DATETIME(3) NULL,
  ADD INDEX member_profiles_customerSyncDueAt_idx (customerSyncDueAt);

-- 20261221010000_product_image_code
ALTER TABLE `product_images` ADD COLUMN `imageCode` VARCHAR(80) NULL;

-- 20261222010000_home_blog
ALTER TABLE `banners`
  MODIFY `position` ENUM('HOME_HERO', 'HOME_AO_DAI', 'HOME_COLLECTION', 'ABOUT', 'HOME_BLOG') NOT NULL;

UPDATE `banners` SET `position` = 'HOME_BLOG' WHERE `position` = 'HOME_COLLECTION';

ALTER TABLE `banners`
  MODIFY `position` ENUM('HOME_HERO', 'HOME_AO_DAI', 'HOME_BLOG', 'ABOUT') NOT NULL;

-- 20261222020000_remove_blog_banner_links
UPDATE `banners` SET `linkUrl` = NULL
WHERE `position` = 'HOME_BLOG' AND `linkUrl` IS NOT NULL;
