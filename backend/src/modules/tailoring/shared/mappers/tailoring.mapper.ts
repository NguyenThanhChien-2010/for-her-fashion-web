import { Prisma, TailoringStatus } from "@prisma/client";

import {
  TAILORING_FABRIC_SOURCES,
  TAILORING_FIT_TYPES,
  PANTS_MEASUREMENTS,
  TAILORING_SIZES,
  type TailoringFabricSource,
  type TailoringFitType,
  type TailoringSize,
} from "../tailoring.types";

export interface TailoringMeasurements {
  bustCm: number | null;
  waistCm: number | null;
  hipCm: number | null;
  underBustCm: number | null;
  chestWidthCm: number | null;
  armholeCm: number | null;
  bicepCm: number | null;
  sleeveLengthCm: number | null;
  waistLengthCm: number | null;
  garmentLengthCm: number | null;
  pantsLengthCm: number | null;
  legOpeningWidthCm?: number | null;
  heightCm: number | null;
  weightKg: number | null;
}

export interface TailoringDetails {
  expectedCompletionDate?: string | null;
  fitType: TailoringFitType;
  size: TailoringSize | null;
  fabricSource: TailoringFabricSource;
  address?: string | null;
  measurements: TailoringMeasurements;
  referenceImageFileIds: number[];
  referenceImageKinds?: ("SAMPLE" | "FABRIC")[];
  consultationContent: string | null;
  quoteResult: string | null;
}

export interface TailoringFile {
  id: number;
  mimeType: string;
  storageKey: string;
}

export interface TailoringRecord {
  payments?: readonly { id: number }[];
  id: number;
  code: string;
  userId: number;
  fullName: string;
  phone: string;
  email: string | null;
  garmentType: string;
  quantity: number;
  description: string;
  details: Prisma.JsonValue | null;
  status: TailoringStatus;
  createdAt: Date;
  kiotOrderCode: string | null;
  kiotLinkVerifiedAt: Date | null;
  quoteAmount?: Prisma.Decimal | null;
  paidAmount?: Prisma.Decimal;
  version: number;
}

export type TailoringHistoryAction =
  | "REQUEST_CREATED"
  | "CONSULTATION_UPDATED"
  | "QUOTE_RECORDED"
  | "QUOTE_ADJUSTED"
  | "PAYMENT_RECEIVED"
  | "KIOT_ORDER_LINKED"
  | "CANCELLED";

export interface TailoringHistorySnapshot {
  action: TailoringHistoryAction;
  description: string;
  consultationContent: string | null;
  quoteResult: string | null;
  actorName: string;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Earlier requests serialized nested Prisma.JsonNull values as the string "JsonNull".
const nullableString = (value: unknown): string | null =>
  typeof value === "string" && value !== "JsonNull" ? value : null;

const positiveNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;

function enumValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  if (value === undefined) return fallback;
  if (typeof value === "string" && allowed.includes(value as T)) {
    return value as T;
  }
  throw new TypeError("Tailoring details contain an invalid enum value.");
}

function nullableSize(value: unknown): TailoringSize | null {
  if (value === undefined || value === null || value === Prisma.JsonNull || value === "JsonNull") {
    return null;
  }
  if (
    typeof value === "string" &&
    TAILORING_SIZES.includes(value as TailoringSize)
  ) {
    return value as TailoringSize;
  }
  throw new TypeError("Tailoring size is invalid.");
}

export function parseConsultation(value: Prisma.JsonValue | null) {
  const source = isObject(value) ? value : {};
  return {
    consultationContent: nullableString(source.consultationContent),
    quoteResult: nullableString(source.quoteResult),
  };
}

export function parseTailoringDetails(
  value: Prisma.JsonValue | null,
): TailoringDetails {
  const source = isObject(value) ? value : {};
  const rawMeasurements = isObject(source.measurements)
    ? source.measurements
    : {};
  const heightCm = positiveNumber(rawMeasurements.heightCm);
  const weightKg = positiveNumber(rawMeasurements.weightKg);
  const fitType = enumValue(source.fitType, TAILORING_FIT_TYPES, "FITTED");
  const size = nullableSize(source.size);
  const bySize = fitType === "STRAIGHT" && size !== null && Object.values(rawMeasurements).every(value => value == null);
  const invalid = fitType === "PANTS"
    ? PANTS_MEASUREMENTS.some(key => positiveNumber(rawMeasurements[key]) === null)
    : !bySize && (heightCm === null || weightKg === null);
  if (invalid) {
    throw new TypeError("Tailoring measurements are missing or invalid.");
  }
  const rawFileIds = Array.isArray(source.referenceImageFileIds)
    ? source.referenceImageFileIds
    : [];
  const referenceImageFileIds = rawFileIds.filter(
    (id): id is number => Number.isSafeInteger(id) && Number(id) > 0,
  );
  const kinds = source.referenceImageKinds;
  return {
    // Defaults keep requests created before this contract extension readable.
    fitType,
    size,
    fabricSource: enumValue(
      source.fabricSource,
      TAILORING_FABRIC_SOURCES,
      "CUSTOMER",
    ),
    measurements: {
      bustCm: positiveNumber(rawMeasurements.bustCm),
      waistCm: positiveNumber(rawMeasurements.waistCm),
      hipCm: positiveNumber(rawMeasurements.hipCm),
      underBustCm: positiveNumber(rawMeasurements.underBustCm),
      chestWidthCm: positiveNumber(rawMeasurements.chestWidthCm),
      armholeCm: positiveNumber(rawMeasurements.armholeCm),
      bicepCm: positiveNumber(rawMeasurements.bicepCm),
      sleeveLengthCm: positiveNumber(rawMeasurements.sleeveLengthCm),
      waistLengthCm: positiveNumber(rawMeasurements.waistLengthCm),
      garmentLengthCm: positiveNumber(rawMeasurements.garmentLengthCm),
      pantsLengthCm: positiveNumber(rawMeasurements.pantsLengthCm),
      ...(fitType === "PANTS" && { legOpeningWidthCm: positiveNumber(rawMeasurements.legOpeningWidthCm) }),
      heightCm,
      weightKg,
    },
    referenceImageFileIds,
    ...(Array.isArray(kinds) && kinds.length === rawFileIds.length &&
      kinds.length === referenceImageFileIds.length &&
      kinds.every((kind): kind is "SAMPLE" | "FABRIC" => kind === "SAMPLE" || kind === "FABRIC")
      ? { referenceImageKinds: kinds } : {}),
    ...parseConsultation(value),
    expectedCompletionDate: nullableString(source.expectedCompletionDate),
    address: nullableString(source.address),
  };
}

export function toTailoringDetailsJson(
  details: TailoringDetails,
): Prisma.InputJsonObject {
  return {
    fitType: details.fitType,
    size: details.size,
    fabricSource: details.fabricSource,
    address: details.address ?? null,
    measurements: details.measurements,
    referenceImageFileIds: details.referenceImageFileIds,
    ...(details.referenceImageKinds && { referenceImageKinds: details.referenceImageKinds }),
    consultationContent: details.consultationContent,
    quoteResult: details.quoteResult,
    expectedCompletionDate: details.expectedCompletionDate ?? null,
  } as unknown as Prisma.InputJsonObject;
}

export function mapTailoring(
  request: TailoringRecord,
  files: ReadonlyMap<number, TailoringFile>,
) {
  const details = parseTailoringDetails(request.details);
  return {
    id: String(request.id),
    code: request.code,
    accountId: String(request.userId),
    fullName: request.fullName,
    phone: request.phone,
    email: request.email ?? "",
    address: details.address ?? null,
    garmentType: request.garmentType,
    quantity: request.quantity,
    fitType: details.fitType,
    size: details.size,
    fabricSource: details.fabricSource,
    measurements: details.measurements,
    referenceImages: details.referenceImageFileIds.flatMap((fileId, index) => {
      const file = files.get(fileId);
      return file
        ? [
            {
              fileId: String(file.id),
              ...(details.referenceImageKinds && { kind: details.referenceImageKinds[index] }),
              mimeType: file.mimeType,
              url: `/uploads/${file.storageKey}`,
            },
          ]
        : [];
    }),
    note: request.description || null,
    status: request.status,
    quoteAmount: request.quoteAmount?.toNumber() ?? null,
    expectedCompletionDate: details.expectedCompletionDate ?? null,
    paidAmount: request.paidAmount?.toNumber() ?? 0,
    simulated: !!request.payments?.length,
    consultationContent: details.consultationContent,
    quoteResult: details.quoteResult,
    createdAt: request.createdAt.toISOString(),
    kiotOrderCode: request.kiotOrderCode,
    kiotLinkStatus: request.kiotLinkVerifiedAt ? "LINKED" : "NOT_LINKED",
    kiotLinkedAt: request.kiotLinkVerifiedAt?.toISOString() ?? null,
    version: request.version,
  };
}

export function serializeHistorySnapshot(
  snapshot: TailoringHistorySnapshot,
): string {
  return JSON.stringify(snapshot);
}

export function parseHistorySnapshot(
  note: string | null,
): TailoringHistorySnapshot {
  if (!note) throw new TypeError("Tailoring history snapshot is missing.");
  const value = JSON.parse(note) as unknown;
  if (!isObject(value))
    throw new TypeError("Tailoring history snapshot is invalid.");
  const { action, description, consultationContent, quoteResult, actorName } =
    value;
  const actions: TailoringHistoryAction[] = [
    "REQUEST_CREATED",
    "CONSULTATION_UPDATED",
    "QUOTE_RECORDED",
    "QUOTE_ADJUSTED",
    "PAYMENT_RECEIVED",
    "KIOT_ORDER_LINKED",
    "CANCELLED",
  ];
  if (
    typeof action !== "string" ||
    !actions.includes(action as TailoringHistoryAction) ||
    typeof description !== "string" ||
    typeof actorName !== "string"
  ) {
    throw new TypeError("Tailoring history snapshot is invalid.");
  }
  return {
    action: action as TailoringHistoryAction,
    description,
    consultationContent: nullableString(consultationContent),
    quoteResult: nullableString(quoteResult),
    actorName,
  };
}
