import {
  BadRequestException, Body, ConflictException, Controller, Get, Put,
  UploadedFile, UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Prisma, UserRole } from "@prisma/client";
import { IsNumberString, MaxLength } from "class-validator";
import { CurrentUser, type AuthenticatedUser } from "../../../common/decorators/current-user.decorator";
import { Public } from "../../../common/decorators/public.decorator";
import { Roles } from "../../../common/decorators/roles.decorator";
import { apiErrorPayload, ErrorCode } from "../../../common/errors/api-error";
import { FileUploadService } from "../../../common/services/file-upload.service";
import { PrismaService } from "../../prisma/prisma.service";

const key = "tailoring.priceSheet";

class PriceSheetDto {
  @IsNumberString({ no_symbols: true })
  @MaxLength(10)
  version!: string;
}

@ApiTags("M12")
@Controller()
export class TailoringPriceController {
  constructor(private readonly db: PrismaService, private readonly files: FileUploadService) {}

  @Public()
  @Get("tailoring/price-sheet")
  @ApiOperation({ summary: "Xem bảng giá đặt may" })
  async get() {
    const current = await this.db.systemConfig.findUnique({ where: { key } });
    return {
      version: current?.version ?? 0,
      url: typeof current?.value === "string" ? current.value : null,
    };
  }

  @Put("admin/tailoring/price-sheet")
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Cập nhật ảnh bảng giá đặt may" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", required: ["file", "version"], properties: {
    file: { type: "string", format: "binary" }, version: { type: "string" },
  } } })
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  async publish(@Body() dto: PriceSheetDto, @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() actor: AuthenticatedUser) {
    if (!file) throw new BadRequestException(apiErrorPayload(ErrorCode.VALIDATION_ERROR, "Vui lòng chọn ảnh bảng giá."));
    const version = Number(dto.version);
    const stored = await this.files.validateAndSave(file, { allowedMimeTypes: ["image/jpeg", "image/png"] });
    const conflict = () => new ConflictException(apiErrorPayload(ErrorCode.VERSION_CONFLICT,
      "Bảng giá vừa thay đổi. Hãy mở lại để kiểm tra ảnh mới."));
    try {
      return await this.db.$transaction(async tx => {
        if (version === 0) {
          await tx.systemConfig.create({ data: { key, value: stored.url, updatedBy: actor.id } });
        } else {
          const updated = await tx.systemConfig.updateMany({
            where: { key, version },
            data: { value: stored.url, updatedBy: actor.id, version: { increment: 1 } },
          });
          if (!updated.count) throw conflict();
        }
        await tx.file.create({ data: {
          purpose: "TAILORING_PRICE", uploadedBy: actor.id, storageKey: stored.storageKey,
          originalName: file.originalname.slice(0, 255), mimeType: stored.mimeType, sizeBytes: stored.sizeBytes,
        } });
        return { url: stored.url, version: version + 1 };
      });
    } catch (error) {
      await this.files.remove(stored.storedPath);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw conflict();
      throw error;
    }
  }
}
