import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { IdempotencyService } from '../../../../common/services/idempotency.service';
import { ColorCreateDto } from '../dto/color-create.dto';
import { SizeCreateDto } from '../dto/size-create.dto';
import { ColorPatchDto, SizePatchDto } from '../dto/option-patch.dto';
import type { ProductRequester } from '../../shared/types/product.types';
import { updateColor, updateSize } from './option-update';
import { removeOption } from './option-delete';
import { createColor, createSize } from './option-create';
import { listColors, listSizes } from './option-read';

@Injectable()
export class ProductOptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
  ) {}

  async updateColor(id: string, dto: ColorPatchDto, requester: ProductRequester) {
    return updateColor(this.prisma, id, dto, requester);
  }

  async updateSize(code: string, dto: SizePatchDto, requester: ProductRequester) {
    return updateSize(this.prisma, code, dto, requester);
  }

  async removeOption(kind: 'color' | 'size', id: string, requester: ProductRequester) {
    return removeOption(this.prisma, kind, id, requester);
  }

  async createColor(dto: ColorCreateDto, idempotencyKey: string, requester: ProductRequester) {
    return createColor(this.idempotency, dto, idempotencyKey, requester);
  }

  async listColors(page?: string, limit?: string) {
    return listColors(this.prisma, page, limit);
  }

  async listSizes(page?: string, limit?: string) {
    return listSizes(this.prisma, page, limit);
  }

  async createSize(dto: SizeCreateDto, idempotencyKey: string, requester: ProductRequester) {
    return createSize(this.idempotency, dto, idempotencyKey, requester);
  }
}
