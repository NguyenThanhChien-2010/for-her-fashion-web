import { Type } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

import { POSITIVE_INT32_ID_PATTERN } from "../../../../common/validators/positive-int32-id";

export enum MomoPaymentChannel {
  QR = "QR",
  ATM = "ATM",
}

export class OrderPaymentParamsDto {
  @IsString()
  @Matches(POSITIVE_INT32_ID_PATTERN)
  orderId!: string;
}

export class MomoAttemptRequestDto {
  @IsOptional()
  @IsEnum(MomoPaymentChannel)
  channel: MomoPaymentChannel = MomoPaymentChannel.QR;
}

export class SwitchToCodDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  version!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reason!: string;
}

export class MomoIpnDto {
  @IsString()
  @MinLength(1)
  partnerCode!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(64)
  orderId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(64)
  requestId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  amount!: number;

  @IsOptional()
  @IsString()
  orderInfo?: string;

  @IsOptional()
  @IsString()
  orderType?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  transId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  resultCode!: number;

  @IsOptional()
  @IsString()
  message?: string;

  @IsOptional()
  @IsString()
  payType?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  responseTime!: number;

  @IsOptional()
  @IsString()
  extraData?: string;

  @IsString()
  @Matches(/^[a-fA-F0-9]{64}$/)
  signature!: string;
}
