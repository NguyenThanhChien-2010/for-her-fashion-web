import { Controller, Get, Query } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  PickType,
} from "@nestjs/swagger";
import { PaymentStatus, TransactionStatus, UserRole } from "@prisma/client";
import { IsIn, IsOptional } from "class-validator";
import { Roles } from "../../../common/decorators/roles.decorator";
import { AdminOrderQueryDto } from "../../orders/tracking/dto/admin-order-query.dto";
import { AdminPaymentsService } from "./admin-payments.service";

export class PaymentListQuery extends PickType(AdminOrderQueryDto, [
  "page",
  "limit",
  "q",
  "sort",
  "createdFrom",
  "createdTo",
] as const) {
  @IsIn(["ORDER", "TAILORING", "COD"])
  source: "ORDER" | "TAILORING" | "COD" = "ORDER";

  @IsOptional()
  @IsIn(["MOMO", "VNPAY", "VNPAY_MOCK"])
  method?: "MOMO" | "VNPAY" | "VNPAY_MOCK";

  @IsOptional()
  @IsIn([...Object.values(TransactionStatus), ...Object.values(PaymentStatus)])
  status?: TransactionStatus | PaymentStatus;
}

@ApiTags("M07")
@ApiBearerAuth("BearerAuth")
@Controller("admin/payments")
@Roles(UserRole.ADMIN, UserRole.STAFF)
export class AdminPaymentsController {
  constructor(private readonly service: AdminPaymentsService) {}

  @Get()
  @ApiOperation({
    summary: "Tra cứu giao dịch đơn hàng, đặt may hoặc trạng thái thu hộ COD",
  })
  list(@Query() query: PaymentListQuery) {
    return this.service.list(query);
  }
}
