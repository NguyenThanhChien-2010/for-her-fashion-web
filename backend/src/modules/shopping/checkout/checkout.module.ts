import { Module } from '@nestjs/common';

import { CheckoutContextController } from './checkout-context.controller';
import { CheckoutContextService } from './checkout-context.service';

@Module({
  controllers: [CheckoutContextController],
  providers: [CheckoutContextService],
  exports: [CheckoutContextService],
})
export class CheckoutModule {}
