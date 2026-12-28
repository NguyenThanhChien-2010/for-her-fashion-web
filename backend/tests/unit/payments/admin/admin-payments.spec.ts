import { ValidationPipe } from "@nestjs/common";
import { Prisma, UserRole } from "@prisma/client";
import { ROLES_KEY } from "../../../../src/common/decorators/roles.decorator";
import { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import {
  AdminPaymentsController,
  PaymentListQuery,
} from "../../../../src/modules/payments/admin/admin-payments.controller";
import { AdminPaymentsService } from "../../../../src/modules/payments/admin/admin-payments.service";

const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});
async function parse(input: Record<string, unknown>): Promise<PaymentListQuery> {
  return pipe.transform(input, {
    type: "query",
    metatype: PaymentListQuery,
  }) as Promise<PaymentListQuery>;
}
const model = () => ({
  count: jest.fn().mockResolvedValue(1),
  findMany: jest.fn().mockResolvedValue([]),
});
const tx = { order: model(), payment: model(), tailoringPayment: model() };
const service = new AdminPaymentsService({
  $transaction: (run: (client: typeof tx) => unknown) => run(tx),
} as unknown as PrismaService);

describe("Admin payments", () => {
  it("restricts transaction history to internal roles", () => {
    expect(Reflect.getMetadata(ROLES_KEY, AdminPaymentsController)).toEqual([
      UserRole.ADMIN,
      UserRole.STAFF,
    ]);
  });
  it.each([
    { page: "0" },
    { limit: "101" },
    { createdFrom: "2026-02-30" },
    { source: "INVALID" },
    { status: "OK" },
    { method: "UNKNOWN" },
  ])("rejects invalid query %j", async (input) => {
    await expect(parse(input)).rejects.toThrow();
  });
  it("filters gateway payments in Vietnam time and projects only display fields", async () => {
    tx.payment.findMany.mockResolvedValueOnce([
      {
        id: 5,
        amount: new Prisma.Decimal(550000),
        refundedAmount: new Prisma.Decimal(0),
        order: {
          user: { fullName: "Test" },
          kiotvietLink: { kiotvietCode: "DH123" },
        },
        vnpTransactionNo: "123",
        rawResponse: {},
        payUrl: "private",
      },
    ]);
    const data = await service.list(
      await parse({
        page: "2",
        limit: "10",
        method: "VNPAY",
        createdFrom: "2026-12-01",
        createdTo: "2026-12-01",
      }),
    );
    expect(tx.payment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        where: {
          method: "VNPAY",
          createdAt: {
            gte: new Date("2026-11-30T17:00:00Z"),
            lt: new Date("2026-12-01T17:00:00Z"),
          },
        },
      }),
    );
    expect(data.items[0]).toMatchObject({
      amount: 550000,
      transaction: "123",
      code: "DH123",
    });
    expect(data.items[0]).not.toHaveProperty("rawResponse");
    expect(data.items[0]).not.toHaveProperty("payUrl");
  });
  it("preserves simulated providers", async () => {
    tx.tailoringPayment.findMany.mockResolvedValueOnce([
      {
        request: { code: "TM1", fullName: "Test" },
        provider: "VNPAY_MOCK",
        amount: new Prisma.Decimal(150000),
      },
    ]);
    const data = await service.list(await parse({ source: "TAILORING" }));
    expect(data.items[0]).toMatchObject({ method: "VNPAY_MOCK", code: "TM1" });
    expect(data.pagination).toEqual({ total: 1, page: 1, limit: 20 });
  });
  it("reads COD collection state independently of order status", async () => {
    tx.order.findMany.mockResolvedValueOnce([
      {
        user: { fullName: "Test" },
        paymentStatus: "UNPAID",
        status: "CANCELLED",
        total: new Prisma.Decimal(230000),
      },
    ]);
    const data = await service.list(
      await parse({ source: "COD", status: "UNPAID" }),
    );
    expect(data.items[0]).toMatchObject({
      method: "COD",
      status: "UNPAID",
      orderStatus: "CANCELLED",
    });
  });
  it("rejects swapped date range and incompatible filters", async () => {
    await expect(
      service.list(
        await parse({ createdFrom: "2026-10-01", createdTo: "2026-09-30" }),
      ),
    ).rejects.toThrow();
    await expect(
      service.list(await parse({ source: "COD", status: "SUCCEEDED" })),
    ).rejects.toThrow();
    await expect(
      service.list(await parse({ status: "PAID" })),
    ).rejects.toThrow();
  });
});
