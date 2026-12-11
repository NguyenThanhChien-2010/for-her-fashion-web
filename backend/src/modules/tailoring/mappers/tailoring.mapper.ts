import { Prisma, TailoringStatus } from "@prisma/client";

import {
  TAILORING_FABRIC_SOURCES,
  TAILORING_FIT_TYPES,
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
  heightCm: number;
  weightKg: number;
}

export interface TailoringDetails {
  fitType: TailoringFitType;
  size: TailoringSize | null;
  fabricSource: TailoringFabricSource;
  measurements: TailoringMeasurements;
  referenceImageFileIds: number[];
  consultationContent: string | null;
  quoteResult: string | null;
}

export interface TailoringFile {
  id: number;
  mimeType: string;
  storageKey: string;
}

export interface TailoringRecord {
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
  version: number;
}

export type TailoringHistoryAction =
  | "REQUEST_CREATED"
  | "CONSULTATION_UPDATED"
  | "QUOTE_RECORDED"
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

const nullableString = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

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
  if (value === undefined || value === null || value === Prisma.JsonNull) {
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

export function parseTailoringDetails(
  value: Prisma.JsonValue | null,
): TailoringDetails {
  const source = isObject(value) ? value : {};
  const rawMeasurements = isObject(source.measurements)
    ? source.measurements
    : {};
  const heightCm = positiveNumber(rawMeasurements.heightCm);
  const weightKg = positiveNumber(rawMeasurements.weightKg);
  if (heightCm === null || weightKg === null) {
    throw new TypeError("Tailoring measurements are missing or invalid.");
  }
  const rawFileIds = Array.isArray(source.referenceImageFileIds)
    ? source.referenceImageFileIds
    : [];
  const referenceImageFileIds = rawFileIds.filter(
    (id): id is number => Number.isSafeInteger(id) && Number(id) > 0,
  );
  return {
    // Defaults keep requests created before this contract extension readable.
    fitType: enumValue(source.fitType, TAILORING_FIT_TYPES, "FITTED"),
    size: nullableSize(source.size),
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
      heightCm,
      weightKg,
    },
    referenceImageFileIds,
    consultationContent: nullableString(source.consultationContent),
    quoteResult: nullableString(source.quoteResult),
  };
}

export function toTailoringDetailsJson(
  details: TailoringDetails,
): Prisma.InputJsonObject {
  return {
    fitType: details.fitType,
    size: details.size ?? Prisma.JsonNull,
    fabricSource: details.fabricSource,
    measurements: details.measurements,
    referenceImageFileIds: details.referenceImageFileIds,
    consultationContent: details.consultationContent ?? Prisma.JsonNull,
    quoteResult: details.quoteResult ?? Prisma.JsonNull,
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
    garmentType: request.garmentType,
    quantity: request.quantity,
    fitType: details.fitType,
    size: details.size,
    fabricSource: details.fabricSource,
    measurements: details.measurements,
    referenceImages: details.referenceImageFileIds.flatMap((fileId) => {
      const file = files.get(fileId);
      return file
        ? [
            {
              fileId: String(file.id),
              mimeType: file.mimeType,
              url: `/uploads/${file.storageKey}`,
            },
          ]
        : [];
    }),
    note: request.description || null,
    status: request.status,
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
