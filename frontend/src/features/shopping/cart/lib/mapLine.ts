import type { CartLine } from "../types/cart.types";

export function mapLine(item: CartLine) {
  const image = item.images.find(entry => entry.colorId === item.color.id) ?? item.images[0];
  return {
    ...item, name: item.productName, imageUrl: image?.url ?? "",
    colorName: item.color.name, size: item.size.code, originalPrice: item.originalUnitPrice,
  };
}
