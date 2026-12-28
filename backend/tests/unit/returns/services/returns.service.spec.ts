import { UnprocessableEntityException } from "@nestjs/common";
import { ReturnKind, ReturnStatus, UserRole } from "@prisma/client";

import { IdempotencyService } from "../../../../src/common/services/idempotency.service";
import { KiotVietOrderService } from "../../../../src/modules/kiotviet/orders/kiotviet-order.service";
import { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import { ReturnsService } from "../../../../src/modules/returns/services/returns.service";

describe("ReturnsService", () => {
  it("rejects return requests for orders that have not been delivered", async () => {
    const transaction = {
      order: {
        findFirst: jest.fn().mockResolvedValue({
          id: 9,
          status: "SHIPPING",
          items: [],
        }),
      },
      returnRequest: { findFirst: jest.fn(), create: jest.fn() },
    };
    const idempotency = {
      execute: jest.fn(async (_subject, _key, _scope, callback) =>
        callback(transaction),
      ),
    } as unknown as IdempotencyService;
    const service = new ReturnsService(
      {} as PrismaService,
      idempotency,
      {} as KiotVietOrderService,
    );

    await expect(
      service.create(
        {
          orderId: "9",
          type: ReturnKind.REFUND,
          items: [{ orderItemId: "21", quantity: 1 }],
          reason: "Sản phẩm bị lỗi",
        },
        "return-create-key-0001",
        { id: "12", role: UserRole.CUSTOMER },
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(transaction.returnRequest.create).not.toHaveBeenCalled();
  });

  it("does not approve a quantity greater than the customer request", async () => {
    const transaction = {
      returnRequest: {
        findUnique: jest.fn().mockResolvedValue({
          id: 5,
          version: 1,
          status: ReturnStatus.REQUESTED,
          items: [
            {
              id: 50,
              orderItemId: 21,
              quantity: 1,
              orderItem: { sku: "AD10005DOM" },
            },
          ],
        }),
        update: jest.fn(),
      },
      returnRequestItem: { update: jest.fn() },
    };
    const idempotency = {
      execute: jest.fn(async (_subject, _key, _scope, callback) =>
        callback(transaction),
      ),
    } as unknown as IdempotencyService;
    const service = new ReturnsService(
      {} as PrismaService,
      idempotency,
      {} as KiotVietOrderService,
    );

    await expect(
      service.approve(
        "5",
        { version: 1, items: [{ orderItemId: "21", quantity: 2 }] },
        "return-approve-key-0001",
        { id: "2", role: UserRole.STAFF },
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(transaction.returnRequestItem.update).not.toHaveBeenCalled();
  });

  it("replays an idempotent exchange link without calling KiotViet again", async () => {
    const cached = { id: "5", status: ReturnStatus.APPROVED };
    const idempotency = {
      execute: jest.fn().mockResolvedValue(cached),
    } as unknown as IdempotencyService;
    const kiotOrders = {
      getByCode: jest.fn(),
    } as unknown as KiotVietOrderService;
    const service = new ReturnsService(
      {} as PrismaService,
      idempotency,
      kiotOrders,
    );

    await expect(
      service.linkExchange(
        "5",
        { version: 1, kiotOrderCode: "DH-REPLACE-01", note: "Đã xác minh" },
        "return-exchange-key-0001",
        { id: "2", role: UserRole.STAFF },
      ),
    ).resolves.toBe(cached);
    expect(kiotOrders.getByCode).not.toHaveBeenCalled();
  });
});
