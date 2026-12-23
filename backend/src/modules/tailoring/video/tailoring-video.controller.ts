import { BadRequestException, Body, ConflictException, Controller, Get, Put, UploadedFile, UseInterceptors } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { FileInterceptor } from "@nestjs/platform-express";
import { Prisma, UserRole } from "@prisma/client";
import { IsIn, IsOptional, Matches } from "class-validator";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { CurrentUser, type AuthenticatedUser } from "../../../common/decorators/current-user.decorator";
import { Public } from "../../../common/decorators/public.decorator";
import { Roles } from "../../../common/decorators/roles.decorator";
import { apiErrorPayload, ErrorCode } from "../../../common/errors/api-error";
import { PrismaService } from "../../prisma/prisma.service";

const prefix = "tailoring.guideVideo.";
const maxBytes = 50 * 1024 * 1024;
class VideoDto {
  @IsIn(["STRAIGHT", "FITTED"])
  fit!: "STRAIGHT" | "FITTED";
  @Matches(/^\d{1,10}$/)
  version!: string;
  @IsIn(["upload", "youtube", "remove"])
  action!: "upload" | "youtube" | "remove";
  @IsOptional()
  @Matches(/^[\w-]{11}$/)
  youtubeId?: string;
}

export function isGuideMp4(buffer: Buffer) {
  if (buffer.length < 24 || buffer.length > maxBytes || buffer.toString("ascii", 4, 8) !== "ftyp") return false;
  let movie = false, media = false;
  for (let i = 0; i < buffer.length;) {
    const remaining = buffer.length - i;
    if (remaining < 8) return false;
    const size = buffer.readUInt32BE(i);
    const type = buffer.toString("ascii", i + 4, i + 8);
    // ISO BMFF: size 1 introduces a 64-bit largesize, size 0 extends to EOF.
    const header = size === 1 ? 16 : 8;
    if (remaining < header) return false;
    let length = size === 0 ? remaining : size;
    if (size === 1) {
      const extended = buffer.readBigUInt64BE(i + 8);
      if (extended > BigInt(remaining)) return false;
      length = Number(extended);
    }
    if (length < header || length > remaining) return false;
    if (type === "moov" && length > header) movie = true;
    if (type === "mdat" && length > header) media = true;
    i += length;
  }
  return movie && media;
}

@Controller()
export class TailoringVideoController {
  constructor(private readonly db: PrismaService, private readonly config: ConfigService) {}

  @Public()
  @Get("tailoring/guide-videos")
  async list() {
    const rows = await this.db.systemConfig.findMany({ where: { key: { startsWith: prefix } } });
    const guide = (fit: string) => {
      const row = rows.find(item => item.key === prefix + fit);
      return { version: row?.version ?? 0, source: typeof row?.value === "string" && row.value ? row.value : null };
    };
    return { STRAIGHT: guide("STRAIGHT"), FITTED: guide("FITTED") };
  }

  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @Put("admin/tailoring/guide-video")
  @UseInterceptors(FileInterceptor("file", { limits: { files: 1, fileSize: maxBytes, fields: 4 } }))
  async save(@Body() dto: VideoDto, @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() actor: AuthenticatedUser) {
    const key = prefix + dto.fit;
    const version = Number(dto.version);
    const conflict = () => new ConflictException(apiErrorPayload(ErrorCode.VERSION_CONFLICT,
      "Video vừa thay đổi. Vui lòng tải lại trang trước khi lưu."));
    const current = await this.db.systemConfig.findUnique({ where: { key } });
    if ((current?.version ?? 0) !== version) throw conflict();
    const directory = resolve(this.config.get<string>("UPLOAD_DEST", "./uploads"));
    let source = "";
    let storedPath: string | undefined;
    if (dto.action === "upload") {
      if (!file || file.mimetype !== "video/mp4" || !isGuideMp4(file.buffer)) {
        throw new BadRequestException(apiErrorPayload(ErrorCode.VALIDATION_ERROR, "Vui lòng chọn video MP4 hợp lệ, tối đa 50 MB."));
      }
      const name = "guide-" + randomUUID() + ".mp4";
      await mkdir(directory, { recursive: true });
      storedPath = resolve(directory, name);
      await writeFile(storedPath, file.buffer, { flag: "wx" });
      source = "/uploads/" + name;
    } else if (dto.action === "youtube") {
      if (!dto.youtubeId) throw new BadRequestException("Thiếu mã video YouTube.");
      source = dto.youtubeId;
    }
    try {
      const data = { value: source, updatedBy: actor.id };
      if (!version) await this.db.systemConfig.create({ data: { key, ...data } });
      else {
        const result = await this.db.systemConfig.updateMany({
          where: { key, version }, data: { ...data, version: { increment: 1 } },
        });
        if (!result.count) throw conflict();
      }
    } catch (error) {
      if (storedPath) await unlink(storedPath).catch(() => undefined);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw conflict();
      throw error;
    }
    const previous = current?.value;
    if (typeof previous === "string" && /^\/uploads\/guide-[a-f0-9-]{36}\.mp4$/.test(previous)) {
      await unlink(resolve(directory, previous.slice("/uploads/".length))).catch(() => undefined);
    }
    return { source: source || null, version: version + 1 };
  }
}
