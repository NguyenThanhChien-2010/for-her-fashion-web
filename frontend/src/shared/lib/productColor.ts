interface ProductColorLike {
  name: string;
  hex: string | null;
}

interface ColorMatch {
  label: string;
  hex: string;
  terms: string[];
}

const COLOR_MATCHES: ColorMatch[] = [
  { label: "Ánh mai hồng", hex: "#f2c6d2", terms: ["anh mai hong"] },
  { label: "Cam sữa", hex: "#f5d9c5", terms: ["cam sua"] },
  { label: "Cam nude", hex: "#d9ad92", terms: ["cam nude"] },
  { label: "Cam đào", hex: "#f3a689", terms: ["cam dao"] },
  { label: "Cam đất đậm", hex: "#a95335", terms: ["cam dat dam"] },
  { label: "Vàng nhạt", hex: "#f6e39c", terms: ["vang nhat"] },
  { label: "Vàng đồng", hex: "#b18b46", terms: ["vang dong"] },
  { label: "Xanh navy", hex: "#263652", terms: ["navy", "xanh den"] },
  { label: "Xanh da trời", hex: "#8ab6df", terms: ["xanh da troi"] },
  { label: "Xanh mint", hex: "#a6d5c6", terms: ["xanh mint", "xanh min"] },
  { label: "Ghi", hex: "#9b9da1", terms: ["ghi"] },
  { label: "Hồng sen", hex: "#d72b6a", terms: ["hong sen"] },
  { label: "Hồng phấn", hex: "#efafbd", terms: ["hong phan"] },
  { label: "Hồng đào", hex: "#ed8f9e", terms: ["hong dao"] },
  { label: "Hồng dâu", hex: "#cf5578", terms: ["hong dau"] },
  { label: "Hồng", hex: "#df6f91", terms: ["hong"] },
  { label: "Đỏ tươi", hex: "#d71920", terms: ["do tuoi"] },
  { label: "Đỏ đậm", hex: "#8e1f2d", terms: ["do dam"] },
  { label: "Đỏ cam", hex: "#e64a2e", terms: ["do cam"] },
  { label: "Đỏ", hex: "#b8202e", terms: ["do"] },
  { label: "Cam nhạt", hex: "#efa174", terms: ["cam nhat"] },
  { label: "Cam đậm", hex: "#c86432", terms: ["cam dam"] },
  { label: "Cam đất", hex: "#b96542", terms: ["cam dat"] },
  { label: "Cam", hex: "#e98236", terms: ["cam"] },
  { label: "Vàng", hex: "#e1b82f", terms: ["vang"] },
  { label: "Xanh ngọc", hex: "#32aa9f", terms: ["xanh ngoc"] },
  { label: "Xanh rêu", hex: "#586b3b", terms: ["xanh reu"] },
  { label: "Xanh lá", hex: "#2e8b57", terms: ["xanh la"] },
  { label: "Xanh non", hex: "#8bc86b", terms: ["xanh non"] },
  { label: "Xanh mạ", hex: "#94bd3f", terms: ["xanh ma"] },
  { label: "Xanh biển", hex: "#3478ae", terms: ["xanh bien", "xanh duong"] },
  { label: "Xanh", hex: "#4b8072", terms: ["xanh"] },
  { label: "Tím", hex: "#7657a5", terms: ["tim"] },
  { label: "Trắng", hex: "#f7f7f4", terms: ["trang"] },
  { label: "Kem", hex: "#eadfc8", terms: ["kem"] },
  { label: "Đen", hex: "#171717", terms: ["den"] },
  { label: "Nâu", hex: "#76503c", terms: ["nau"] },
  { label: "Xám", hex: "#888b8d", terms: ["xam"] },
  { label: "Be", hex: "#d6c1a3", terms: ["be"] },
];

function normalizeColorText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase("vi")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function findColor(value: string): ColorMatch | undefined {
  const normalized = ` ${normalizeColorText(value)} `;
  return COLOR_MATCHES.find((color) =>
    color.terms.some((term) => normalized.includes(` ${term} `)),
  );
}

export function resolveProductColor(productName: string, color: ProductColorLike) {
  const normalizedColorName = normalizeColorText(color.name);
  const hasSpecificColorName = normalizedColorName !== "" && normalizedColorName !== "mac dinh";
  const inferred = findColor(hasSpecificColorName ? color.name : productName)
    ?? findColor(productName);

  return {
    name: inferred?.label ?? (hasSpecificColorName ? color.name : "Màu sản phẩm"),
    hex: color.hex?.trim() || inferred?.hex || "#d4d4d4",
  };
}
