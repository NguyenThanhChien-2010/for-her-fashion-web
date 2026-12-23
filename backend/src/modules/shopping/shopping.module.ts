import { Module } from '@nestjs/common';

import { CartModule } from './cart/cart.module';
import { CheckoutModule } from './checkout/checkout.module';
import { WishlistModule } from './wishlist/wishlist.module';

@Module({
  imports: [CartModule, CheckoutModule, WishlistModule],
  exports: [CartModule, CheckoutModule, WishlistModule],
})
export class ShoppingModule {}
