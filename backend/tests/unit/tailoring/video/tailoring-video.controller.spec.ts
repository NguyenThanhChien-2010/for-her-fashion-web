import { isGuideMp4 } from "../../../../src/modules/tailoring/video/tailoring-video.controller";

describe("MP4 guide upload", () => {
  const ftyp = Buffer.from("0000000c667479706d703432", "hex");
  const moov = Buffer.from("0000000c6d6f6f7664617461", "hex");
  const extended = Buffer.from("000000016d646174000000000000001464617461", "hex");

  it("reads extended mdat before moov", () => {
    expect(isGuideMp4(Buffer.concat([ftyp, extended, moov]))).toBe(true);
  });

  it("accepts a final mdat that extends to EOF", () => {
    const media = Buffer.from("000000006d64617464617461", "hex");
    expect(isGuideMp4(Buffer.concat([ftyp, moov, media]))).toBe(true);
  });

  it("rejects truncated or invalid extended headers", () => {
    expect(isGuideMp4(Buffer.concat([ftyp, moov, extended.subarray(0, 12)]))).toBe(false);
    for (const size of [0n, 15n, 16n, 21n, 0xffffffffffffffffn]) {
      const invalid = Buffer.from(extended);
      invalid.writeBigUInt64BE(size, 8);
      expect(isGuideMp4(Buffer.concat([ftyp, moov, invalid]))).toBe(false);
    }
  });
});
