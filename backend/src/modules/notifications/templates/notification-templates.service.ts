import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { NotificationTemplate, Prisma } from '@prisma/client';

import { apiErrorPayload, ErrorCode } from '../../../common/errors/api-error';
import { PrismaService } from '../../prisma/prisma.service';
import {
  NotificationTemplateResponseDto,
  NotificationTemplateVariableDto,
  NotificationTemplateVersionResponseDto,
  PaginationQueryDto,
  TemplatePreviewRequestDto,
  TemplatePreviewResponseDto,
  TemplateUpdateDto,
} from './dto/notification-template.dto';

const versionInclude = { creator: { select: { id: true, fullName: true } } } satisfies Prisma.NotificationTemplateVersionInclude;
type VersionWithCreator = Prisma.NotificationTemplateVersionGetPayload<{ include: typeof versionInclude }>;

@Injectable()
export class NotificationTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.notificationTemplate.findMany({
        orderBy: [{ code: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notificationTemplate.count(),
    ]);
    return {
      items: rows.map((row) => this.toTemplate(row)),
      pagination: { page, limit, total },
    };
  }

  async get(templateId: string): Promise<NotificationTemplateResponseDto> {
    const template = await this.findTemplate(this.parseId(templateId, 'templateId'));
    return this.toTemplate(template);
  }

  async update(
    templateId: string,
    dto: TemplateUpdateDto,
    actorIdValue: string | number,
  ): Promise<NotificationTemplateResponseDto> {
    const id = this.parseId(templateId, 'templateId');
    const actorId = this.parseId(String(actorIdValue), 'actorId');
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.notificationTemplate.findUnique({ where: { id } });
      if (!current) this.notFound();
      this.assertAllowedVariables(current, dto.subject, dto.body);

      const nextVersion = current.version + 1;
      const updated = await tx.notificationTemplate.updateMany({
        where: { id, version: dto.version },
        data: {
          subject: dto.subject.trim(),
          body: dto.body.trim(),
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) {
        throw new ConflictException(
          apiErrorPayload(ErrorCode.VERSION_CONFLICT, 'Mẫu đã được cập nhật. Vui lòng tải lại.'),
        );
      }
      await tx.notificationTemplateVersion.create({
        data: {
          templateId: id,
          version: nextVersion,
          subject: dto.subject.trim(),
          body: dto.body.trim(),
          variables: current.variables ?? Prisma.JsonNull,
          createdBy: actorId,
        },
      });
      const result = await tx.notificationTemplate.findUnique({ where: { id } });
      if (!result) this.notFound();
      return this.toTemplate(result);
    });
  }

  async versions(templateId: string, query: PaginationQueryDto) {
    const id = this.parseId(templateId, 'templateId');
    await this.findTemplate(id);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = { templateId: id };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.notificationTemplateVersion.findMany({
        where,
        include: versionInclude,
        orderBy: [{ version: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notificationTemplateVersion.count({ where }),
    ]);
    return {
      items: rows.map((row) => this.toVersion(row)),
      pagination: { page, limit, total },
    };
  }

  async version(templateId: string, versionValue: string): Promise<NotificationTemplateVersionResponseDto> {
    const templateIdNumber = this.parseId(templateId, 'templateId');
    const version = this.parseId(versionValue, 'version');
    const row = await this.prisma.notificationTemplateVersion.findUnique({
      where: { templateId_version: { templateId: templateIdNumber, version } },
      include: versionInclude,
    });
    if (!row) this.notFound('Phiên bản mẫu không tồn tại.');
    return this.toVersion(row);
  }

  async preview(
    templateId: string,
    dto: TemplatePreviewRequestDto,
  ): Promise<TemplatePreviewResponseDto> {
    const template = await this.findTemplate(this.parseId(templateId, 'templateId'));
    this.assertAllowedVariables(template, dto.subject, dto.body);
    const values = new Map(
      this.variables(template.variables).map(({ key, label }) => [key, this.exampleValue(key, label)]),
    );
    return {
      subject: this.render(dto.subject, values),
      body: this.render(dto.body, values),
    };
  }

  private async findTemplate(id: number): Promise<NotificationTemplate> {
    const template = await this.prisma.notificationTemplate.findUnique({ where: { id } });
    if (!template) this.notFound();
    return template;
  }

  private toTemplate(template: NotificationTemplate): NotificationTemplateResponseDto {
    return {
      id: String(template.id),
      code: template.code,
      name: template.name || this.humanize(template.code),
      subject: template.subject,
      body: template.body,
      allowedVariables: this.variables(template.variables),
      version: template.version,
    };
  }

  private toVersion(row: VersionWithCreator): NotificationTemplateVersionResponseDto {
    return {
      version: row.version,
      subject: row.subject,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
      createdBy: row.creator
        ? { id: String(row.creator.id), fullName: row.creator.fullName }
        : null,
    };
  }

  private variables(value: Prisma.JsonValue): NotificationTemplateVariableDto[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item) => {
      if (typeof item !== 'object' || item === null || Array.isArray(item)) return [];
      const key = item.key;
      const label = item.label;
      return typeof key === 'string' && typeof label === 'string' ? [{ key, label }] : [];
    });
  }

  private assertAllowedVariables(template: NotificationTemplate, ...contents: string[]): void {
    const allowed = new Set(this.variables(template.variables).map(({ key }) => key));
    const used = contents.flatMap((content) => [...content.matchAll(/{{\s*([A-Za-z][A-Za-z0-9]*)\s*}}/g)].map((match) => match[1]));
    const invalid = [...new Set(used.filter((key) => !allowed.has(key)))];
    if (invalid.length) {
      throw new UnprocessableEntityException(
        apiErrorPayload(
          ErrorCode.BUSINESS_RULE_VIOLATION,
          `Biến không được phép: ${invalid.join(', ')}.`,
        ),
      );
    }
  }

  private render(content: string, values: Map<string, string>): string {
    return content.replace(/{{\s*([A-Za-z][A-Za-z0-9]*)\s*}}/g, (_match, key: string) => values.get(key) ?? '');
  }

  private exampleValue(key: string, label: string): string {
    const known: Record<string, string> = {
      customerName: 'Khách minh họa',
      orderCode: 'FH-example',
      resetCode: '123456',
    };
    return known[key] ?? `${label} minh họa`;
  }

  private humanize(value: string): string {
    return value.toLowerCase().split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
  }

  private parseId(value: string, field: string): number {
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(apiErrorPayload(ErrorCode.VALIDATION_ERROR, `${field} không hợp lệ.`));
    }
    const result = Number(value);
    if (!Number.isSafeInteger(result) || result > 2147483647) {
      throw new BadRequestException(apiErrorPayload(ErrorCode.VALIDATION_ERROR, `${field} vượt phạm vi cho phép.`));
    }
    return result;
  }

  private notFound(message = 'Mẫu thông báo không tồn tại.'): never {
    throw new NotFoundException(apiErrorPayload(ErrorCode.NOT_FOUND, message));
  }
}
