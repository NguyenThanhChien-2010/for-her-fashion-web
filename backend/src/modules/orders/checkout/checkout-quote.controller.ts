import { Body, Controller, Get, Header, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import { UserRole } from "@prisma/client";

import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../../../common/decorators/current-user.decorator";
import { Roles } from "../../../common/decorators/roles.decorator";

import { CheckoutQuoteDto } from "./checkout-quote.dto";
import { CheckoutQuoteApplicationService } from "./checkout-quote-application.service";

@Controller("checkout")
@Roles(UserRole.CUSTOMER)
export class CheckoutQuoteController {
  constructor(private readonly checkout: CheckoutQuoteApplicationService) {}

  @Get("contexts/:id/benefits")
  @Header("Cache-Control", "private, no-store")
  benefits(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.checkout.benefits(user.id, id);
  }

  @Post("quotes")
  @HttpCode(HttpStatus.OK)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() input: CheckoutQuoteDto,
  ) {
    return this.checkout.create(user.id, input);
  }
}
