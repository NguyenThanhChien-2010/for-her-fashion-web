import { ApiProperty } from "@nestjs/swagger";

export class ProductKiotVietSyncVariantDto {
  @ApiProperty({ example: "10" })
  variantId!: string;

  @ApiProperty({ example: "AD10005-D-M" })
  sku!: string;

  @ApiProperty({ example: "123456" })
  kiotvietVariantId!: string;

  @ApiProperty({ enum: ["CREATED", "UPDATED"], example: "CREATED" })
  action!: "CREATED" | "UPDATED";
}

export class ProductKiotVietSyncResponseDto {
  @ApiProperty({ example: "123" })
  productId!: string;

  @ApiProperty({ example: 2 })
  synced!: number;

  @ApiProperty({ example: 1 })
  created!: number;

  @ApiProperty({ example: 1 })
  updated!: number;

  @ApiProperty({ type: [ProductKiotVietSyncVariantDto] })
  variants!: ProductKiotVietSyncVariantDto[];
}

export class ProductKiotVietSyncEnvelopeDto {
  @ApiProperty({ type: ProductKiotVietSyncResponseDto })
  data!: ProductKiotVietSyncResponseDto;

  @ApiProperty({ example: "req-example-001" })
  traceId!: string;
}
