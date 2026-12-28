import { Prisma, TailoringStatus } from "@prisma/client";

import {
  mapTailoring,
  parseHistorySnapshot,
  parseTailoringDetails,
  serializeHistorySnapshot,
  toTailoringDetailsJson,
} from "../../../../../src/modules/tailoring/shared/mappers/tailoring.mapper";

describe("tailoring mapper", () => {
  const details = {
    fitType: "FITTED" as const,
    size: null,
    fabricSource: "SHOP" as const,
    measurements: {
      bustCm: 84,
      waistCm: 66,
      hipCm: 90,
      underBustCm: 27,
      chestWidthCm: 34,
      armholeCm: 38,
      bicepCm: 26,
      sleeveLengthCm: 55,
      waistLengthCm: 40,
      garmentLengthCm: 130,
      pantsLengthCm: 95,
      heightCm: 160,
      weightKg: 50,
    },
    referenceImageFileIds: [11],
    consultationContent: null,
    quoteResult: null,
  };

  it("writes JSON nulls and reads legacy JsonNull placeholders as empty fields", () => {
    const empty = { size: null, consultationContent: null, quoteResult: null };
    expect(toTailoringDetailsJson(details)).toMatchObject(empty);
    expect(parseTailoringDetails({
      ...details, size: "JsonNull", consultationContent: "JsonNull", quoteResult: "JsonNull",
    })).toMatchObject(empty);
  });

  it("preserves the image types even with only a fabric photo", () => {
    for (const kinds of [["FABRIC"], ["SAMPLE"], ["SAMPLE", "FABRIC"]] as const) {
      const stored = toTailoringDetailsJson({
        ...details, referenceImageFileIds: kinds.map((_, i) => 11 + i), referenceImageKinds: [...kinds],
      });
      expect(parseTailoringDetails(stored as Prisma.JsonObject).referenceImageKinds).toEqual(kinds);
    }
  });

  it("maps the persisted request to the M12 response contract", () => {
    const response = mapTailoring(
      {
        id: 3,
        code: "TM20261210ABC",
        userId: 12,
        fullName: "Nguyễn An",
        phone: "0901234567",
        email: "an@example.com",
        garmentType: "Áo dài",
        quantity: 1,
        description: "May lụa",
        details: toTailoringDetailsJson(details) as Prisma.JsonObject,
        status: TailoringStatus.NEW,
        createdAt: new Date("2026-12-10T01:00:00.000Z"),
        kiotOrderCode: null,
        kiotLinkVerifiedAt: null,
        version: 1,
      },
      new Map([
        [
          11,
          {
            id: 11,
            mimeType: "image/jpeg",
            storageKey: "tailoring.jpg",
          },
        ],
      ]),
    );

    expect(response).toMatchObject({
      id: "3",
      accountId: "12",
      status: "NEW",
      fitType: "FITTED",
      size: null,
      fabricSource: "SHOP",
      kiotLinkStatus: "NOT_LINKED",
      referenceImages: [
        {
          fileId: "11",
          mimeType: "image/jpeg",
          url: "/uploads/tailoring.jpg",
        },
      ],
    });
  });

  it("rejects incomplete measurement snapshots instead of returning corrupt data", () => {
    expect(() =>
      parseTailoringDetails({ measurements: { heightCm: 160 } }),
    ).toThrow("Tailoring measurements are missing or invalid.");
  });

  it("round-trips the structured history snapshot", () => {
    const snapshot = {
      action: "QUOTE_RECORDED" as const,
      description: "Đã báo giá.",
      consultationContent: "Khách đã chọn mẫu.",
      quoteResult: "2.500.000đ",
      actorName: "Nhân viên A",
    };
    expect(parseHistorySnapshot(serializeHistorySnapshot(snapshot))).toEqual(
      snapshot,
    );
  });
});
