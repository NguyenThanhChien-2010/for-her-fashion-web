import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import { KiotVietClient } from "../../../../src/modules/kiotviet/client/kiotviet-client.service";
import { OrderKiotVietStatusService } from "../../../../src/modules/orders/lifecycle/order-kiotviet-status.service";
import { KiotVietOrderService } from "../../../../src/modules/kiotviet/orders/kiotviet-order.service";
import { KiotVietOrderPoller } from "../../../../src/modules/kiotviet/sync/kiotviet-order-poller";

function setup(enabled = true) {
  const config = new ConfigService({ KIOT_ENABLED: enabled, KIOT_BRANCH_ID: 5 });
  const findMany = jest.fn().mockResolvedValue([{ orderId: 1 }, { orderId: 2 }]);
  const createMany = jest.fn().mockResolvedValue({});
  const prisma = {
    kiotvietStatusMapping: { createMany },
    kiotvietOrderLink: { findMany, findUnique: async () => ({ kiotvietOrderId: "31" }) },
    $transaction: (fn: (tx: object) => unknown) => fn({}),
  } as unknown as PrismaService;
  const get = jest.fn().mockResolvedValue({
    status: 4, statusValue: "Đã hủy", modifiedDate: "2026-12-22T20:48:09.6130000",
  });
  const apply = jest.fn().mockResolvedValue("UPDATED");
  const orders = new KiotVietOrderService(prisma, { get } as unknown as KiotVietClient,
    config, { apply } as unknown as OrderKiotVietStatusService);
  const poller = new KiotVietOrderPoller(config, prisma, orders);
  return { poller, get, apply, findMany, createMany };
}

describe("KiotViet order polling", () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  it("polls on startup and every minute, isolating failed orders", async () => {
    const { poller, get, apply, findMany, createMany } = setup();
    get.mockRejectedValueOnce(new Error("unavailable"));
    poller.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(59_999);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith({}, 2, 5,
      expect.objectContaining({ modifiedDate: "2026-12-22T20:48:09.613+07:00" }),
      expect.objectContaining({ kind: "CANCELLED", reason: expect.any(String) }));
    await jest.advanceTimersByTimeAsync(1);
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(createMany).toHaveBeenCalledTimes(1);
    poller.onApplicationShutdown();
    await jest.advanceTimersByTimeAsync(60_000);
    expect(findMany).toHaveBeenCalledTimes(2);
  });

  it("does not start overlapping requests", async () => {
    const { poller, get } = setup();
    get.mockReturnValueOnce(new Promise(() => {}));
    poller.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(120_000);
    expect(get).toHaveBeenCalledTimes(1);
    poller.onApplicationShutdown();
  });

  it("leaves disabled integrations untouched", async () => {
    const { poller, createMany, findMany } = setup(false);
    poller.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(60_000);
    expect(createMany).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });
});
