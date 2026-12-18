// Photo coordinates in the original 1344 × 756 strip. Keep all views on the
// hanger axis, even when the visible silhouette is asymmetric.
const centers = [115, 296, 444, 584, 764, 941, 1083, 1239];
const edges = [16, 214, 387, 494, 664, 866, 1032, 1144, 1325];
export const width = 200;
export const height = 530;
const top = 114;

export function wrap(position: number) {
  return (position % centers.length + centers.length) % centers.length;
}

// Project each horizontal section between corresponding landmarks. A sleeve
// occludes the bodice in profile, then reveals the opposite panel as it turns.
function section(view: number, y: number, left: number, right: number, sign: number) {
  const profile = view === 2 || view === 6;
  const diagonal = view % 2 === 1;
  const span = right - left;
  const axis = sign * (view === 2 ? 2 : 1);
  if (y >= 328) {
    if (profile) return [left, axis - 5, axis + 5, right];
    return [left, right - (diagonal ? 7 : 0), right, right];
  }
  if (y < 186) return [left, right];

  const cuff = Math.max(0, Math.min(1, (y - 195) / 117));
  if (profile) {
    const halfSleeve = 12 + 6 * cuff;
    const center = Math.max(left + halfSleeve, Math.min(right - halfSleeve, axis));
    return [left, left, center - halfSleeve, center + halfSleeve, right];
  }
  const near = Math.min(span * 0.32, 18 + 25 * cuff);
  const far = diagonal ? near * 0.65 : near;
  return [left, left + far, right - near, right, right];
}

function contours(pixels: Uint8ClampedArray, stride: number, view: number, sign: number) {
  const center = centers[view];
  return Array.from({ length: height }, (_, row) => {
    const y = top + row;
    // Follow the row above the hem and cuffs so their curved tips keep their shape.
    const sampleY = y > 620 ? 620 : y > 315 && y < 328 ? 315 : y;
    const alpha = (x: number) => pixels[(sampleY * stride + x) * 4 + 3];
    let l = edges[view], r = edges[view + 1] - 1;
    while (l < center && alpha(l) < 128) l++;
    while (r > center && alpha(r) < 128) r--;
    const a = Math.max(-width / 2, l - center - 1);
    const b = Math.min(width / 2, r - center + 2);
    return section(view, y, sign > 0 ? a : -b, sign > 0 ? b : -a, sign);
  });
}

export function createRotation(canvas: HTMLCanvasElement, photo: HTMLImageElement) {
  const source = document.createElement("canvas");
  const stride = source.width = photo.naturalWidth;
  source.height = photo.naturalHeight;
  const read = source.getContext("2d")!;
  read.drawImage(photo, 0, 0);
  const pixels = read.getImageData(0, 0, stride, source.height).data;
  const ctx = canvas.getContext("2d")!;
  const frame = ctx.createImageData(width, height);
  const output = frame.data;
  // Work from a full view toward a profile in each quadrant. Mirror coordinates
  // for the opposite shoulder, never the print or the fasteners.
  const quadrants = [0, 4, 4, 8].map((start, q) => {
    const sign = q % 2 ? -1 : 1;
    return [0, 1, 2].map(step => {
      const view = wrap(start + sign * step);
      return { center: centers[view], rows: contours(pixels, stride, view, sign) };
    });
  });

  return (position: number) => {
    const angle = wrap(position);
    if (Number.isInteger(angle)) {
      const left = edges[angle], span = edges[angle + 1] - left;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(photo, left, top, span, height, width / 2 + left - centers[angle], 0, span, height);
      return;
    }
    const q = Math.floor(angle / 2);
    const sign = q % 2 ? -1 : 1;
    const local = sign > 0 ? angle - q * 2 : (q + 1) * 2 - angle;
    const step = Math.min(1, Math.floor(local));
    const a = quadrants[q][step], b = quadrants[q][step + 1];
    const t = local - step;
    const fade = Math.min(1, Math.max(0, (t - 0.22) / 0.56));
    const mix = fade * fade * (3 - 2 * fade);
    // The apparent width changes slowest at the front, back and side.
    const phase = step ? t + 0.42 * t * (1 - t) : t - 0.42 * t * (1 - t);
    output.fill(0);
    for (let row = 0; row < height; row++) {
      const from = a.rows[row], to = b.rows[row];
      const base = (row + top) * stride;
      for (let i = 1; i < from.length; i++) {
        const da = from[i] - from[i - 1], db = to[i] - to[i - 1];
        const start = from[i - 1] + (to[i - 1] - from[i - 1]) * phase;
        const length = da + (db - da) * phase;
        if (length <= 0) continue;
        // Project the curved fabric within each panel. Its center moves more
        // than its silhouette. Hidden panels use only the view that sees them.
        const depth = row < 72 || i !== (from.length === 4 ? 1 : 2) ? 0 : 0.15;
        const blend = da === 0 ? 1 : db === 0 ? 0 : mix;
        // At the point where a hidden panel opens up, tuck the transparent
        // margin of the neighboring photo behind it to avoid a slit.
        const insetA = step && i === from.length - 2 ? Math.min(3, t * 22) : 0;
        const insetB = step && i === 2 && to.length === 5 ? Math.min(3, (1 - t) * 22) : 0;
        for (let x = Math.ceil(start - 0.5); x + 0.5 < start + length; x++) {
          const u = (x + 0.5 - start) / length;
          const z = depth * 4 * u * (1 - u);
          const ax = a.center + sign * (from[i - 1] + (da - insetA) * (u + z * t)) - 0.5;
          const bx = b.center + sign * (to[i - 1] + insetB + (db - insetB) * (u - z * (1 - t))) - 0.5;
          const ai = (base + Math.floor(ax)) * 4, bi = (base + Math.floor(bx)) * 4;
          const dst = (row * width + width / 2 + (sign > 0 ? x : -x - 1)) * 4;
          const fa = ax - Math.floor(ax), fb = bx - Math.floor(bx);
          for (let c = 0; c < 4; c++) {
            const p = pixels[ai + c] * (1 - fa) + pixels[ai + c + 4] * fa;
            const s = pixels[bi + c] * (1 - fb) + pixels[bi + c + 4] * fb;
            output[dst + c] = p + (s - p) * blend;
          }
        }
      }
    }
    ctx.putImageData(frame, 0, 0);
  };
}
