import type { CSSProperties } from "react";

export function dropdownPosition(rect: DOMRect, viewportHeight: number): CSSProperties {
  const below = viewportHeight - rect.bottom - 12;
  const above = rect.top - 12;
  const down = below >= 150 || below >= above;
  return {
    top: down ? rect.bottom + 4 : "auto",
    bottom: down ? "auto" : viewportHeight - rect.top + 4,
    left: rect.left,
    width: rect.width,
    maxHeight: Math.min(280, Math.max(80, down ? below : above)),
  };
}
