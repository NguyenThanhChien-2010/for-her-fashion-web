import type { KiotVietProduct } from "../kiotviet.types";

const normalize = (value: string) =>
  value.normalize("NFC").trim().toLocaleLowerCase("vi-VN");

type Options = { color: { name: string }; sizeCode: string };

export function matchesOptions(variant: Options, product: KiotVietProduct) {
  const color = normalize(variant.color.name);
  const size = normalize(variant.sizeCode);
  if (!color || !size) return false;
  let hasColor = false, hasSize = false;
  for (const attribute of product.attributes ?? []) {
    const key = normalize(attribute.attributeName);
    const value = normalize(attribute.attributeValue);
    if (["size", "kích thước"].includes(key)) {
      if (hasSize || value !== size) return false;
      hasSize = true;
    } else if (["color", "màu", "màu sắc"].includes(key)) {
      if (hasColor || value !== color) return false;
      hasColor = true;
    } else return false;
  }
  // Single-color dresses often encode the color in the product name.
  return (hasSize || size === "freesize") &&
    (hasColor || ` ${normalize(product.name)} `.includes(` ${color} `));
}

// Web SKUs can contain generated suffixes unrelated to KiotViet's codes.
// Only discover a link within one exact product family and one color/size.
export function matchInventoryProduct(
  variant: Options & { product: { name: string; baseCode: string } },
  candidates: KiotVietProduct[],
) {
  const name = normalize(variant.product.name);
  const base = normalize(variant.product.baseCode);
  if (!base || !name) return null;
  const family = candidates.filter(p => normalize(p.name) === name);
  const groups = new Set(family.filter(p => normalize(p.code).startsWith(base))
    .map(p => p.masterProductId ?? p.id));
  if (groups.size !== 1) return null;
  const matches = family.filter(p => groups.has(p.masterProductId ?? p.id) && matchesOptions(variant, p));
  return matches.length === 1 ? matches[0] : null;
}

export function branchStock(product: KiotVietProduct, branchId: number) {
  const rows = product.inventories?.filter(row => row.branchId === branchId);
  if (rows?.length !== 1) return null;
  const { onHand, reserved = 0 } = rows[0];
  if (onHand == null || reserved == null ||
      !Number.isInteger(onHand) || onHand < 0 || onHand > 2147483647 ||
      !Number.isSafeInteger(reserved) || reserved < 0) return null;
  return { sourceQuantity: onHand, quantity: Math.max(0, onHand - reserved) };
}
