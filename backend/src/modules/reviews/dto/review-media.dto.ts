import { IsOptional, Matches } from 'class-validator';
import { POSITIVE_INT32_ID_PATTERN } from '../../../common/validators/positive-int32-id';

export class ReviewMediaParamsDto {
  @Matches(POSITIVE_INT32_ID_PATTERN)
  reviewId!: string;

  @Matches(POSITIVE_INT32_ID_PATTERN)
  fileId!: string;
}

export class ReviewMediaQueryDto {
  @IsOptional()
  @Matches(/^\d{10,13}\.[a-f0-9]{64}$/)
  token?: string;
}
