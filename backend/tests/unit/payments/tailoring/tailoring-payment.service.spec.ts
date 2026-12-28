import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { TailoringPaymentService } from "../../../../src/modules/payments/tailoring/tailoring-payment.service";
import { MomoIpnDto } from "../../../../src/modules/payments/momo/dto/momo-payment.dto";

function setup() {
  const ticket = { id: 1, version: 2, status: "QUOTED", quoteAmount: 500001, paidAmount: 0, details: null };
  const entry = { requestId: 1, request: ticket, reference: "TM1", provider: "MOMO", amount: 250001,
    quoteAmount: 500001, paidBefore: 0, status: "PENDING" };
  const tx = {
    $queryRaw: jest.fn(),
    tailoringRequest: {
      findFirst: jest.fn().mockResolvedValue(ticket), update: jest.fn(),
    },
    tailoringHistory: { create: jest.fn() },
    adminNotification: { create: jest.fn() },
    tailoringPayment: {
      findFirst: jest.fn(), findUnique: jest.fn().mockImplementation(({ where }) => where.reference === "TM1" ? entry : null),
      findUniqueOrThrow: jest.fn().mockResolvedValue(entry),
      create: jest.fn().mockImplementation(({ data }) => data),
      update: jest.fn().mockImplementation(({ data }) => Object.assign(entry, data)),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const prisma = { $transaction: (fn: (db: typeof tx) => unknown) => fn(tx), ...tx };
  const momo = { verifyIpn: jest.fn().mockReturnValue(true), orderInfo: () => "ForHer" };
  const vn = { ensureMockEnabled: jest.fn(), verifyCallback: jest.fn().mockReturnValue(true), isMockEnabled: () => false,
    ensureConfigured: jest.fn(), createPaymentUrl: jest.fn().mockReturnValue("https://example.com/pay") };
  const config = { get: () => true, getOrThrow: (key: string) => key === "VNPAY_MOCK_DEMO_URL"
    ? "https://sandbox.vnpayment.vn/tryitnow/Home/CreateOrder" : "https://example.com" };
  const service = new TailoringPaymentService(...[prisma, momo, vn, config] as unknown as ConstructorParameters<typeof TailoringPaymentService>);
  const ipn = { orderId: "TM1", requestId: "TM1", orderInfo: "ForHer", transId: 9, amount: 250001, resultCode: 0 } as MomoIpnDto;
  const create = (plan: "DEPOSIT" | "FULL") => service.create(7, 1, "unique-key", { version: 2, provider: "VNPAY", plan }, "");
  return { service, tx, entry, ticket, momo, vn, ipn, create };
}

describe("Tailoring payments", () => {
  it("records one simulated deposit, then the exact balance, and notifies admins", async () => {
    const { service, tx, ticket, create } = setup();
    const input = { plan: "DEPOSIT", version: 2 } as const;
    const deposit = await service.confirmDemo(7, 1, "deposit", input);
    expect(deposit).toEqual({ status: "DEPOSITED", paidAmount: 250001, simulated: true });
    Object.assign(ticket, deposit, { version: 3 });
    await expect(service.confirmDemo(7, 1, "deposit", input)).rejects.toThrow(ConflictException);
    expect(tx.adminNotification.create).toHaveBeenCalledTimes(1);
    expect(tx.adminNotification.create.mock.calls[0][0].data.title).toContain("Đã cọc (giả lập)");
    tx.tailoringPayment.findFirst.mockResolvedValueOnce({ provider: "VNPAY_MOCK" });
    const full = await service.confirmDemo(7, 1, "balance", { version: 3, plan: "FULL" });
    expect(full).toEqual({ status: "PAID", paidAmount: 500001, simulated: true });
    expect(tx.tailoringPayment.create.mock.calls[1][0].data).toMatchObject({ amount: 250000, provider: "VNPAY_MOCK" });
    expect(tx.adminNotification.create).toHaveBeenCalledTimes(2);
    expect(tx.tailoringHistory.create).toHaveBeenCalledTimes(2);
    ticket.version = 2;
    tx.tailoringPayment.findFirst.mockResolvedValueOnce({ provider: "VNPAY_MOCK" });
    await expect(create("FULL")).rejects.toThrow(ConflictException);
  });

  it("prevents mock confirmation when disabled, for another owner or after real payment", async () => {
    const { service, tx, ticket, vn } = setup();
    const confirm = () => service.confirmDemo(7, 1, "full", { version: 2, plan: "FULL" });
    vn.ensureMockEnabled.mockImplementationOnce(() => { throw new Error("disabled"); });
    await expect(confirm()).rejects.toThrow("disabled");
    tx.tailoringRequest.findFirst.mockResolvedValueOnce(null);
    await expect(confirm()).rejects.toThrow(NotFoundException);
    Object.assign(ticket, { paidAmount: 250001, status: "DEPOSITED" });
    await expect(confirm()).rejects.toThrow(ConflictException);
    expect(tx.tailoringPayment.create).not.toHaveBeenCalled();
  });

  it("simulates a one-time full payment and never calls the gateway", async () => {
    const { service, tx, vn } = setup();
    const result = await service.confirmDemo(7, 1, "full", { version: 2, plan: "FULL" });
    expect(result).toMatchObject({ status: "PAID", paidAmount: 500001 });
    expect(tx.adminNotification.create.mock.calls[0][0].data.actionUrl).toBe("/admin/tailoring-requests/1");
    expect(vn.createPaymentUrl).not.toHaveBeenCalled();
  });

  it("exposes the demo link without creating a real payment in mock mode", async () => {
    const { service, vn, create, tx } = setup();
    expect(service.methods().vnpayDemoUrl).toBeNull();
    vn.isMockEnabled = () => true;
    expect(service.methods()).toMatchObject({
      VNPAY: false, vnpayDemoUrl: "https://sandbox.vnpayment.vn/tryitnow/Home/CreateOrder",
    });
    await expect(create("FULL")).rejects.toThrow("Phương thức thanh toán chưa được bật.");
    expect(tx.tailoringPayment.create).not.toHaveBeenCalled();
  });

  it("rounds the deposit up and charges the exact remainder", async () => {
    const { create, ticket } = setup();
    expect((await create("DEPOSIT")).amount).toBe(250001);
    Object.assign(ticket, { status: "DEPOSITED", paidAmount: 250001 });
    await expect(create("DEPOSIT")).rejects.toThrow(ConflictException);
    expect((await create("FULL")).amount).toBe(250000);
  });

  it("requires ownership, a current quote and no conflicting session", async () => {
    const { create, tx, ticket, vn } = setup();
    tx.tailoringRequest.findFirst.mockResolvedValueOnce(null);
    await expect(create("FULL")).rejects.toThrow(NotFoundException);
    expect(tx.tailoringRequest.findFirst).toHaveBeenCalledWith({ where: { id: 1, userId: 7 } });
    tx.tailoringPayment.findFirst.mockResolvedValueOnce({ provider: "MOMO" });
    await expect(create("FULL")).rejects.toThrow(ConflictException);
    ticket.version++;
    await expect(create("FULL")).rejects.toThrow(ConflictException);
    expect(vn.createPaymentUrl).not.toHaveBeenCalled();
  });

  it("rejects wrong amounts and forged signatures, processes a deposit once", async () => {
    const { service, tx, ipn, momo } = setup();
    momo.verifyIpn.mockReturnValueOnce(false);
    await expect(service.momoIpn(ipn)).rejects.toThrow(ForbiddenException);
    await expect(service.momoIpn({ ...ipn, amount: 1 })).rejects.toThrow(ForbiddenException);
    await service.momoIpn(ipn);
    await service.momoIpn(ipn);
    expect(tx.tailoringRequest.update).toHaveBeenCalledTimes(1);
    expect(tx.tailoringRequest.update.mock.calls[0][0].data).toMatchObject({ status: "DEPOSITED", paidAmount: 250001 });
    expect(tx.tailoringHistory.create).toHaveBeenCalledTimes(1);
  });

  it("records full payment only on signed VNPay confirmation in hundredths of VND", async () => {
    const { service, tx, entry, vn } = setup();
    Object.assign(entry, { provider: "VNPAY", amount: 500001 });
    const data = { vnp_ResponseCode: "00", vnp_TransactionStatus: "00", vnp_TransactionNo: "123",
      vnp_TxnRef: "TM1", vnp_Amount: "50000100" };
    vn.verifyCallback.mockReturnValueOnce(false);
    expect((await service.vnpayIpn(data)).RspCode).toBe("97");
    expect((await service.vnpayIpn({ ...data, vnp_Amount: "500001" })).RspCode).toBe("04");
    expect((await service.vnpayIpn(data)).RspCode).toBe("00");
    expect((await service.vnpayIpn(data)).RspCode).toBe("02");
    expect(tx.tailoringRequest.update.mock.calls[0][0].data).toMatchObject({ status: "PAID", paidAmount: 500001 });
  });

  it("flags late receipts against a changed quote for review", async () => {
    const { service, entry, ticket, ipn } = setup();
    ticket.quoteAmount = 900000;
    await service.momoIpn(ipn);
    expect(entry.status).toBe("UNKNOWN");
  });
});
