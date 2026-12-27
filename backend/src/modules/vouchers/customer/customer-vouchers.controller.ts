import { Controller, Get, Header } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../../../common/decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('me/vouchers')
@Roles(UserRole.CUSTOMER)
export class CustomerVouchersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('checkout')
  @Header('Cache-Control', 'private, no-store')
  checkout() {
    return this.list('showAtCheckout');
  }

  @Get('wallet')
  @Header('Cache-Control', 'private, no-store')
  wallet() {
    return this.list('showInWallet');
  }

  private async list(visibility: 'showAtCheckout' | 'showInWallet') {
    const now = new Date();
    const vouchers = await this.prisma.voucher.findMany({
      where: {
        [visibility]: true,
        isActive: true,
        startsAt: { lte: now },
        endsAt: { gt: now },
        discountType: 'PERCENT',
        discountValue: { gt: 0, lte: 100 },
        OR: [{ maxDiscount: null }, { maxDiscount: { gt: 0 } }],
      },
      orderBy: [{ endsAt: 'asc' }, { id: 'asc' }],
      select: { code: true, discountValue: true, minOrderAmount: true, maxDiscount: true, endsAt: true },
    });
    return vouchers.map(v => ({
      code: v.code,
      percent: Number(v.discountValue),
      minSubtotal: Number(v.minOrderAmount),
      maxDiscountAmount: v.maxDiscount === null ? null : Number(v.maxDiscount),
      endsAt: v.endsAt.toISOString(),
    }));
  }
}
