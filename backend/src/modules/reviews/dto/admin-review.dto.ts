import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { PaginationDto } from "../../../common/swagger/api-contract.docs";
import { POSITIVE_INT32_ID_PATTERN } from "../../../common/validators/positive-int32-id";
import { ReviewResponseDto } from "./review-response.dto";

export enum ReviewModerationAction {
  APPROVE = "APPROVE",
  HIDE = "HIDE",
}

export class AdminReviewParamsDto {
  @Matches(POSITIVE_INT32_ID_PATTERN)
  reviewId!: string;
}

export class ReviewModerationDto {
  @ApiProperty({ type: "integer", minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  version!: number;

  @ApiProperty({ enum: ReviewModerationAction })
  @IsEnum(ReviewModerationAction)
  action!: ReviewModerationAction;

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reason!: string;
}

export class ReviewDeleteDto {
  @ApiProperty({ type: "integer", minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  version!: number;

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reason!: string;
}

export class AdminReviewListDto {
  @ApiProperty({ type: [ReviewResponseDto] })
  items!: ReviewResponseDto[];

  @ApiProperty({ type: PaginationDto })
  pagination!: PaginationDto;
}
