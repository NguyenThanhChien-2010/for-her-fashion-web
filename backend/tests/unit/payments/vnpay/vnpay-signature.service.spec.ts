import { createHmac } from "node:crypto";

import { VnpaySignatureService } from "../../../../src/modules/payments/vnpay/vnpay-signature.service";

describe("VnpaySignatureService", () => {
  const service = new VnpaySignatureService();

  it("sorts, encodes and signs VNPay parameters with HMAC SHA-512", () => {
    const params = {
      ignored: "value",
      vnp_TxnRef: "FH 123",
      vnp_Amount: "35000000",
      vnp_OrderInfo: "Đơn Test",
      vnp_SecureHash: "ignored",
    };
    const canonical =
      "vnp_Amount=35000000&vnp_OrderInfo=%C4%90%C6%A1n+Test&vnp_TxnRef=FH+123";
    const expected = createHmac("sha512", "test-secret")
      .update(canonical, "utf8")
      .digest("hex");

    expect(service.canonicalize(params)).toBe(canonical);
    expect(service.sign(params, "test-secret")).toBe(expected);
    expect(service.verify(params, expected, "test-secret")).toBe(true);
  });

  it("rejects malformed and tampered signatures", () => {
    const params = { vnp_Amount: "35000000", vnp_TxnRef: "FH123" };
    const signature = service.sign(params, "test-secret");

    expect(service.verify(params, "not-hex", "test-secret")).toBe(false);
    expect(
      service.verify(
        { ...params, vnp_Amount: "35000100" },
        signature,
        "test-secret",
      ),
    ).toBe(false);
  });
});
