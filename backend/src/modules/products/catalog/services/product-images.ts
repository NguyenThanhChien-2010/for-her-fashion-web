import { Prisma } from '@prisma/client';
import { ProductImageDto } from '../dto/product-image.dto';
import { type ProductImageInput } from './image-variant';
import { parseId } from './product-validation';
import { badRequest, notFound } from '../../shared/utils/product-errors';

async function validateFiles(tx: Prisma.TransactionClient, fileIds: number[]): Promise<void> {
  if (fileIds.length === 0) {
    return;
  }

  if (new Set(fileIds).size !== fileIds.length) {
    throw badRequest('Danh sách ảnh bị trùng.');
  }

  const count = await tx.file.count({
    where: {
      id: { in: fileIds },
      purpose: 'PRODUCT',
    },
  });

  if (count !== fileIds.length) {
    throw badRequest('Một hoặc nhiều file ảnh không tồn tại.');
  }
}

function parseFileIds(values: string[]): number[] {
  return values.map((value) => parseId(value));
}

export function parseProductImages(
  images: ProductImageDto[] | undefined,
  imageFileIds: string[] | undefined,
): ProductImageInput[] | undefined {
  if (images !== undefined && imageFileIds !== undefined) {
    throw badRequest('Chỉ gửi images hoặc imageFileIds, không gửi đồng thời cả hai.');
  }

  const parsedImages =
    images?.map((image, sortOrder) => {
      const sku = image.sku?.trim().toUpperCase();
      const sizeCode = image.sizeCode?.trim().toUpperCase();
      if (sku && (sku.length > 80 || /\p{Cc}/u.test(sku))) {
        throw badRequest('Mã ảnh không hợp lệ.');
      }
      return {
        fileId: parseId(image.fileId),
        colorId: parseId(image.colorId),
        ...(sizeCode ? { sku, sizeCode } : { imageCode: sku }),
        sortOrder,
      };
    }) ??
    (imageFileIds === undefined
      ? undefined
      : parseFileIds(imageFileIds).map((fileId, sortOrder) => ({
          fileId,
          colorId: null,
          sortOrder,
        })));

  if (parsedImages !== undefined) {
    const imagesPerColor = new Map<number, number>();

    for (const image of parsedImages) {
      if (image.colorId === null) {
        continue;
      }

      const count = (imagesPerColor.get(image.colorId) ?? 0) + 1;
      imagesPerColor.set(image.colorId, count);

      if (count > 5) {
        throw badRequest('Mỗi màu chỉ được gắn tối đa 5 ảnh.');
      }
    }
  }

  return parsedImages;
}

export async function validateProductImages(
  tx: Prisma.TransactionClient,
  images: ProductImageInput[],
): Promise<void> {
  await validateFiles(
    tx,
    images.map((image) => image.fileId),
  );

  const colorIds = [
    ...new Set(images.flatMap((image) => (image.colorId === null ? [] : [image.colorId]))),
  ];

  if (colorIds.length === 0) {
    return;
  }

  const count = await tx.color.count({
    where: { id: { in: colorIds } },
  });

  if (count !== colorIds.length) {
    throw notFound('Một hoặc nhiều màu ảnh không tồn tại.');
  }
}
