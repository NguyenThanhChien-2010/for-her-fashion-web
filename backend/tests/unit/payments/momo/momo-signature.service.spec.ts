import { createHmac } from "node:crypto";

import { MomoSignatureService } from "../../../../src/modules/payments/momo/momo-signature.service";

describe("MomoSignatureService", () => {
  const service = new MomoSignatureService();

  it("creates the expected HMAC SHA-256 signature", () => {
    const raw = "accessKey=test&amount=350000&orderId=FH123";
    const secret = "secret-for-unit-test";
    const expected = createHmac("sha256", secret)
      .update(raw, "utf8")
      .digest("hex");

    expect(service.sign(raw, secret)).toBe(expected);
    expect(service.verify(raw, expected, secret)).toBe(true);
  });

  it("rejects malformed and tampered signatures", () => {
    const raw = "amount=350000";
    const signature = service.sign(raw, "secret-for-unit-test");

    expect(service.verify(`${raw}0`, signature, "secret-for-unit-test")).toBe(
      false,
    );
    expect(service.verify(raw, "not-hex", "secret-for-unit-test")).toBe(false);
  });
});
