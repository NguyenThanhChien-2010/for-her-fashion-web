export function parseProductCodes(value: string): string[] {
  return [...new Set(value.split(",").map(code => code.trim().toUpperCase()).filter(Boolean))];
}

export function productCodes({ baseCode, additionalSkus = [] }: { baseCode: string; additionalSkus?: string[] }) {
  return parseProductCodes([baseCode, ...additionalSkus].join(","));
}

export function variantCodeWithSize(codes: readonly string[], sku: string, sizeCode: string) {
  const key = sku.trim().toUpperCase();
  const size = sizeCode.trim().toUpperCase();
  const code = codes.includes(key) ? key : codes.find(value => value + size === key) ?? sku;
  return `${code} / ${sizeCode}`;
}
