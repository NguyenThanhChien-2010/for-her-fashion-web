import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { membershipSyncStatus } from '../../membership/shared/membership.rules';
import { KiotVietClient } from '../client/kiotviet-client.service';
import { KIOT_ENDPOINTS } from '../kiotviet.constants';
import type { KiotVietPage } from '../kiotviet.types';
import { resolveBirthdayVerification } from './birthday-verification.rules';
import type { BirthdayVerificationResult } from './birthday-verification.types';

interface Invoice {
  id: number;
  customerId: number;
  status: number;
  description?: string | null;
  purchaseDate: string;
}

@Injectable()
export class BirthdayVerificationService {
  private readonly logger = new Logger(BirthdayVerificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly client: KiotVietClient,
    private readonly config: ConfigService,
  ) {}

  async forOrder(userId: number, quoteId: string) {
    const quote = await this.prisma.checkoutQuote.findFirst({
      where: {
        id: Number(quoteId), context: { userId }, order: null,
        expiresAt: { gt: new Date() },
        promotionSnapshot: { path: '$.promotionType', equals: 'BIRTHDAY' },
      },
      select: { id: true },
    });
    return quote ? this.verify(userId) : undefined;
  }

  async verify(userId: number): Promise<BirthdayVerificationResult | undefined> {
    const profile = await this.prisma.memberProfile.findUnique({
      where: { userId },
      select: { sourceEmailVerifiedAt: true, sourceSyncStatus: true, verifiedPhone: true, sourceCustomerId: true,
        dateOfBirth: true },
    });
    if (!profile?.sourceCustomerId || !profile.dateOfBirth ||
        membershipSyncStatus(profile) !== 'CONFIRMED') return;

    const now = new Date(Date.now() + 7 * 3600_000);
    if (now.getUTCMonth() !== profile.dateOfBirth.getUTCMonth()) return;
    const sourceCustomerId = profile.sourceCustomerId;
    const birthdayYear = now.getUTCFullYear();
    const identity = { sourceCustomerId, birthdayYear };
    if (!this.config.get<boolean>('KIOT_ENABLED') || !/^[1-9]\d*$/.test(sourceCustomerId))
      return resolveBirthdayVerification(identity);
    try {
      const used = await this.checkInvoices(sourceCustomerId, now.toISOString().slice(0, 7));
      return resolveBirthdayVerification(identity, {
        ...identity, complete: used === false, reliable: used !== null, birthdayUsed: used,
      });
    } catch {
      this.logger.warn('KiotViet birthday invoice check unavailable');
      return resolveBirthdayVerification(identity);
    }
  }

  private async checkInvoices(customerId: string, month: string): Promise<boolean | null> {
    const seen = new Set<number>();
    let total: number | undefined;
    // Reject incomplete or shifting pages instead of treating them as unused.
    for (let page = 0; page < 10; page++) {
      const result = await this.client.get<KiotVietPage<Invoice>>(KIOT_ENDPOINTS.invoices, {
        customerIds: [customerId], fromPurchaseDate: month + '-01T00:00:00',
        pageSize: 100, currentItem: seen.size, orderBy: 'id', orderDirection: 'Asc',
      });
      total ??= result.total;
      if (!Number.isSafeInteger(total) || total < 0 || result.total !== total ||
          !Array.isArray(result.data) || seen.size + result.data.length > total) return null;
      for (const invoice of result.data) {
        if (!Number.isSafeInteger(invoice.id) || seen.has(invoice.id) ||
            String(invoice.customerId) !== customerId || !invoice.purchaseDate?.startsWith(month + '-')) return null;
        seen.add(invoice.id);
        if (invoice.status === 2) continue; // Cancelled
        if (![1, 3].includes(invoice.status) || typeof invoice.description !== 'string') return null;
        const note = invoice.description.normalize('NFC');
        if (/(?:^|[^\p{L}\p{N}])sinh\s+nhật(?:$|[^\p{L}\p{N}])/iu.test(note)) return true;
      }
      if (seen.size === total) return false;
      if (!result.data.length) return null;
    }
    return null;
  }
}
