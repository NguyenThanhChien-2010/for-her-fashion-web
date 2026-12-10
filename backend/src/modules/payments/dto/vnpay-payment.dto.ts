import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class VnpayAttemptRequestDto {
  @IsOptional()
  @IsIn(["vn", "en"])
  locale: "vn" | "en" = "vn";

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9]{2,20}$/)
  bankCode?: string;
}

export class VnpayMockConfirmRequestDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9._-]+$/)
  transactionNo!: string;
}
