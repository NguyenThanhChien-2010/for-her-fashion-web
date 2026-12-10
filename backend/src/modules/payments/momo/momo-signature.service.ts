import { Injectable } from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";

@Injectable()
export class MomoSignatureService {
  sign(rawData: string, secretKey: string): string {
    return createHmac("sha256", secretKey)
      .update(rawData, "utf8")
      .digest("hex");
  }

  verify(rawData: string, signature: string, secretKey: string): boolean {
    if (!/^[a-fA-F0-9]{64}$/.test(signature)) return false;
    const expected = Buffer.from(this.sign(rawData, secretKey), "hex");
    const received = Buffer.from(signature, "hex");
    return (
      expected.length === received.length && timingSafeEqual(expected, received)
    );
  }
}
