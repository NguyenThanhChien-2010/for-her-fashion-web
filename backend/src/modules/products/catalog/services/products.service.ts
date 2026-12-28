import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { IdempotencyService } from '../../../../common/services/idempotency.service';
import { ProductCreateDto } from '../dto/product-create.dto';
import { ProductPatchDto } from '../dto/product-patch.dto';
import {
  ProductRequester,
  ProductResponse,
  AdminProductDetailResponse,
  PaginatedProducts,
  AdminProductListFilters,
} from '../../shared/types/product.types';
import { listAdmin, findAdminOne } from './product-read';
import { createProduct } from './product-create';
import { updateProduct } from './product-update';
import { removeProduct } from './product-delete';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
  ) {}

  async listAdmin(
    page = 1,
    limit = 20,
    filters: AdminProductListFilters = {},
  ): Promise<PaginatedProducts> {
    return listAdmin(this.prisma, page, limit, filters);
  }

  async findAdminOne(productId: string): Promise<AdminProductDetailResponse> {
    return findAdminOne(this.prisma, productId);
  }

  async create(
    dto: ProductCreateDto,
    idempotencyKey: string,
    requester: ProductRequester,
  ): Promise<ProductResponse> {
    return createProduct(this.idempotency, dto, idempotencyKey, requester);
  }

  async update(
    productId: string,
    dto: ProductPatchDto,
    requester: ProductRequester,
  ): Promise<ProductResponse> {
    return updateProduct(this.prisma, productId, dto, requester);
  }

  async remove(
    productId: string,
    ifMatch: string | undefined,
    requester: ProductRequester,
  ): Promise<void> {
    return removeProduct(this.prisma, productId, ifMatch, requester);
  }
}
