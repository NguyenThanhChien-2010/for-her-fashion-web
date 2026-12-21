import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { webCustomerCode } from '../web-codes';
import { MembershipRevenueService } from '../../membership/revenue/membership-revenue.service';
import { PrismaService } from '../../prisma/prisma.service';
import { KiotVietClient } from '../client/kiotviet-client.service';
import { KiotVietApiError } from '../client/kiotviet-api.error';
import { KIOT_ENDPOINTS } from '../kiotviet.constants';
import type { KiotVietPage } from '../kiotviet.types';

interface Customer {
  id: number;
  code: string;
  contactNumber: string;
  email?: string;
  birthDate?: string;
  totalRevenue?: number;
  isActive?: boolean;
}

const include = { user: { select: { id: true, email: true, phone: true, fullName: true } } } as const;
type Profile = Prisma.MemberProfileGetPayload<{ include: typeof include }>;
const active = { role: 'CUSTOMER', status: 'ACTIVE', emailVerifiedAt: { not: null } } as const;
const unlinked = { sourceCustomerId: null, sourceSyncStatus: 'PENDING', user: active } as const;
const endpoint = KIOT_ENDPOINTS.customers;
class NeedsReview extends Error {}

function phoneKey(value: string) {
  return value.replace(/[ .()-]/g, '').replace(/^\+?84(?=\d{9}$)/, '0');
}

@Injectable()
export class CustomerSyncService {
  private readonly logger = new Logger(CustomerSyncService.name);
  private running = false;

  constructor(
    private readonly db: PrismaService,
    private readonly client: KiotVietClient,
    private readonly config: ConfigService,
    private readonly revenue: MembershipRevenueService,
  ) {}

  async processDue() {
    if (this.running || !this.config.get<boolean>('KIOT_ENABLED')) return;
    this.running = true;
    try {
      for (let n = 0; n < 5; n++) {
        const profile = await this.db.memberProfile.findFirst({
          where: { ...unlinked, customerSyncDueAt: { lte: new Date() } },
          orderBy: { customerSyncDueAt: 'asc' }, include,
        });
        if (!profile) break;
        await this.process(profile);
      }
    } catch {
      this.logger.error('Không thể xử lý hàng đợi đồng bộ khách hàng.');
    } finally {
      this.running = false;
    }
  }

  private async process(profile: Profile) {
    const { id, version } = profile;
    const claim = await this.db.memberProfile.updateMany({
      where: { id, version, ...unlinked, customerSyncDueAt: { lte: new Date() } },
      data: {
        customerSyncDueAt: new Date(Date.now() + 300_000),
        version: { increment: 1 }, customerSyncAttempts: { increment: 1 },
      },
    });
    if (!claim.count) return;
    const where = { id, version: version + 1, ...unlinked };
    try {
      // The previous code is retained after a confirmed removal, including across retries.
      const restoring = !!profile.sourceCustomerCode && !!profile.sourceLastSyncedAt;
      if (!profile.user?.phone || !profile.dateOfBirth || profile.dateOfBirth > new Date() ||
          (!restoring && (!profile.totalSpent.isZero() || profile.tierId || profile.verifiedPhone)))
        throw new NeedsReview('PROFILE_REVIEW');
      const user = profile.user;
      const phone = phoneKey(user.phone ?? "");
      if (!/^0[35789]\d{8}$/.test(phone)) throw new NeedsReview('PHONE_REVIEW');
      const dob = profile.dateOfBirth.toISOString().slice(0, 10);
      const email = profile.user.email.trim().toLowerCase();
      const snapshotAt = new Date();
      const customer = await this.resolve(phone, email, user.fullName, dob, user.id);
      const spent = new Prisma.Decimal(customer.totalRevenue ?? 0);
      const verifiedBirth = !/^(KHWEB|FHWEB)/i.test(customer.code) && customer.birthDate?.slice(0, 10) === dob;
      await this.db.$transaction(async tx => {
        const tierId = restoring ? profile.tierId : await this.revenue.openingTier(tx, spent);
        const linked = await tx.memberProfile.updateMany({
          where: { ...where, user: { ...active, id: user.id, email, phone: user.phone } },
          data: {
            sourceCustomerId: String(customer.id), sourceCustomerCode: customer.code, sourceSyncStatus: 'CONFIRMED',
            sourceEmailVerifiedAt: new Date(), sourceLastSyncedAt: new Date(),
            dateOfBirthVerifiedAt: profile.dateOfBirthVerifiedAt ?? (verifiedBirth ? new Date() : null),
            ...(!restoring && {
              totalSpent: spent, openingRevenueAt: spent.gt(0) ? snapshotAt : null,
              tierId, accumulatedTierId: tierId,
            }),
            customerSyncDueAt: null, customerSyncIssue: null,
            version: { increment: 1 },
          },
        });
        if (linked.count) await tx.auditLog.create({ data: {
          action: restoring ? 'KIOT_CUSTOMER_RELINKED' : 'KIOT_CUSTOMER_LINKED', entityType: 'MemberProfile', entityId: String(id),
          after: { sourceCustomerId: String(customer.id), code: customer.code, openingBalance: (restoring ? profile.totalSpent : spent).toString(), tierId },
        } });
      });
    } catch (error) {
      const attempt = profile.customerSyncAttempts + 1;
      const duplicate = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
      const retry = !duplicate && !(error instanceof NeedsReview) && attempt < 5 &&
        (!(error instanceof KiotVietApiError) || error.retryable || error.status === 409);
      const issue = error instanceof NeedsReview ? error.message : duplicate ? 'LINK_CONFLICT' : 'SYNC_FAILED';
      await this.db.memberProfile.updateMany({
        where, data: {
          customerSyncIssue: issue,
          customerSyncDueAt: retry ? new Date(Date.now() + 30_000 * 2 ** (attempt - 1)) : null,
          sourceSyncStatus: retry ? 'PENDING' : 'NEEDS_RECONCILIATION',
          version: { increment: 1 },
        },
      });
      this.logger.warn({ profileId: id, issue, attempt, retry });
    }
  }

  private async resolve(phone: string, email: string, name: string, dob: string, userId: number) {
    const found = new Map<number, Customer>();
    for (const contactNumber of [phone, '84' + phone.slice(1), '+84' + phone.slice(1)]) {
      const page = await this.client.get<KiotVietPage<Customer>>(endpoint, {
        contactNumber, includeTotal: true, pageSize: 100,
      });
      if (!Array.isArray(page?.data) || page.total !== page.data.length)
        throw new NeedsReview('INCOMPLETE_SEARCH');
      for (const row of page.data) {
        if (!Number.isSafeInteger(row.id) || row.id <= 0 || !row.contactNumber || phoneKey(row.contactNumber) !== phone)
          throw new NeedsReview('IDENTITY_CONFLICT');
        const previous = found.get(row.id);
        if (previous && (previous.email !== row.email || previous.code !== row.code || previous.birthDate !== row.birthDate))
          throw new NeedsReview('IDENTITY_CONFLICT');
        found.set(row.id, row);
      }
    }
    if (found.size > 1) throw new NeedsReview('IDENTITY_CONFLICT');
    const existing = found.values().next().value;
    if (existing) {
      if (!Number.isSafeInteger(existing.id) || existing.id <= 0 || !existing.code ||
          existing.isActive === false || existing.email?.trim().toLowerCase() !== email)
        throw new NeedsReview('IDENTITY_CONFLICT');
      if (typeof existing.totalRevenue !== 'number' || !Number.isSafeInteger(existing.totalRevenue) ||
          existing.totalRevenue < 0 || existing.totalRevenue >= 1e14) throw new NeedsReview('REVENUE_REVIEW');
      return existing;
    }
    // Same code on every retry, even after a timeout following a successful POST.
    const code = webCustomerCode(userId);
    const created = await this.client.post<Customer>(endpoint, {
      code, name, email, contactNumber: phone, birthDate: dob + 'T00:00:00',
      branchId: this.config.get<number>('KIOT_BRANCH_ID'),
    });
    // Some stores return a partial record on creation. Read back by code before linking.
    const matches = (row?: Customer): row is Customer => !!row &&
      Number.isSafeInteger(row.id) && row.id > 0 && row.code === code && row.isActive !== false &&
      row.email?.trim().toLowerCase() === email && phoneKey(row.contactNumber ?? '') === phone;
    if (matches(created)) return { ...created, totalRevenue: 0 };
    const result = await this.client.get<KiotVietPage<Customer>>(endpoint, { code, includeTotal: true });
    const row = result.data?.[0];
    if (result.total !== 1 || result.data.length !== 1 || !matches(row) || row.totalRevenue !== 0)
      throw new NeedsReview('CREATE_UNCONFIRMED');
    return row;
  }
}
