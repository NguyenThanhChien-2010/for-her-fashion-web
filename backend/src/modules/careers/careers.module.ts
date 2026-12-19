import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags, PartialType } from "@nestjs/swagger";
import { UserRole } from "@prisma/client";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsObject,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { Roles } from "../../common/decorators/roles.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { PrismaService } from "../prisma/prisma.service";

class SectionDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(80)
  title!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @Matches(/\S/, { each: true })
  @MaxLength(500, { each: true })
  items!: string[];
}

export class CareerDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  title!: string;

  @IsString()
  @MaxLength(500)
  note!: string;

  @Matches(/^\+?[0-9]{9,15}$/)
  phone!: string;

  @IsInt()
  @Min(1)
  @Max(2147483647)
  sortOrder!: number;

  @IsBoolean()
  isActive!: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => SectionDto)
  sections!: SectionDto[];
}

export class EditCareerDto extends PartialType(CareerDto, {
  skipNullProperties: false,
}) {}

const orderBy = [{ sortOrder: "asc" as const }, { id: "asc" as const }];

@ApiTags("M16")
@Controller("careers")
export class CareersController {
  constructor(private readonly db: PrismaService) {}

  @Public()
  @Get()
  list() {
    return this.db.career.findMany({ where: { isActive: true }, orderBy });
  }
}

@ApiTags("M16")
@ApiBearerAuth("BearerAuth")
@Roles(UserRole.ADMIN, UserRole.STAFF)
@Controller("admin/careers")
export class AdminCareersController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  list() {
    return this.db.career.findMany({ orderBy });
  }

  @Post()
  create(@Body() input: CareerDto) {
    return this.db.career.create({
      data: {
        ...input,
        sections: input.sections.map(({ title, items }) => ({ title, items })),
      },
    });
  }

  @Patch(":id")
  async update(
    @Param("id", ParseIntPipe) id: number,
    @Body() input: EditCareerDto,
  ) {
    const { sections, ...fields } = input;
    if (!sections && !Object.values(fields).some(value => value !== undefined)) {
      throw new BadRequestException("Không có thông tin cần cập nhật.");
    }
    return this.db.$transaction(async (tx) => {
      const result = await tx.career.updateMany({
        where: { id },
        data: {
          ...fields,
          ...(sections && {
            sections: sections.map(({ title, items }) => ({ title, items })),
          }),
        },
      });
      if (!result.count)
        throw new NotFoundException("Không tìm thấy tin tuyển dụng.");
      return tx.career.findUniqueOrThrow({ where: { id } });
    });
  }

  @Delete(":id")
  @HttpCode(204)
  @Roles(UserRole.ADMIN)
  async remove(@Param("id", ParseIntPipe) id: number) {
    const result = await this.db.career.deleteMany({ where: { id } });
    if (!result.count)
      throw new NotFoundException("Không tìm thấy tin tuyển dụng.");
  }
}

@Module({ controllers: [CareersController, AdminCareersController] })
export class CareersModule {}
