import { Injectable, NotFoundException } from '@nestjs/common';
import { ProductStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { apiErrorPayload, ErrorCode } from '../../../../common/errors/api-error';
import { toPublicProductResponse } from '../mappers/public-product.mapper';
import { buildPublicProductInclude } from './public-product.query';
import { parseProductId, type PublicProductsQuery } from '../../search/product-search.parser';
import { searchProducts } from '../../search/product-search.service';

@Injectable()
export class PublicProductsService {
  constructor(private readonly prisma: PrismaService) {}
  async findAll(query: PublicProductsQuery = {}, userId?: number) {
    return searchProducts(this.prisma, query, userId);
  }
  async findOne(productId: string, userId?: number) {
    const id = parseProductId(productId);

    const product = await this.prisma.product.findFirst({
      where: {
        id,
        status: ProductStatus.ACTIVE,
      },

      include: buildPublicProductInclude(userId),
    });

    if (!product) {
      throw new NotFoundException(
        apiErrorPayload(ErrorCode.NOT_FOUND, 'Sản phẩm không tồn tại hoặc không được hiển thị.'),
      );
    }

    return toPublicProductResponse(product);
  }
}
