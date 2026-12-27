import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { AdminVouchersController } from './admin/admin-vouchers.controller';
import { AdminVouchersService } from './admin/admin-vouchers.service';
import { VoucherDiscountService } from './discount/voucher-discount.service';
import { CustomerVouchersController } from './customer/customer-vouchers.controller';

@Module({
  imports: [PrismaModule],
  controllers: [AdminVouchersController, CustomerVouchersController],
  providers: [AdminVouchersService, VoucherDiscountService],
  exports: [VoucherDiscountService],
})
export class VouchersModule {}
