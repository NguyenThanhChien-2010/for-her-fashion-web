export const silkImage = "/assets/ao-dai-hoa-xam.png";

// Sample the fabric inside the 1344 × 756 reference, away from the edges,
// hanger and fasteners. The neckline and frog closures are separate meshes.
export function silkUV(panel: number, u: number, y: number, width: number): [number, number] {
  const across = 2 * u - 1;
  if (!panel) return [(166 + across * 64) / 1344, 1 - (596 - (y - 98) * 4) / 756];
  const center = panel > 0 ? 166 : 1178;
  const x = center + Math.sin(across * 1.32) * width * 3.75;
  const row = 659 - (y - 10) * (panel > 0 ? 3.31 : 3.8);
  return [x / 1344, 1 - row / 756];
}
