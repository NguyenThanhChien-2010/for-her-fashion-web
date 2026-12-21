import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { KiotVietApiError } from '../client/kiotviet-api.error';
import { KiotVietClient } from '../client/kiotviet-client.service';
import { KIOT_ENDPOINTS } from '../kiotviet.constants';

interface CustomerChanges {
  removedIds?: number[];
  removeId?: number[];
  data: { id: number }[];
  total: number;
}

const linked = {
  sourceSyncStatus: 'CONFIRMED', sourceCustomerId: { not: null },
  sourceCustomerCode: { not: null }, user: { role: 'CUSTOMER' },
} as const;

@Injectable()
export class CustomerRemovalService {
  private readonly logger = new Logger(CustomerRemovalService.name);
  private since?: Date;
  private running = false;
  private lastChecked = 0;

  constructor(private readonly db: PrismaService, private readonly client: KiotVietClient) {}

  async checkRemoved() {
    if (this.running) return;
    this.running = true;
    try {
      const started = new Date();
      // Replay from the oldest link on restart. No deletion is inferred from a missing search result.
      const from = this.since ?? (await this.db.memberProfile.findFirst({
        where: { ...linked, sourceLastSyncedAt: { not: null } },
        orderBy: { sourceLastSyncedAt: 'asc' }, select: { sourceLastSyncedAt: true },
      }))?.sourceLastSyncedAt;
      if (!from) return;
      const ids = await this.removedSince(from);
      if (!ids.length) {
        const missing = await this.checkNextLink();
        if (missing) ids.push(missing);
      }
      for (let offset = 0; offset < ids.length; offset += 100) {
        const profiles = await this.db.memberProfile.findMany({
          where: { ...linked, sourceCustomerId: { in: ids.slice(offset, offset + 100) } },
          select: { id: true, sourceCustomerId: true, sourceCustomerCode: true, version: true },
        });
        for (const profile of profiles) {
          await this.db.$transaction(async tx => {
            const result = await tx.memberProfile.updateMany({
              where: { ...linked, ...profile },
              data: {
                sourceCustomerId: null, sourceEmailVerifiedAt: null,
                sourceSyncStatus: 'NEEDS_RECONCILIATION', customerSyncIssue: 'REMOTE_DELETED',
                customerSyncDueAt: null, version: { increment: 1 },
              },
            });
            if (!result.count) throw new Error('Link changed during reconciliation');
            await tx.auditLog.create({ data: {
              action: 'KIOT_CUSTOMER_REMOVED', entityType: 'MemberProfile', entityId: String(profile.id),
              before: { sourceCustomerId: profile.sourceCustomerId, code: profile.sourceCustomerCode },
            } });
          });
        }
      }
      this.since = started;
    } catch {
      this.logger.warn('Chưa đối chiếu được danh sách khách hàng đã xóa trên KiotViet. Sẽ thử lại.');
    } finally {
      this.running = false;
    }
  }

  // KiotViet can omit removedIds on empty pages. Check one link per tick,
  // requiring an explicit missing-record error AND an empty lookup by code.
  private async checkNextLink() {
    const profile = await this.db.memberProfile.findFirst({
      where: { ...linked, id: { gt: this.lastChecked } }, orderBy: { id: 'asc' },
      select: { id: true, sourceCustomerId: true, sourceCustomerCode: true },
    });
    this.lastChecked = profile?.id ?? 0;
    const id = profile?.sourceCustomerId;
    if (!id || !profile?.sourceCustomerCode || !/^[1-9]\d*$/.test(id)) return;
    try {
      await this.client.get(KIOT_ENDPOINTS.customers + '/' + id);
    } catch (error) {
      if (!(error instanceof KiotVietApiError) || !error.recordMissing) throw error;
      const result = await this.client.get<CustomerChanges>(KIOT_ENDPOINTS.customers, {
        code: profile.sourceCustomerCode, pageSize: 1,
      });
      if (result.total === 0 && Array.isArray(result.data) && !result.data.length) return id;
    }
  }

  private async removedSince(from: Date) {
    // KiotViet uses local timestamps. Overlap one minute to cover delayed writes.
    const lastModifiedFrom = new Date(from.getTime() + 7 * 3600000 - 60000).toISOString().slice(0, 19);
    const removed = new Set<number>();
    const present = new Set<number>();
    let total: number | undefined;
    do {
      const page = await this.client.get<CustomerChanges>(KIOT_ENDPOINTS.customers, {
        lastModifiedFrom, includeRemoveIds: true, pageSize: 100, currentItem: present.size,
        orderBy: 'id', orderDirection: 'Asc',
      });
      const ids = page.removedIds ?? page.removeId ?? [];
      total ??= page.total;
      if (!Array.isArray(ids) || !Array.isArray(page.data) || !Number.isSafeInteger(total) ||
          total !== page.total || present.size + page.data.length > total ||
          (present.size < total && !page.data.length)) throw new Error('Incomplete page');
      for (const row of page.data) {
        if (!Number.isSafeInteger(row.id) || present.has(row.id)) throw new Error('Invalid page');
        present.add(row.id);
      }
      for (const id of ids) {
        if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Invalid customer ID');
        removed.add(id);
      }
    } while (present.size < total);
    return [...removed].filter(id => !present.has(id)).map(String);
  }
}
