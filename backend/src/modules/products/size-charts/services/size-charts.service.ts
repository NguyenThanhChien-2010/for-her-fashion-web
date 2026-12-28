import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { IdempotencyService } from '../../../../common/services/idempotency.service';
import { SizeChartCreateDto } from '../dto/size-chart-create.dto';
import { SizeChartPatchDto } from '../dto/size-chart-patch.dto';
import type { ProductRequester } from '../../shared/types/product.types';
import { listOptions, listCharts, getChartById } from './size-chart-read';
import { createChart } from './size-chart-create';
import { patchChart } from './size-chart-update';
import { removeChart } from './size-chart-delete';

@Injectable()
export class SizeChartsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
  ) {}

  async listOptions(rawPage?: string, rawLimit?: string) {
    return listOptions(this.prisma, rawPage, rawLimit);
  }

  async list(rawPage?: string, rawLimit?: string) {
    return listCharts(this.prisma, rawPage, rawLimit);
  }

  async getById(rawChartId: string) {
    return getChartById(this.prisma, rawChartId);
  }

  async create(dto: SizeChartCreateDto, idempotencyKey: string, requester: ProductRequester) {
    return createChart(this.idempotency, dto, idempotencyKey, requester);
  }

  async patch(rawChartId: string, dto: SizeChartPatchDto) {
    return patchChart(this.prisma, rawChartId, dto);
  }

  async remove(rawChartId: string, ifMatch?: string): Promise<void> {
    return removeChart(this.prisma, rawChartId, ifMatch);
  }
}
