import { ApiProperty } from '@nestjs/swagger';

export class ReviewImageDto {
  @ApiProperty({ example: '10' })
  fileId!: string;

  @ApiProperty({ format: 'uri' })
  url!: string;

  @ApiProperty({ enum: ['image/jpeg', 'image/png'] })
  mimeType!: string;
}

export class ReviewResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() productId!: string;
  @ApiProperty() customerId!: string;
  @ApiProperty() customerName!: string;
  @ApiProperty() orderId!: string;
  @ApiProperty() orderCode!: string;
  @ApiProperty() orderStatus!: string;
  @ApiProperty() orderItemId!: string;
  @ApiProperty() variantId!: string;
  @ApiProperty() productName!: string;
  @ApiProperty() sku!: string;
  @ApiProperty() colorName!: string;
  @ApiProperty() sizeCode!: string;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 5 }) rating!: number;
  @ApiProperty() comment!: string;
  @ApiProperty({ type: [String], maxItems: 5 }) imageFileIds!: string[];
  @ApiProperty({ type: [ReviewImageDto], maxItems: 5 })
  images!: ReviewImageDto[];
  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'HIDDEN'] }) status!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ type: String, nullable: true }) moderationReason!:
    string | null;
  @ApiProperty({ type: 'integer', minimum: 1 }) version!: number;
}
