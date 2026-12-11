import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Prisma, TailoringStatus } from "@prisma/client";
import { randomBytes } from "node:crypto";

import type { AuthenticatedUser } from "../../../common/decorators/current-user.decorator";
import { apiErrorPayload, ErrorCode } from "../../../common/errors/api-error";
import {
  hashIdempotencyRequest,
  IdempotencyService,
} from "../../../common/services/idempotency.service";
import { POSITIVE_INT32_ID_PATTERN } from "../../../common/validators/positive-int32-id";
import { KiotVietApiError } from "../../kiotviet/client/kiotviet-api.error";
import { KiotVietClient } from "../../kiotviet/client/kiotviet-client.service";
import { KIOT_ENDPOINTS } from "../../kiotviet/kiotviet.constants";
import type { KiotVietOrderSnapshot } from "../../kiotviet/kiotviet.types";
import { PrismaService } from "../../prisma/prisma.service";
import {
  TailoringCreateDto,
  TailoringLinkDto,
  TailoringListQueryDto,
  TailoringUpdateDto,
} from "../dto/tailoring.dto";
import {
  mapTailoring,
  parseHistorySnapshot,
  parseTailoringDetails,
  serializeHistorySnapshot,
  TailoringDetails,
  TailoringFile,
  TailoringHistoryAction,
  TailoringRecord,
  toTailoringDetailsJson,
} from "../mappers/tailoring.mapper";

type TailoringDatabase = Pick<
  Prisma.TransactionClient,
  "file" | "tailoringRequest" | "tailoringHistory"
>;

const requestSelect = {
  id: true,
  code: true,
  userId: true,
  fullName: true,
  phone: true,
  email: true,
  garmentType: true,
  quantity: true,
  description: true,
  details: true,
  status: true,
  createdAt: true,
  kiotOrderCode: true,
  kiotLinkVerifiedAt: true,
  version: true,
} as const;

@Injectable()
export class TailoringService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
    private readonly kiotViet: KiotVietClient,
  ) {}

  create(dto: TailoringCreateDto, key: string, actor: AuthenticatedUser) {
    this.assertTailoringConfiguration(dto);
    const userId = this.parseId(String(actor.id), "userId");
    const fileIds = (dto.referenceImageFileIds ?? []).map((id) =>
      this.parseId(id, "referenceImageFileIds"),
    );
    const details: TailoringDetails = {
      fitType: dto.fitType,
      size: dto.size ?? null,
      fabricSource: dto.fabricSource,
      measurements: {
        bustCm: dto.measurements.bustCm ?? null,
        waistCm: dto.measurements.waistCm ?? null,
        hipCm: dto.measurements.hipCm ?? null,
        underBustCm: dto.measurements.underBustCm ?? null,
        chestWidthCm: dto.measurements.chestWidthCm ?? null,
        armholeCm: dto.measurements.armholeCm ?? null,
        bicepCm: dto.measurements.bicepCm ?? null,
        sleeveLengthCm: dto.measurements.sleeveLengthCm ?? null,
        waistLengthCm: dto.measurements.waistLengthCm ?? null,
        garmentLengthCm: dto.measurements.garmentLengthCm ?? null,
        pantsLengthCm: dto.measurements.pantsLengthCm ?? null,
        heightCm: dto.measurements.heightCm,
        weightKg: dto.measurements.weightKg,
      },
      referenceImageFileIds: fileIds,
      consultationContent: null,
      quoteResult: null,
    };
    return this.idempotency.execute(
      String(userId),
      key,
      "tailoring.create",
      async (tx) => {
        await this.assertReferenceFiles(tx, fileIds, userId);
        const request = await tx.tailoringRequest.create({
          data: {
            code: this.createCode(),
            userId,
            fullName: dto.fullName,
            phone: dto.phone,
            email: dto.email,
            garmentType: dto.garmentType,
            quantity: dto.quantity,
            description: dto.note ?? "",
            details: toTailoringDetailsJson(details),
            history: {
              create: {
                toStatus: TailoringStatus.NEW,
                actorId: null,
                note: serializeHistorySnapshot({
                  action: "REQUEST_CREATED",
                  description: "Khách hàng gửi yêu cầu đặt may.",
                  consultationContent: null,
                  quoteResult: null,
                  actorName: "Khách hàng",
                }),
              },
            },
          },
          select: requestSelect,
        });
        await tx.adminNotification.create({
          data: {
            type: "TAILORING_REQUESTED",
            severity: "INFO",
            title: "Yêu cầu đặt may mới",
            message: `${dto.fullName} vừa gửi yêu cầu ${dto.garmentType}.`,
            refType: "TAILORING_REQUEST",
            refId: String(request.id),
            actionUrl: `/admin/tailoring-requests/${request.id}`,
            dedupeKey: `tailoring-requested:${request.id}`,
          },
        });
        const response = await this.mapOne(tx, request);
        return {
          statusCode: 201,
          data: response as unknown as Prisma.JsonObject,
        };
      },
      hashIdempotencyRequest({
        ...dto,
        referenceImageFileIds: dto.referenceImageFileIds ?? [],
      }),
    );
  }

  async listMine(userIdValue: number | string, query: TailoringListQueryDto) {
    const userId = this.parseId(String(userIdValue), "userId");
    return this.list({ userId }, query);
  }

  async getMine(requestIdValue: string, userIdValue: number | string) {
    const requestId = this.parseId(requestIdValue, "requestId");
    const userId = this.parseId(String(userIdValue), "userId");
    const request = await this.prisma.tailoringRequest.findFirst({
      where: { id: requestId, userId },
      select: requestSelect,
    });
    if (!request) throw this.notFound();
    return this.mapOne(this.prisma, request);
  }

  listAdmin(query: TailoringListQueryDto) {
    return this.list({}, query);
  }

  async getAdmin(requestIdValue: string) {
    const request = await this.findRequest(this.prisma, requestIdValue);
    return this.mapOne(this.prisma, request);
  }

  async update(
    requestIdValue: string,
    dto: TailoringUpdateDto,
    actor: AuthenticatedUser,
  ) {
    const requestId = this.parseId(requestIdValue, "requestId");
    const actorId = this.parseId(String(actor.id), "actorId");
    return this.prisma.$transaction(async (tx) => {
      const current = await this.findRequest(tx, String(requestId));
      this.assertVersion(current.version, dto.version);
      this.assertEditable(current.status);
      const nextStatus = dto.status ?? current.status;
      this.assertStatusTransition(current.status, nextStatus);
      const details = parseTailoringDetails(current.details);
      const quoteResult =
        dto.quoteResult === undefined
          ? details.quoteResult
          : dto.quoteResult || null;
      if (nextStatus === TailoringStatus.QUOTED && !quoteResult) {
        throw this.business("Trạng thái QUOTED phải có kết quả báo giá.");
      }
      const nextDetails: TailoringDetails = {
        ...details,
        consultationContent: dto.consultationContent,
        quoteResult,
      };
      const action = this.updateAction(nextStatus, dto.quoteResult);
      const description = this.historyDescription(action);
      const updated = await tx.tailoringRequest.updateMany({
        where: { id: requestId, version: dto.version },
        data: {
          status: nextStatus,
          details: toTailoringDetailsJson(nextDetails),
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw this.versionConflict();
      await tx.tailoringHistory.create({
        data: {
          requestId,
          fromStatus: current.status,
          toStatus: nextStatus,
          actorId,
          note: serializeHistorySnapshot({
            action,
            description,
            consultationContent: dto.consultationContent,
            quoteResult,
            actorName: actor.fullName,
          }),
        },
      });
      return this.mapOne(tx, await this.findRequest(tx, String(requestId)));
    });
  }

  async history(requestIdValue: string, query: TailoringListQueryDto) {
    const requestId = this.parseId(requestIdValue, "requestId");
    await this.findRequest(this.prisma, String(requestId));
    const where = { requestId };
    const [rows, total] = await Promise.all([
      this.prisma.tailoringHistory.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.tailoringHistory.count({ where }),
    ]);
    return {
      items: rows.map((row) => {
        const snapshot = parseHistorySnapshot(row.note);
        return {
          id: String(row.id),
          requestId: String(row.requestId),
          action: snapshot.action,
          status: row.toStatus,
          description: snapshot.description,
          consultationContent: snapshot.consultationContent,
          quoteResult: snapshot.quoteResult,
          actorId: row.actorId === null ? null : String(row.actorId),
          actorName: snapshot.actorName,
          occurredAt: row.createdAt.toISOString(),
        };
      }),
      pagination: { page: query.page, limit: query.limit, total },
    };
  }

  async linkKiotOrder(
    requestIdValue: string,
    dto: TailoringLinkDto,
    key: string,
    actor: AuthenticatedUser,
  ) {
    const requestId = this.parseId(requestIdValue, "requestId");
    const actorId = this.parseId(String(actor.id), "actorId");
    return this.idempotency.execute(
      String(actorId),
      key,
      `tailoring.${requestId}.kiot-link`,
      async (tx) => {
        const current = await this.findRequest(tx, String(requestId));
        this.assertVersion(current.version, dto.version);
        if (current.status !== TailoringStatus.QUOTED) {
          throw this.conflict(
            "Chỉ yêu cầu đã báo giá và được khách chốt mới được liên kết đơn KiotViet.",
          );
        }
        const snapshot = await this.verifyKiotOrder(dto.kiotOrderCode);
        const duplicate = await tx.tailoringRequest.findFirst({
          where: { kiotOrderCode: snapshot.code, id: { not: requestId } },
          select: { id: true },
        });
        if (duplicate) {
          throw this.conflict(
            "Đơn KiotViet đã liên kết với yêu cầu đặt may khác.",
          );
        }
        const now = new Date();
        const updated = await tx.tailoringRequest.updateMany({
          where: { id: requestId, version: dto.version },
          data: {
            status: TailoringStatus.COMPLETED,
            kiotOrderId: String(snapshot.id),
            kiotOrderCode: snapshot.code,
            kiotLinkVerifiedAt: now,
            completedAt: now,
            version: { increment: 1 },
          },
        });
        if (updated.count !== 1) throw this.versionConflict();
        const details = parseTailoringDetails(current.details);
        await tx.tailoringHistory.create({
          data: {
            requestId,
            fromStatus: current.status,
            toStatus: TailoringStatus.COMPLETED,
            actorId,
            note: serializeHistorySnapshot({
              action: "KIOT_ORDER_LINKED",
              description: `Đã xác minh và liên kết đơn KiotViet ${snapshot.code}.`,
              consultationContent: details.consultationContent,
              quoteResult: details.quoteResult,
              actorName: actor.fullName,
            }),
          },
        });
        const response = await this.mapOne(
          tx,
          await this.findRequest(tx, String(requestId)),
        );
        return {
          statusCode: 202,
          data: response as unknown as Prisma.JsonObject,
        };
      },
      hashIdempotencyRequest({ ...dto }),
    );
  }

  private async list(
    where: Prisma.TailoringRequestWhereInput,
    query: TailoringListQueryDto,
  ) {
    const [rows, total] = await Promise.all([
      this.prisma.tailoringRequest.findMany({
        where,
        select: requestSelect,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.tailoringRequest.count({ where }),
    ]);
    const files = await this.loadFiles(this.prisma, rows);
    return {
      items: rows.map((row) => mapTailoring(row, files)),
      pagination: { page: query.page, limit: query.limit, total },
    };
  }

  private async mapOne(db: TailoringDatabase, request: TailoringRecord) {
    const files = await this.loadFiles(db, [request]);
    return mapTailoring(request, files);
  }

  private async loadFiles(
    db: TailoringDatabase,
    requests: readonly TailoringRecord[],
  ): Promise<Map<number, TailoringFile>> {
    const ids = [
      ...new Set(
        requests.flatMap(
          (request) =>
            parseTailoringDetails(request.details).referenceImageFileIds,
        ),
      ),
    ];
    if (ids.length === 0) return new Map();
    const files = await db.file.findMany({
      where: { id: { in: ids } },
      select: { id: true, mimeType: true, storageKey: true },
    });
    return new Map(files.map((file) => [file.id, file]));
  }

  private assertTailoringConfiguration(dto: TailoringCreateDto): void {
    const measurements = dto.measurements;
    if (dto.fitType === "STRAIGHT") {
      if (!dto.size || !measurements.bustCm || !measurements.waistCm) {
        throw this.business(
          "Form suông yêu cầu size, V1, V2, chiều cao và cân nặng.",
        );
      }
      const fittedOnlyMeasurements = [
        measurements.hipCm,
        measurements.underBustCm,
        measurements.chestWidthCm,
        measurements.armholeCm,
        measurements.bicepCm,
        measurements.sleeveLengthCm,
        measurements.waistLengthCm,
        measurements.garmentLengthCm,
        measurements.pantsLengthCm,
      ];
      if (fittedOnlyMeasurements.some((value) => value != null)) {
        throw this.business(
          "Form suông chỉ nhận V1, V2, chiều cao, cân nặng và size.",
        );
      }
      return;
    }

    if (dto.size != null) {
      throw this.business("Form ôm không nhận size may sẵn.");
    }
    const fittedMeasurements = [
      measurements.bustCm,
      measurements.waistCm,
      measurements.hipCm,
      measurements.underBustCm,
      measurements.chestWidthCm,
      measurements.armholeCm,
      measurements.bicepCm,
      measurements.sleeveLengthCm,
      measurements.waistLengthCm,
      measurements.garmentLengthCm,
      measurements.pantsLengthCm,
    ];
    if (fittedMeasurements.some((value) => value == null)) {
      throw this.business(
        "Form ôm yêu cầu đầy đủ số đo ngực, eo, mông, hạ ben, ngang ngực, nách, bắp tay, dài tay, hạ eo, dài áo và dài quần.",
      );
    }
  }

  private async assertReferenceFiles(
    db: TailoringDatabase,
    fileIds: number[],
    userId: number,
  ): Promise<void> {
    if (fileIds.length === 0) return;
    const files = await db.file.findMany({
      where: {
        id: { in: fileIds },
        purpose: "TAILORING_REFERENCE",
        uploadedBy: userId,
        mimeType: { in: ["image/jpeg", "image/png"] },
      },
      select: { id: true },
    });
    if (files.length !== fileIds.length) {
      throw this.business(
        "Ảnh tham chiếu không tồn tại, không thuộc tài khoản hoặc sai mục đích tải lên.",
      );
    }
  }

  private async findRequest(db: TailoringDatabase, idValue: string) {
    const id = this.parseId(idValue, "requestId");
    const request = await db.tailoringRequest.findUnique({
      where: { id },
      select: requestSelect,
    });
    if (!request) throw this.notFound();
    return request;
  }

  private async verifyKiotOrder(code: string): Promise<KiotVietOrderSnapshot> {
    try {
      const snapshot = await this.kiotViet.get<KiotVietOrderSnapshot>(
        `${KIOT_ENDPOINTS.orders}/code/${encodeURIComponent(code)}`,
      );
      const cancelled =
        snapshot.status === 4 ||
        snapshot.statusValue.toLocaleLowerCase("vi").includes("hủy") ||
        snapshot.statusValue.toLocaleLowerCase("en").includes("cancel");
      if (
        snapshot.code !== code ||
        !Number.isSafeInteger(snapshot.id) ||
        snapshot.id <= 0 ||
        cancelled
      ) {
        throw this.business("Đơn KiotViet không hợp lệ hoặc đã bị hủy.");
      }
      return snapshot;
    } catch (error) {
      if (error instanceof UnprocessableEntityException) throw error;
      if (error instanceof KiotVietApiError && error.status === 404) {
        throw this.business("Không tìm thấy đơn KiotViet cần liên kết.");
      }
      throw new ServiceUnavailableException(
        apiErrorPayload(
          ErrorCode.INTERNAL_SERVER_ERROR,
          "Chưa thể xác minh đơn KiotViet. Vui lòng thử lại sau.",
        ),
      );
    }
  }

  private assertEditable(status: TailoringStatus): void {
    if (
      status === TailoringStatus.COMPLETED ||
      status === TailoringStatus.CANCELLED
    ) {
      throw this.conflict("Yêu cầu đã kết thúc, không thể cập nhật thêm.");
    }
  }

  private assertStatusTransition(
    current: TailoringStatus,
    next: TailoringStatus,
  ): void {
    if (next === TailoringStatus.CANCELLED || next === current) return;
    const rank: Partial<Record<TailoringStatus, number>> = {
      [TailoringStatus.NEW]: 0,
      [TailoringStatus.CONTACTED]: 1,
      [TailoringStatus.QUOTED]: 2,
    };
    if ((rank[next] ?? -1) < (rank[current] ?? -1)) {
      throw this.conflict(
        "Không thể đưa yêu cầu về trạng thái xử lý trước đó.",
      );
    }
  }

  private updateAction(
    status: TailoringStatus,
    quoteResult: string | null | undefined,
  ): TailoringHistoryAction {
    if (status === TailoringStatus.CANCELLED) return "CANCELLED";
    if (quoteResult !== undefined) return "QUOTE_RECORDED";
    return "CONSULTATION_UPDATED";
  }

  private historyDescription(action: TailoringHistoryAction): string {
    if (action === "CANCELLED") return "Nhân viên đã hủy yêu cầu đặt may.";
    if (action === "QUOTE_RECORDED")
      return "Nhân viên đã cập nhật kết quả báo giá.";
    return "Nhân viên đã cập nhật nội dung tư vấn.";
  }

  private assertVersion(current: number, expected: number): void {
    if (current !== expected) throw this.versionConflict();
  }

  private parseId(value: string, field: string): number {
    if (!POSITIVE_INT32_ID_PATTERN.test(value)) {
      throw this.business(`${field} không hợp lệ.`);
    }
    return Number(value);
  }

  private createCode(): string {
    const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    return `TM${date}${randomBytes(8).toString("hex").toUpperCase()}`;
  }

  private notFound(): NotFoundException {
    return new NotFoundException(
      apiErrorPayload(ErrorCode.NOT_FOUND, "Không tìm thấy yêu cầu đặt may."),
    );
  }

  private conflict(message: string): ConflictException {
    return new ConflictException(apiErrorPayload(ErrorCode.CONFLICT, message));
  }

  private versionConflict(): ConflictException {
    return new ConflictException(
      apiErrorPayload(
        ErrorCode.VERSION_CONFLICT,
        "Dữ liệu đã thay đổi. Vui lòng tải lại yêu cầu đặt may.",
      ),
    );
  }

  private business(message: string): UnprocessableEntityException {
    return new UnprocessableEntityException(
      apiErrorPayload(ErrorCode.BUSINESS_RULE_VIOLATION, message),
    );
  }
}
