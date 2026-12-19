export const TAILORING_FIT_TYPES = ["FITTED", "STRAIGHT", "PANTS"] as const;
export const PANTS_MEASUREMENTS = ["waistCm", "legOpeningWidthCm", "pantsLengthCm"] as const;
export type TailoringFitType = (typeof TAILORING_FIT_TYPES)[number];

export const TAILORING_SIZES = ["S", "M", "L", "XL", "XXL"] as const;
export type TailoringSize = (typeof TAILORING_SIZES)[number];

export const TAILORING_FABRIC_SOURCES = ["SHOP", "CUSTOMER"] as const;
export type TailoringFabricSource = (typeof TAILORING_FABRIC_SOURCES)[number];
