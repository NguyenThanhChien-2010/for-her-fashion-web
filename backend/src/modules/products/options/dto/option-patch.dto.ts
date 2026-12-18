import { ApiPropertyOptional, OmitType, PartialType } from "@nestjs/swagger";
import { IsString, Matches, ValidateIf } from "class-validator";
import { ColorCreateDto } from "./color-create.dto";
import { SizeCreateDto } from "./size-create.dto";

export class ColorPatchDto extends PartialType(
  OmitType(ColorCreateDto, ["hex"] as const),
) {
  @ApiPropertyOptional({ nullable: true, example: "#C62828" })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  hex?: string | null;
}

export class SizePatchDto extends PartialType(
  OmitType(SizeCreateDto, ["code"] as const),
) {}
