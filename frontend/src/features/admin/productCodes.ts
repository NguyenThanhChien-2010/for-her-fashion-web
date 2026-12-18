export function parseProductCodes(value: string): string[] {
  return [...new Set(value.split(",").map(code => code.trim().toUpperCase()).filter(Boolean))];
}
