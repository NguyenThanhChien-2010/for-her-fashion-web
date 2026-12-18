import * as T from "three";

import { silkUV, silkImage } from "./embroideredSilk";

type Section = [y: number, width: number, depth: number, x?: number, z?: number];
type Position = [number, number, number];
const tau = Math.PI * 2;

function createModel(fitted: boolean, print: T.Texture) {
  const group = new T.Group();
  const piping = new T.MeshStandardMaterial({ color: 0xffbfca, roughness: 0.52 });
  const fabric = new T.MeshPhysicalMaterial({
    map: print,
    side: T.DoubleSide,
    roughness: 0.52,
    sheen: 0.64,
    sheenColor: 0xe3deec,
    sheenRoughness: 0.46,
    specularIntensity: 0.48,
  });
  const brass = new T.MeshStandardMaterial({ color: 0xcda15e, metalness: 0.35, roughness: 0.42 });
  const wood = new T.MeshStandardMaterial({ color: 0xa96933 });
  const add = (geometry: T.BufferGeometry, material: T.Material) => {
    const mesh = new T.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  };
  function oval(material: T.Material, at: Position, size: Position) {
    const mesh = add(new T.SphereGeometry(1, 32, 24), material);
    mesh.position.set(...at);
    mesh.scale.set(...size);
    return mesh;
  }
  function cord(material: T.Material, radius: number, points: Position[], closed = false) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), closed);
    return add(new T.TubeGeometry(curve, 64, radius, 8, closed), material);
  }

  function rim(y: number, a: number, side: number) {
    if (y === 144) return y - 3.2 * Math.max(0, 1 - 3.4 * Math.abs(Math.sin(a / 2)));
    if (y === 98) return y + side * 1.25 * Math.sin(a) + 0.42 * Math.cos(a);
    return y;
  }
  function trim(y: number, x: number, w: number, d: number) {
    const ring = Array.from({ length: 80 }, (_, i): Position => {
      const a = i * tau / 80;
      return [x + w * Math.sin(a), rim(y, a, Math.sign(x)), d * Math.cos(a)];
    });
    cord(piping, 0.39, ring, true);
  }

  // Loft elliptical rings from hem to shoulder. Front and back panels part at the hips.
  function loft(material: T.Material, sections: Section[], panel = 0) {
    const vertices: number[] = [], uv: number[] = [], indices: number[] = [];
    const segments = 80;
    sections.forEach(([y, w, d, x = 0, z = 0], row) => {
      const slit = Math.max(0, Math.min(1, (105 - y) / 20));
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const a = panel ? (u - 0.5) * (Math.PI - slit * 0.14) + (panel < 0 ? Math.PI : 0) : u * tau;
        // Let the pleats widen towards the hem without moving the side seams.
        const drape = panel ? T.MathUtils.smoothstep(94 - y, 0, 88) : 0;
        const phase = a * 12 + 0.48 * Math.sin(y * 0.067 + a * 3);
        const fold = drape * Math.sin(Math.PI * u) *
          (1.18 * Math.sin(phase) + 0.38 * Math.sin(phase * 1.5 + 0.9));
        const hemline = rim(y, a, Math.sign(x)) + drape * (1.6 * (2 * u - 1) ** 2 + 0.32 * fold);
        vertices.push(x + (w + fold * 0.64) * Math.sin(a), hemline, z + (d + fold) * Math.cos(a));
        uv.push(...silkUV(panel, u, y, w));
        if (row && i) {
          const b = row * (segments + 1) + i, p = b - segments - 1;
          indices.push(p - 1, p, b, p - 1, b, b - 1);
        }
      }
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    add(geometry, material);
  }
  const waist = fitted ? 11.7 : 13.7;
  const panels: Section[] = [
    [10, 22, 15], [22, 21.5, 14.6], [53, 20, 13.6], [76, 19, 12.8],
    [88, 18.5, 12.6], [94, 17, 12], [100, waist + 1, 10.6], [105, waist, fitted ? 9 : 10],
    [110, waist + 0.5, 10], [117, 15, 11, 0, 1], [121, 15.7, 12, 0, 1.5],
    [125, 15.5, 11.4, 0, 1], [130, 16.3, 9.5], [134, 17.3, 8.4],
    [137, 15.5, 7.6], [139, 10, 6.7], [140, 5.8, 5.8], [144, 5.5, 5.4],
  ];
  // Subdivide the long panels for smooth folds.
  const rows: Section[] = [];
  panels.forEach((section, i) => {
    const [y, w, d] = section;
    const next = panels[i + 1];
    rows.push(section);
    if (y >= 100) return;
    const steps = Math.ceil((next[0] - y) / 2);
    for (let j = 1; j < steps; j++) {
      const t = j / steps;
      rows.push([T.MathUtils.lerp(y, next[0], t), T.MathUtils.lerp(w, next[1], t), T.MathUtils.lerp(d, next[2], t)]);
    }
  });
  for (const side of [-1, 1]) {
    loft(fabric, rows, side);
    const s = (n: number) => side * n;
    loft(fabric, [[98, 6.9, 6.8, s(23)], [102, 5.85, 5.8, s(22)],
      [107, 4.85, 5.2, s(21)], [112, 4.4, 4.8, s(20)], [128, 5.3, 6.1, s(17.5)],
      [133, 5.1, 5.7, s(16.2)], [136, 4, 4.8, s(15.4)], [137.5, 2, 3.5, s(14)], [138, 0, 0, s(13)]]);
    trim(98, s(23), 6.9, 6.8);
    cord(wood, 1.1, [[0, 144, 0], [s(5), 138, 0], [s(10), 136, 0], [s(17), 132, 0]]);
  }
  trim(144, 0, 5.5, 5.4);
  cord(piping, 0.25, [[-4, 140, 4.3], [-8, 135, 7.7], [-12, 130, 7], [-15.5, 122, 4]]);
  for (let i = 0; i < 3; i++) {
    const y = 135 - i * 2.6;
    const x = -12 - i;
    cord(piping, 0.44, [[x, y, 6.5], [x + 4, y - 1.3, 8.4 + i * 0.4], [x + 9, y - 3, 9.7 + i * 0.95]]);
    oval(piping, [x, y, 6.5], [0.65, 0.65, 0.65]);
  }
  oval(wood, [0, 144, 0], [5.6, 3.3, 2.5]);
  cord(brass, 0.46, [[0, 146, 0], [0, 150, 0], [2.8, 153, 0], [2.3, 156, 0],
    [0, 157, 0], [-2.6, 156, 0], [-3, 154, 0]]);
  group.position.y = -83;
  return {
    group,
    dispose() {
      group.children.forEach(mesh => (mesh as T.Mesh).geometry.dispose());
      for (const material of [fabric, brass, wood, piping, print]) material.dispose();
    },
  };
}

export function mountDress(canvas: HTMLCanvasElement, fitted: boolean) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-90, 90, 90, -90, 1, 600);
  camera.position.set(0, 14, 300);
  camera.lookAt(0, 0, 0);
  let disposed = false;
  const print = new T.TextureLoader().load(silkImage, () => {
    if (!disposed) draw();
  });
  print.colorSpace = T.SRGBColorSpace;
  print.anisotropy = 4;
  const model = createModel(fitted, print);
  scene.add(model.group, new T.HemisphereLight(0xfffaff, 0xe3d3c7, 1.36));
  for (const [x, y, z, strength, color] of [
    [-5, 4, 4, 2.5, 0xfff7ed],
    [3, 3, -4, 2.9, 0xe7efff],
    [4, 1, 4, 0.56, 0xfffafa],
  ]) {
    const light = new T.DirectionalLight(color, strength);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const draw = () => renderer.render(scene, camera);
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const half = Math.max(81, 34 * h / w);
    camera.left = -(camera.right = half * w / h);
    camera.bottom = -(camera.top = half);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  });
  resize.observe(canvas);
  const rotation = model.group.rotation;
  let turnFrame = 0;
  return {
    turn(delta: number) {
      rotation.y = (rotation.y + delta) % tau;
      if (!turnFrame) {
        turnFrame = requestAnimationFrame(() => {
          turnFrame = 0;
          draw();
        });
      }
      return rotation.y;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(turnFrame);
      resize.disconnect();
      model.dispose();
      renderer.dispose();
    },
  };
}
