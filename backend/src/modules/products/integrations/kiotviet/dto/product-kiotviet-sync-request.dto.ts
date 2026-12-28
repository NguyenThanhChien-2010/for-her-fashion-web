import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Matches } from "class-validator";

import { POSITIVE_INT32_ID_PATTERN } from "../../../../../common/validators/positive-int32-id";

export class ProductKiotVietSyncRequestDto {
  @ApiPropertyOptional({
    description:
      "ID nhóm hàng KiotViet. Bỏ trống để tự tìm theo tên danh mục website.",
    example: "20",
    pattern: POSITIVE_INT32_ID_PATTERN.source,
  })
  @IsOptional()
  @IsString()
  @Matches(POSITIVE_INT32_ID_PATTERN)
  kiotCategoryId?: string;
}
