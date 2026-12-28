import { ConfigService } from "@nestjs/config";
import { PaymentMethod, PaymentStatus } from "@prisma/client";

import type { OrderKiotVietStatusService } from "../../../../src/modules/orders/lifecycle/order-kiotviet-status.service";
import type { PrismaService } from "../../../../src/modules/prisma/prisma.service";
import type { KiotVietClient } from "../../../../src/modules/kiotviet/client/kiotviet-client.service";
import { KiotVietOrderService } from "../../../../src/modules/kiotviet/orders/kiotviet-order.service";
import type { OrderForKiotViet } from "../../../../src/modules/kiotviet/orders/kiotviet-order.mapper";

const order: OrderForKiotViet = {
  id: 1,
  code: "FH-001",
  userId: 12,
  createdAt: new Date("2026-12-09T08:00:00.000Z"),
  paymentMethod: PaymentMethod.COD,
  paymentStatus: PaymentStatus.UNPAID,
  total: 450000,
  discountAmount: 0,
  shippingFee: 30000,
  note: null,
  shipName: "Nguyễn Thành Chiến",
  shipPhone: "0901234567",
  shipEmail: "chien@example.com",
  shipAddress: "Hậu Giang",
  shipWard: null,
  shipDistrict: null,
  shipProvince: "Hậu Giang",
  items: [
    {
      sku: "AO10760M",
      productName: "Áo bà ba",
      quantity: 1,
      unitPrice: 420000,
      discountAmount: 0,
      variant: { kiotvietVariantId: "41219637" },
    },
  ],
};

describe("KiotVietOrderService buildCreateRequest", () => {
  function service(get: jest.Mock) {
    const client = { get } as unknown as KiotVietClient;
    const config = new ConfigService({
      KIOT_BRANCH_ID: 201681,
      KIOT_TEST_MODE: true,
    });
    return new KiotVietOrderService(
      {} as PrismaService,
      client,
      config,
      {} as OrderKiotVietStatusService,
    );
  }

  it("waits for pending customer linking instead of creating another customer", async () => {
    const get = jest.fn();
    await expect(service(get).buildCreateRequest({
      ...order,
      user: { memberProfile: { sourceSyncStatus: "PENDING", customerSyncDueAt: new Date(),
        sourceCustomerCode: null, sourceCustomerId: null } },
    })).rejects.toMatchObject({ retryable: true });
    expect(get).not.toHaveBeenCalled();
  });

  it("adds the KiotViet sale tax to every order detail", async () => {
    const get = jest.fn().mockResolvedValue({ id: 41219637, code: "SOURCE-M", saleTax: { taxId: 6 } });

    const request = await service(get).buildCreateRequest(order);

    expect(get).toHaveBeenCalledWith("/products/41219637");
    expect(request.orderDetails[0]?.productCode).toBe("SOURCE-M");
    expect(request.orderDetails[0]?.OrderDetailTaxs).toEqual([{ TaxId: 6 }]);
    expect(request.makeInvoice).toBe(false);
  });

  it("rejects a product without a valid KiotViet sale tax", async () => {
    const get = jest.fn().mockResolvedValue({ id: 41219637, code: "AO10760M", saleTax: null });

    await expect(service(get).buildCreateRequest(order)).rejects.toThrow(
      "SKU AO10760M chưa có mức thuế bán hàng hợp lệ trên KiotViet.",
    );
  });
});
