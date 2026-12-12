import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../../../common/decorators/public.decorator';
import { RawResponse } from '../../../common/decorators/raw-response.decorator';
import {
  ReviewMediaParamsDto,
  ReviewMediaQueryDto,
} from '../dto/review-media.dto';
import { ReviewMediaService } from '../services/review-media.service';

@ApiExcludeController()
@Controller('review-media')
export class ReviewMediaController {
  constructor(private readonly media: ReviewMediaService) {}

  @Public()
  @RawResponse()
  @Get(':reviewId/:fileId')
  @Header('Cache-Control', 'no-store')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  async get(
    @Param() { reviewId, fileId }: ReviewMediaParamsDto,
    @Query() { token }: ReviewMediaQueryDto,
  ): Promise<StreamableFile> {
    const { bytes, mimeType } = await this.media.read(
      Number(reviewId),
      Number(fileId),
      token,
    );
    return new StreamableFile(bytes, { type: mimeType, length: bytes.length });
  }
}
