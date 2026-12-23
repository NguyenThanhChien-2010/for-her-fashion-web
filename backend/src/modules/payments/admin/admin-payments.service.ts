import { BadRequestException, Injectable } from "@nestjs/common";
import { PaymentStatus, Prisma, TransactionStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { displayOrderCode } from "../../kiotviet/web-codes";
import { localMidnight } from "../../orders/tracking/admin-order-filters";
import type { PaymentListQuery } from "./admin-payments.controller";

const orderFields = {
  id: true,
  user: { select: { fullName: true } },
  kiotvietLink: { select: { kiotvietCode: true } },
} satisfies Prisma.OrderSelect;

function transactionStatus(status: PaymentListQuery["status"]) {
  if (!status || Object.hasOwn(TransactionStatus, status))
    return status as TransactionStatus | undefined;
  throw new BadRequestException("Trạng thái giao dịch không hợp lệ.");
}

@Injectable()
export class AdminPaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PaymentListQuery) {
    const { page, limit, source, method, status, q, createdFrom, createdTo } =
      query;
    const start = createdFrom && localMidnight(createdFrom);
    const end = createdTo && localMidnight(createdTo);
    if (start && end && start > end)
      throw new BadRequestException("Khoảng ngày không hợp lệ.");
    const createdAt = {
      ...(start && { gte: start }),
      ...(end && { lt: new Date(end.getTime() + 86400000) }),
    };
    const direction =
      query.sort === "OLDEST" ? ("asc" as const) : ("desc" as const);
    const paging = {
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ createdAt: direction }, { id: direction }],
    };
    if (paging.skip > 2147483647)
      throw new BadRequestException("Trang vượt giới hạn.");
    const text = { contains: q?.trim().replace(/[\\%_]/g, String.raw`\$&`) };
    const orderSearch: Prisma.OrderWhereInput = {
      OR: [
        { code: text },
        { kiotvietLink: { kiotvietCode: text } },
        { user: { fullName: text } },
      ],
    };
    const result = <T>(total: number, items: T[]) => ({
      items,
      pagination: { page, limit, total },
    });

    return this.prisma.$transaction(
      async (tx) => {
        if (source === "COD") {
          if (method || (status && !Object.hasOwn(PaymentStatus, status)))
            throw new BadRequestException("Bộ lọc COD không hợp lệ.");
          const where: Prisma.OrderWhereInput = {
            paymentMethod: "COD",
            paymentStatus: status as PaymentStatus | undefined,
            createdAt,
            ...(q && orderSearch),
          };
          const total = await tx.order.count({ where });
          const rows = await tx.order.findMany({
            where,
            ...paging,
            select: {
              ...orderFields,
              total: true,
              createdAt: true,
              paymentStatus: true,
              status: true,
            },
          });
          return result(
            total,
            rows.map((o) => ({
              id: o.id,
              targetId: o.id,
              code: displayOrderCode(o.kiotvietLink?.kiotvietCode),
              customer: o.user.fullName,
              amount: o.total.toNumber(),
              createdAt: o.createdAt,
              method: "COD",
              status: o.paymentStatus,
              orderStatus: o.status,
            })),
          );
        }
        const state = transactionStatus(status);
        if (source === "TAILORING") {
          const where: Prisma.TailoringPaymentWhereInput = {
            createdAt,
            provider: method,
            status: state,
            ...(q && {
              OR: [
                { reference: text },
                { gatewayKey: text },
                {
                  request: {
                    OR: [
                      { code: text },
                      { kiotOrderCode: text },
                      { fullName: text },
                    ],
                  },
                },
              ],
            }),
          };
          const total = await tx.tailoringPayment.count({ where });
          const rows = await tx.tailoringPayment.findMany({
            where,
            ...paging,
            select: {
              id: true,
              requestId: true,
              reference: true,
              provider: true,
              status: true,
              amount: true,
              createdAt: true,
              verifiedAt: true,
              gatewayKey: true,
              request: { select: { code: true, fullName: true } },
            },
          });
          return result(
            total,
            rows.map((p) => ({
              id: p.id,
              targetId: p.requestId,
              code: p.request.code,
              customer: p.request.fullName,
              amount: p.amount.toNumber(),
              createdAt: p.createdAt,
              method: p.provider,
              status: p.status,
              reference: p.reference,
              transaction: p.gatewayKey?.split(":").at(-1) ?? null,
              verifiedAt: p.verifiedAt,
            })),
          );
        }
        if (method === "VNPAY_MOCK")
          throw new BadRequestException("Phương thức không hợp lệ.");
        const where: Prisma.PaymentWhereInput = {
          createdAt,
          method: method ?? { in: ["MOMO", "VNPAY"] },
          status: state,
          ...(q && {
            OR: [
              { momoOrderId: text },
              { momoTransId: text },
              { vnpTxnRef: text },
              { vnpTransactionNo: text },
              { order: orderSearch },
            ],
          }),
        };
        const total = await tx.payment.count({ where });
        const rows = await tx.payment.findMany({
          where,
          ...paging,
          select: {
            id: true,
            orderId: true,
            method: true,
            status: true,
            amount: true,
            createdAt: true,
            verifiedAt: true,
            momoOrderId: true,
            momoTransId: true,
            vnpTxnRef: true,
            vnpTransactionNo: true,
            refundedAmount: true,
            order: { select: orderFields },
          },
        });
        return result(
          total,
          rows.map((p) => ({
            id: p.id,
            targetId: p.orderId,
            code: displayOrderCode(p.order.kiotvietLink?.kiotvietCode),
            customer: p.order.user.fullName,
            amount: p.amount.toNumber(),
            createdAt: p.createdAt,
            method: p.method,
            status: p.status,
            reference: p.momoOrderId ?? p.vnpTxnRef,
            transaction: p.momoTransId ?? p.vnpTransactionNo,
            verifiedAt: p.verifiedAt,
            refundedAmount: p.refundedAmount.toNumber(),
          })),
        );
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}
