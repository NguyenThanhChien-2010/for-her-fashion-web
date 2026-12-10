import { Injectable } from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";

@Injectable()
export class VnpaySignatureService {
  sign(params: Readonly<Record<string, string>>, secret: string): string {
    return createHmac("sha512", secret)
      .update(this.canonicalize(params), "utf8")
      .digest("hex");
  }

  verify(
    params: Readonly<Record<string, string>>,
    signature: string,
    secret: string,
  ): boolean {
    if (!/^[a-fA-F0-9]{128}$/.test(signature)) return false;
    const expected = Buffer.from(this.sign(params, secret), "hex");
    const received = Buffer.from(signature, "hex");
    return (
      expected.length === received.length && timingSafeEqual(expected, received)
    );
  }

  canonicalize(params: Readonly<Record<string, string>>): string {
    return Object.keys(params)
      .filter(
        (key) =>
          key.startsWith("vnp_") &&
          key !== "vnp_SecureHash" &&
          key !== "vnp_SecureHashType" &&
          params[key] !== "",
      )
      .sort((left, right) => left.localeCompare(right, "en"))
      .map((key) => `${this.encode(key)}=${this.encode(params[key])}`)
      .join("&");
  }

  private encode(value: string): string {
    return encodeURIComponent(value)
      .replaceAll("%20", "+")
      .replace(
        /[!'()*]/g,
        (character) =>
          `%${character.codePointAt(0)!.toString(16).toUpperCase()}`,
      );
  }
}
