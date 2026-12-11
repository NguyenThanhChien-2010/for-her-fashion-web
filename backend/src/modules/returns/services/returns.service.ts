import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import {
  Prisma,
  RefundBasis,
  ReturnKind,
  ReturnStatus,
  TransactionStatus,
  UserRole,
} from "@prisma/client";
import { randomUUID } from "node:crypto";

import { apiErrorPayload, ErrorCode } from "../../../common/errors/api-error";
import {
  hashIdempotencyRequest,
  IdempotencyService,
} from "../../../common/services/idempotency.service";
import { KiotVietOrderService } from "../../kiotviet/orders/kiotviet-order.service";
import { PrismaService } from "../../prisma/prisma.service";
import {
  AdminReturnQueryDto,
  ExchangeLinkDto,
  ReturnApproveDto,
  ReturnCreateDto,
  ReturnListQueryDto,
  ReturnReceiptDto,
  VersionActionDto,
} from "../dto/return.dto";
import {
  returnInclude,
  ReturnRecord,
  toAdminReturnListItem,
  toReturnResponse,
} from "../mappers/return.mapper";

export interface ReturnActor {
  id: number | string;
  role: UserRole;
}

@Injectable()
export class ReturnsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idempotency: IdempotencyService,
    private readonly kiotOrders: KiotVietOrderService,
  ) {}

  async create(dto: ReturnCreateDto, key: string, actor: ReturnActor) {
    const userId = this.parseId(String(actor.id), "userId");
    const orderId = this.parseId(dto.orderId, "orderId");
    const fileIds = (dto.imageFileIds ?? []).map((id) =>
      this.parseId(id, "imageFileId"),
    );
    this.assertUniqueItems(dto.items.map((item) => item.orderItemId));

    return this.idempotency.execute(
      String(userId),
      key,
      "returns.create",
      async (tx) => {
        const order = await tx.order.findFirst({
          where: { id: orderId, userId },
          include: { items: true },
        });
        if (!order) throw this.notFound("Không tìm thấy đơn hàng.");
        if (order.status !== "DELIVERED") {
          throw this.business("Chỉ đơn đã giao mới được yêu cầu đổi trả.");
        }
        if (
          await tx.returnRequest.findFirst({
            where: { orderId, activeSlot: 1 },
            select: { id: true },
          })
        ) {
          throw this.conflict(
            "Đơn hàng đang có một yêu cầu đổi trả được xử lý.",
          );
        }

        const orderItems = new Map(order.items.map((item) => [item.id, item]));
        const lines: Array<{ orderItemId: number; quantity: number }> = [];
        for (const line of dto.items) {
          const orderItemId = this.parseId(line.orderItemId, "orderItemId");
          const orderItem = orderItems.get(orderItemId);
          if (!orderItem) {
            throw this.business("Dòng sản phẩm không thuộc đơn hàng đã chọn.");
          }
          const used = await tx.returnRequestItem.aggregate({
            where: {
              orderItemId,
              request: {
                status: { in: [ReturnStatus.RECEIVED, ReturnStatus.COMPLETED] },
              },
            },
            _sum: { acceptedQuantity: true },
          });
          const remaining =
            orderItem.quantity - (used._sum.acceptedQuantity ?? 0);
          if (line.quantity > remaining) {
            throw this.business(
              `Số lượng đổi trả của SKU ${orderItem.sku} vượt số lượng còn lại.`,
            );
          }
          lines.push({ orderItemId, quantity: line.quantity });
        }
        await this.assertFiles(tx, fileIds, userId);

        const request = await tx.returnRequest.create({
          data: {
            code: this.createCode(),
            orderId,
            userId,
            requestType: dto.type,
            reason: dto.reason,
            items: { create: lines },
            images: { create: fileIds.map((fileId) => ({ fileId })) },
            history: {
              create: {
                toStatus: ReturnStatus.REQUESTED,
                actorId: userId,
                note: "REQUEST_CREATED: Khách hàng gửi yêu cầu đổi trả.",
              },
            },
          },
          include: returnInclude,
        });
        const response = toReturnResponse(request);
        return {
          statusCode: 201,
          data: response as unknown as Prisma.JsonObject,
        };
      },
      hashIdempotencyRequest({ ...dto, imageFileIds: dto.imageFileIds ?? [] }),
    );
  }

  async listMine(userIdValue: number | string, query: ReturnListQueryDto) {
    const userId = this.parseId(String(userIdValue), "userId");
    const where = { userId };
    const [items, total] = await Promise.all([
      this.prisma.returnRequest.findMany({
        where,
        include: returnInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.returnRequest.count({ where }),
    ]);
    return {
      items: items.map(toReturnResponse),
      pagination: { page: query.page, limit: query.limit, total },
    };
  }

  async getMine(returnIdValue: string, userIdValue: number | string) {
    const request = await this.prisma.returnRequest.findFirst({
      where: {
        id: this.parseId(returnIdValue, "returnId"),
        userId: this.parseId(String(userIdValue), "userId"),
      },
      include: returnInclude,
    });
    if (!request) throw this.notFound("Không tìm thấy yêu cầu đổi trả.");
    return toReturnResponse(request);
  }

  async listAdmin(query: AdminReturnQueryDto) {
    const where: Prisma.ReturnRequestWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { requestType: query.type } : {}),
      ...(query.q
        ? {
            OR: [
              { code: { contains: query.q } },
              { order: { code: { contains: query.q } } },
              { user: { fullName: { contains: query.q } } },
            ],
          }
        : {}),
      ...this.createdRange(query.createdFrom, query.createdTo),
    };
    const [items, total] = await Promise.all([
      this.prisma.returnRequest.findMany({
        where,
        include: returnInclude,
        orderBy: [
          { createdAt: query.sort === "OLDEST" ? "asc" : "desc" },
          { id: query.sort === "OLDEST" ? "asc" : "desc" },
        ],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.returnRequest.count({ where }),
    ]);
    return {
      items: items.map(toAdminReturnListItem),
      pagination: { page: query.page, limit: query.limit, total },
    };
  }

  async getAdmin(returnIdValue: string) {
    return toReturnResponse(await this.findRequest(this.prisma, returnIdValue));
  }

  async history(returnIdValue: string, query: ReturnListQueryDto) {
    const returnId = this.parseId(returnIdValue, "returnId");
    if (
      !(await this.prisma.returnRequest.findUnique({ where: { id: returnId } }))
    ) {
      throw this.notFound("Không tìm thấy yêu cầu đổi trả.");
    }
    const [rows, total] = await Promise.all([
      this.prisma.returnHistory.findMany({
        where: { requestId: returnId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.returnHistory.count({ where: { requestId: returnId } }),
    ]);
    const actorIds = [
      ...new Set(rows.flatMap((row) => (row.actorId ? [row.actorId] : []))),
    ];
    const actors = await this.prisma.user.findMany({
      where: { id: { in: actorIds } },
      select: { id: true, fullName: true },
    });
    const names = new Map(actors.map((actor) => [actor.id, actor.fullName]));
    return {
      items: rows.map((row) => ({
        id: String(row.id),
        returnId: String(row.requestId),
        action: this.historyAction(row.note, row.toStatus),
        status: row.toStatus,
        description: this.historyDescription(row.note),
        actorId: row.actorId ? String(row.actorId) : null,
        actorName: row.actorId
          ? (names.get(row.actorId) ?? "Hệ thống")
          : "Hệ thống",
        occurredAt: row.createdAt.toISOString(),
      })),
      pagination: { page: query.page, limit: query.limit, total },
    };
  }

  async approve(
    returnIdValue: string,
    dto: ReturnApproveDto,
    key: string,
    actor: ReturnActor,
  ) {
    const returnId = this.parseId(returnIdValue, "returnId");
    const actorId = this.parseId(String(actor.id), "actorId");
    this.assertUniqueItems(dto.items.map((item) => item.orderItemId));
    return this.idempotency.execute(
      String(actorId),
      key,
      `returns.${returnId}.approve`,
      async (tx) => {
        const current = await this.findRequest(tx, String(returnId));
        this.assertVersion(current.version, dto.version);
        if (current.status !== ReturnStatus.REQUESTED) {
          throw this.conflict("Chỉ yêu cầu mới gửi mới được duyệt.");
        }
        const approvals = new Map(
          dto.items.map((item) => [
            this.parseId(item.orderItemId, "orderItemId"),
            item.quantity,
          ]),
        );
        if (approvals.size !== current.items.length) {
          throw this.business("Phải duyệt số lượng cho toàn bộ dòng yêu cầu.");
        }
        for (const item of current.items) {
          const quantity = approvals.get(item.orderItemId);
          if (!quantity || quantity > item.quantity) {
            throw this.business(
              `Số lượng duyệt của SKU ${item.orderItem.sku} không hợp lệ.`,
            );
          }
          await tx.returnRequestItem.update({
            where: { id: item.id },
            data: { approvedQuantity: quantity, reservedQuantity: quantity },
          });
        }
        await tx.returnRequest.update({
          where: { id: returnId },
          data: {
            status: ReturnStatus.APPROVED,
            adminNote: dto.note,
            version: { increment: 1 },
            history: {
              create: {
                fromStatus: current.status,
                toStatus: ReturnStatus.APPROVED,
                actorId,
                note: `APPROVED: ${dto.note ?? "Đã duyệt yêu cầu."}`,
              },
            },
          },
        });
        const response = toReturnResponse(
          await this.findRequest(tx, String(returnId)),
        );
        return {
          statusCode: 200,
          data: response as unknown as Prisma.JsonObject,
        };
      },
      hashIdempotencyRequest({ ...dto }),
    );
  }

  async reject(
    returnIdValue: string,
    dto: VersionActionDto,
    key: string,
    actor: ReturnActor,
  ) {
    const returnId = this.parseId(returnIdValue, "returnId");
    const actorId = this.parseId(String(actor.id), "actorId");
    return this.idempotency.execute(
      String(actorId),
      key,
      `returns.${returnId}.reject`,
      async (tx) => {
        const current = await this.findRequest(tx, String(returnId));
        this.assertVersion(current.version, dto.version);
        if (
          !(
            [ReturnStatus.REQUESTED, ReturnStatus.APPROVED] as ReturnStatus[]
          ).includes(current.status)
        ) {
          throw this.conflict("Trạng thái hiện tại không thể từ chối.");
        }
        await tx.returnRequestItem.updateMany({
          where: { requestId: returnId },
          data: { reservedQuantity: 0 },
        });
        await tx.returnRequest.update({
          where: { id: returnId },
          data: {
            status: ReturnStatus.REJECTED,
            activeSlot: null,
            adminNote: dto.reason,
            version: { increment: 1 },
            history: {
              create: {
                fromStatus: current.status,
                toStatus: ReturnStatus.REJECTED,
                actorId,
                note: `REJECTED: ${dto.reason}`,
              },
            },
          },
        });
        const response = toReturnResponse(
          await this.findRequest(tx, String(returnId)),
        );
        return {
          statusCode: 200,
          data: response as unknown as Prisma.JsonObject,
        };
      },
      hashIdempotencyRequest({ ...dto }),
    );
  }

  async recordReceipt(
    returnIdValue: string,
    dto: ReturnReceiptDto,
    key: string,
    actor: ReturnActor,
  ) {
    const returnId = this.parseId(returnIdValue, "returnId");
    const actorId = this.parseId(String(actor.id), "actorId");
    this.assertUniqueItems(dto.items.map((item) => item.orderItemId));
    return this.idempotency.execute(
      String(actorId),
      key,
      `returns.${returnId}.receipt`,
      async (tx) => {
        const current = await this.findRequest(tx, String(returnId));
        this.assertVersion(current.version, dto.version);
        if (
          !(
            [ReturnStatus.APPROVED, ReturnStatus.RECEIVED] as ReturnStatus[]
          ).includes(current.status)
        ) {
          throw this.conflict("Yêu cầu chưa được duyệt để kiểm nhận.");
        }
        const lines = new Map(
          dto.items.map((line) => [
            this.parseId(line.orderItemId, "orderItemId"),
            line,
          ]),
        );
        let acceptedAmount = new Prisma.Decimal(0);
        const receiptItems: Prisma.ReturnReceiptItemCreateWithoutReceiptInput[] =
          [];
        for (const item of current.items) {
          const line = lines.get(item.orderItemId);
          if (!line) continue;
          this.validateReceiptLine(item, line);
          const unitNet = new Prisma.Decimal(item.orderItem.netAmount).div(
            item.orderItem.quantity,
          );
          const amount = unitNet.mul(line.acceptedQuantity);
          acceptedAmount = acceptedAmount.plus(amount);
          receiptItems.push({
            receivedQuantity: line.receivedQuantity,
            acceptedQuantity: line.acceptedQuantity,
            resalableQuantity: line.resalableQuantity,
            netAmountDelta: amount,
            requestItem: { connect: { id: item.id } },
          });
          await tx.returnRequestItem.update({
            where: { id: item.id },
            data: {
              receivedQuantity: { increment: line.receivedQuantity },
              acceptedQuantity: { increment: line.acceptedQuantity },
              resalableQuantity: { increment: line.resalableQuantity },
              reservedQuantity: { decrement: line.acceptedQuantity },
              inspectionNote: line.reason ?? dto.note ?? null,
            },
          });
        }
        if (
          receiptItems.length === 0 ||
          dto.items.every((line) => line.receivedQuantity === 0)
        ) {
          throw this.business(
            "Phiếu kiểm nhận phải có ít nhất một sản phẩm thực nhận.",
          );
        }
        const receipt = await tx.returnReceipt.create({
          data: {
            requestId: returnId,
            operationKey: `M11:${returnId}:${key}`,
            receivedAt: new Date(),
            actorId,
            note: dto.note,
            items: { create: receiptItems },
          },
        });
        await tx.returnRequest.update({
          where: { id: returnId },
          data: {
            status: ReturnStatus.RECEIVED,
            version: { increment: 1 },
            history: {
              create: {
                fromStatus: current.status,
                toStatus: ReturnStatus.RECEIVED,
                actorId,
                note: `RECEIPT_RECORDED: ${dto.note ?? "Đã ghi nhận hàng thực nhận."}`,
              },
            },
          },
        });
        if (current.requestType === ReturnKind.REFUND && acceptedAmount.gt(0)) {
          await this.createRefundObligation(
            tx,
            current,
            receipt.id,
            acceptedAmount,
            actorId,
          );
        }
        const response = toReturnResponse(
          await this.findRequest(tx, String(returnId)),
        );
        return {
          statusCode: 202,
          data: response as unknown as Prisma.JsonObject,
        };
      },
      hashIdempotencyRequest({ ...dto }),
    );
  }

  async linkExchange(
    returnIdValue: string,
    dto: ExchangeLinkDto,
    key: string,
    actor: ReturnActor,
  ) {
    const returnId = this.parseId(returnIdValue, "returnId");
    const actorId = this.parseId(String(actor.id), "actorId");
    return this.idempotency.execute(
      String(actorId),
      key,
      `returns.${returnId}.exchange-link`,
      async (tx) => {
        const current = await this.findRequest(tx, String(returnId));
        this.assertVersion(current.version, dto.version);
        if (current.requestType !== ReturnKind.EXCHANGE) {
          throw this.business(
            "Chỉ yêu cầu đổi hàng mới được liên kết đơn thay thế.",
          );
        }
        if (
          !(
            [ReturnStatus.APPROVED, ReturnStatus.RECEIVED] as ReturnStatus[]
          ).includes(current.status)
        ) {
          throw this.conflict(
            "Yêu cầu chưa ở trạng thái cho phép liên kết đơn đổi.",
          );
        }
        const snapshot = await this.kiotOrders.getByCode(
          dto.kiotOrderCode.trim(),
        );
        await tx.returnRequest.update({
          where: { id: returnId },
          data: {
            replacementKiotOrderId: String(snapshot.id),
            version: { increment: 1 },
            history: {
              create: {
                fromStatus: current.status,
                toStatus: current.status,
                actorId,
                note: `EXCHANGE_ORDER_LINKED: ${dto.kiotOrderCode} - ${dto.note}`,
              },
            },
          },
        });
        const response = toReturnResponse(
          await this.findRequest(tx, String(returnId)),
        );
        return {
          statusCode: 202,
          data: response as unknown as Prisma.JsonObject,
        };
      },
      hashIdempotencyRequest({ ...dto }),
    );
  }

  private async createRefundObligation(
    tx: Prisma.TransactionClient,
    request: ReturnRecord,
    receiptId: number,
    amount: Prisma.Decimal,
    actorId: number,
  ) {
    const payment = request.order.payments.find(
      (item) => item.status === TransactionStatus.SUCCEEDED,
    );
    if (!payment) return;
    const refund = await tx.refund.create({
      data: {
        orderId: request.orderId,
        paymentId: payment.id,
        returnRequestId: request.id,
        basisType: RefundBasis.RETURN,
        basisKey: `RETURN:${request.id}:RECEIPT:${receiptId}`,
        amount,
        reservedAmount: amount,
        reason: `Hoàn tiền cho phiếu nhận hàng ${receiptId}`,
        requestedBy: actorId,
      },
    });
    await tx.returnHistory.create({
      data: {
        requestId: request.id,
        fromStatus: ReturnStatus.RECEIVED,
        toStatus: ReturnStatus.RECEIVED,
        actorId,
        note: `REFUND_CREATED: ${refund.id}`,
      },
    });
  }

  private validateReceiptLine(
    item: ReturnRecord["items"][number],
    line: ReturnReceiptDto["items"][number],
  ) {
    if (
      line.acceptedQuantity > line.receivedQuantity ||
      line.resalableQuantity > line.acceptedQuantity ||
      item.receivedQuantity + line.receivedQuantity > item.approvedQuantity ||
      item.acceptedQuantity + line.acceptedQuantity >
        item.receivedQuantity + line.receivedQuantity ||
      item.resalableQuantity + line.resalableQuantity >
        item.acceptedQuantity + line.acceptedQuantity
    ) {
      throw this.business(
        `Số lượng kiểm nhận của SKU ${item.orderItem.sku} không hợp lệ.`,
      );
    }
    if (line.acceptedQuantity < line.receivedQuantity && !line.reason?.trim()) {
      throw this.business(
        `Cần ghi lý do cho phần không chấp nhận của SKU ${item.orderItem.sku}.`,
      );
    }
  }

  private findRequest(
    client: PrismaService | Prisma.TransactionClient,
    value: string,
  ) {
    return client.returnRequest
      .findUnique({
        where: { id: this.parseId(value, "returnId") },
        include: returnInclude,
      })
      .then((request) => {
        if (!request) throw this.notFound("Không tìm thấy yêu cầu đổi trả.");
        return request;
      });
  }

  private async assertFiles(
    tx: Prisma.TransactionClient,
    fileIds: number[],
    userId: number,
  ) {
    if (fileIds.length === 0) return;
    const count = await tx.file.count({
      where: { id: { in: fileIds }, purpose: "RETURN", uploadedBy: userId },
    });
    if (count !== fileIds.length) {
      throw this.business(
        "Ảnh đổi trả không hợp lệ hoặc không thuộc người gửi.",
      );
    }
  }

  private createdRange(
    from?: string,
    to?: string,
  ): Prisma.ReturnRequestWhereInput {
    if (!from && !to) return {};
    const createdAt: Prisma.DateTimeFilter = {};
    if (from) createdAt.gte = new Date(`${from}T00:00:00+07:00`);
    if (to) {
      const end = new Date(`${to}T00:00:00+07:00`);
      end.setUTCDate(end.getUTCDate() + 1);
      createdAt.lt = end;
    }
    if (createdAt.gte && createdAt.lt && createdAt.gte >= createdAt.lt) {
      throw new BadRequestException(
        apiErrorPayload(
          ErrorCode.VALIDATION_ERROR,
          "createdFrom phải trước hoặc bằng createdTo.",
        ),
      );
    }
    return { createdAt };
  }

  private assertUniqueItems(ids: string[]) {
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException(
        apiErrorPayload(
          ErrorCode.VALIDATION_ERROR,
          "orderItemId không được trùng.",
        ),
      );
    }
  }

  private assertVersion(actual: number, expected: number) {
    if (actual !== expected) {
      throw new ConflictException(
        apiErrorPayload(
          ErrorCode.VERSION_CONFLICT,
          "Dữ liệu đổi trả đã thay đổi.",
        ),
      );
    }
  }

  private createCode() {
    const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    return `DT${date}${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
  }

  private parseId(value: string, field: string) {
    if (!/^[1-9][0-9]*$/.test(value)) {
      throw new BadRequestException(
        apiErrorPayload(ErrorCode.VALIDATION_ERROR, `${field} không hợp lệ.`),
      );
    }
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id > 2_147_483_647) {
      throw new BadRequestException(
        apiErrorPayload(
          ErrorCode.VALIDATION_ERROR,
          `${field} vượt phạm vi hỗ trợ.`,
        ),
      );
    }
    return id;
  }

  private historyAction(note: string | null, status: ReturnStatus) {
    const prefix = note?.split(":", 1)[0];
    if (prefix) return prefix;
    return status === ReturnStatus.REQUESTED ? "REQUEST_CREATED" : status;
  }

  private historyDescription(note: string | null) {
    if (!note) return "Cập nhật trạng thái yêu cầu đổi trả.";
    const separator = note.indexOf(":");
    return separator >= 0 ? note.slice(separator + 1).trim() : note;
  }

  private notFound(message: string) {
    return new NotFoundException(apiErrorPayload(ErrorCode.NOT_FOUND, message));
  }

  private conflict(message: string) {
    return new ConflictException(apiErrorPayload(ErrorCode.CONFLICT, message));
  }

  private business(message: string) {
    return new UnprocessableEntityException(
      apiErrorPayload(ErrorCode.BUSINESS_RULE_VIOLATION, message),
    );
  }
}
