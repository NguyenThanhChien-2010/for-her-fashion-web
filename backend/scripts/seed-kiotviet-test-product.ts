import {
  PrismaClient,
  ProductStatus,
  SyncState,
} from '@prisma/client';

const prisma = new PrismaClient();

const TEST_SOURCE_PRODUCT = {
  id: 41_219_637,
  code: 'AO10760M',
  fullName: 'Áo bà ba cổ tim nút ngọc hoa tuyết đỏ - M',
  basePrice: 420_000,
  quantity: 3,
} as const;

async function seed(): Promise<void> {
  if (process.env.KIOT_TEST_MODE?.trim().toLowerCase() !== 'true') {
    throw new Error('KIOT_TEST_MODE must be true for the KiotViet test seed.');
  }
  const source = TEST_SOURCE_PRODUCT;
  const quantity = source.quantity;
  const baseCode = `KVT-${source.code}`;
  const sizeSuffix = ' - M';
  const name = source.fullName.endsWith(sizeSuffix)
    ? source.fullName.slice(0, -sizeSuffix.length)
    : source.fullName;

  const result = await prisma.$transaction(async (tx) => {
    const category = await tx.category.upsert({
      where: { slug: 'ao-yem-ao-ba-ba' },
      create: {
        name: 'Áo Yếm - Áo Bà Ba',
        slug: 'ao-yem-ao-ba-ba',
        sortOrder: 3,
        isActive: true,
      },
      update: { isActive: true },
    });
    const group = await tx.colorGroup.upsert({
      where: { name: 'KiotViet Test' },
      create: { name: 'KiotViet Test' },
      update: {},
    });
    const color = await tx.color.upsert({
      where: { name: 'KiotViet Test - Hoa tuyết đỏ' },
      create: {
        groupId: group.id,
        name: 'KiotViet Test - Hoa tuyết đỏ',
        hex: '#C62828',
        skuSuffix: 'KVTRED',
      },
      update: { groupId: group.id, hex: '#C62828' },
    });
    await tx.size.upsert({
      where: { code: 'M' },
      create: { code: 'M', name: 'M', skuSuffix: 'M', sortOrder: 2 },
      update: { isActive: true },
    });
    const product = await tx.product.upsert({
      where: { baseCode },
      create: {
        categoryId: category.id,
        name,
        slug: `kiot-test-${source.code.toLowerCase()}`,
        baseCode,
        description: 'Sản phẩm kiểm thử đồng bộ KiotViet.',
        productDetails: `Nguồn KiotViet: ${source.code}.`,
        price: source.basePrice,
        status: ProductStatus.ACTIVE,
      },
      update: {
        categoryId: category.id,
        name,
        price: source.basePrice,
        status: ProductStatus.ACTIVE,
      },
    });
    const imageFile = await tx.file.upsert({
      where: { storageKey: 'kiotviet-test-ao10760m.svg' },
      create: {
        storageKey: 'kiotviet-test-ao10760m.svg',
        originalName: 'kiotviet-test-ao10760m.svg',
        mimeType: 'image/svg+xml',
        sizeBytes: 1,
        purpose: 'PRODUCT',
      },
      update: { purpose: 'PRODUCT' },
    });
    const productImage = await tx.productImage.findFirst({
      where: {
        productId: product.id,
        colorId: color.id,
        fileId: imageFile.id,
      },
      select: { id: true },
    });
    if (!productImage) {
      await tx.productImage.create({
        data: {
          productId: product.id,
          colorId: color.id,
          fileId: imageFile.id,
          sortOrder: 0,
        },
      });
    }
    const variant = await tx.productVariant.upsert({
      where: { sku: source.code },
      create: {
        productId: product.id,
        colorId: color.id,
        sizeCode: 'M',
        sku: source.code,
        price: source.basePrice,
        kiotvietVariantId: String(source.id),
        isActive: true,
      },
      update: {
        price: source.basePrice,
        kiotvietVariantId: String(source.id),
        isActive: true,
      },
    });
    await tx.inventory.upsert({
      where: { variantId: variant.id },
      create: {
        variantId: variant.id,
        quantity,
        sourceQuantity: quantity,
        sourceVersion: `KIOT:${source.id}`,
        syncStatus: SyncState.CONFIRMED,
        lastConfirmedAt: new Date(),
      },
      update: {
        quantity,
        sourceQuantity: quantity,
        sourceVersion: `KIOT:${source.id}`,
        syncStatus: SyncState.CONFIRMED,
        lastConfirmedAt: new Date(),
      },
    });
    return { productId: product.id, variantId: variant.id };
  });

  console.log(
    `Seeded KiotViet test SKU ${source.code} (productId=${result.productId}, variantId=${result.variantId}, onHand=${quantity}).`,
  );
}

seed()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
