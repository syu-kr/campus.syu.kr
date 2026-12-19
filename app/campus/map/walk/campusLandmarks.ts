import type { WorldPoint } from "./campusWorld";
import { frame, type Frame, type Vertex, WorldMesh } from "./worldMesh";
import type { WorldLabel } from "./worldLabels";
import { centennialColumns, centennialDoorThreshold, centennialFacadeColumns } from "./centennialEntrance";
import { centennialSouthAxis } from "./centennialGeometry";

export function frontFace(at: Frame, mesh: WorldMesh, x0: number, x1: number, y0: number, y1: number, z: number, color: number) {
  mesh.quad(at(x0, y0, z), at(x0, y1, z), at(x1, y1, z), at(x1, y0, z), color);
}

function glazing(mesh: WorldMesh, at: Frame, x: number, y: number, z: number, width: number, height: number, cols: number, rows: number) {
  const left = x - width / 2, right = x + width / 2;
  frontFace(at, mesh, left, right, y, y + height, z, 0x779997);
  for (let row = 0; row < rows; row++) {
    const base = y + height * row / rows;
    frontFace(at, mesh, left, right, base + height / rows * 0.57, base + height / rows, z - 0.014, 0x9ab3ad);
    frontFace(at, mesh, left, right, base, base + 0.11, z - 0.032, 0x536e70);
  }
  for (let col = 0; col <= cols; col++) {
    const mullion = left + width * col / cols;
    frontFace(at, mesh, mullion - 0.06, mullion + 0.06, y, y + height, z - 0.045, 0x607678);
  }
}

type Building = { id: number | string; points: readonly WorldPoint[]; height: number };

export function specialFacade(b: Building) {
  const hall = Number(b.id) === 381133968;
  if (!hall && Number(b.id) !== 382309963) return;
  // The entrance bays are edges of the surveyed polygon; rounded metres identify their corner nodes.
  function corner(x: number, z: number) {
    return b.points.reduce((best, p) => Math.hypot(p.x - x, p.z - z) < Math.hypot(best.x - x, best.z - z) ? p : best);
  }
  const left = hall ? corner(-208, 465) : corner(-98, 484);
  const right = hall ? corner(-144, 490) : corner(-76, 492);
  const dx = right.x - left.x, dz = right.z - left.z, width = Math.hypot(dx, dz);
  if (width < 1) return;
  const cx = (left.x + right.x) / 2, cz = (left.z + right.z) / 2;
  const at = frame(cx, cz, -Math.atan2(dz, dx));
  function local(p: WorldPoint) {
    return { x: ((p.x - cx) * dx + (p.z - cz) * dz) / width, z: (-(p.x - cx) * dz + (p.z - cz) * dx) / width };
  }
  function face(a: WorldPoint, b: WorldPoint) {
    const A = local(a), B = local(b);
    if (hall) return Math.max(A.z, B.z) < 1.2 && Math.min(A.z, B.z) > -8 && Math.max(Math.abs(A.x), Math.abs(B.x)) <= width / 2 + 0.6;
    const west = Math.max(Math.abs(A.x + width / 2), Math.abs(B.x + width / 2)) < 0.9 &&
      Math.min(A.z, B.z) > -0.7 && Math.max(A.z, B.z) < width * 1.2;
    return Math.max(Math.abs(A.z), Math.abs(B.z)) < 0.7 || west;
  }
  function roof(p: WorldPoint) {
    const localPoint = local(p);
    if (!hall || localPoint.z >= -0.25 || Math.abs(localPoint.x) > width / 2) return p;
    const [x, , z] = at(localPoint.x, 0, 0);
    return { x, z };
  }
  function decorate(mesh: WorldMesh) {
    if (hall) drawHall(mesh, at, width, b.height);
    else drawLibrary(mesh, at, width, b.height);
  }
  function paving(mesh: WorldMesh) {
    if (hall) return;
    const rectangles = [[-width * 0.95, width * 0.63, -8.2, 1], [-width * 1.38, -width * 0.42, -8.2, width * 1.12]];
    for (const [x0, x1, z0, z1] of rectangles) {
      mesh.quad(at(x0, 0.011, z0), at(x0, 0.011, z1), at(x1, 0.011, z1), at(x1, 0.011, z0), 0xd0c8b8);
      for (let x = x0 + 3; x < x1; x += 3) {
        mesh.quad(at(x, 0.012, z0), at(x, 0.012, z1), at(x + 0.09, 0.012, z1), at(x + 0.09, 0.012, z0), 0xb7b3a5);
      }
      for (let z = z0 + 3; z < z1; z += 3) {
        mesh.quad(at(x0, 0.012, z), at(x0, 0.012, z + 0.085), at(x1, 0.012, z + 0.085), at(x1, 0.012, z), 0xb7b3a5);
      }
    }
  }
  const inscription: WorldLabel | undefined = hall ? {
    text: "백주년기념관 Centennial Memorial Hall", center: at(0, b.height * 0.58 + 0.45, -5.235),
    right: [dx / width, dz / width], width: width * 0.22, height: 0.53, color: "#44474a",
  } : undefined;
  return { face, roof, decorate, paving, hall, inscription };
}

export function drawHall(mesh: WorldMesh, at: Frame, w: number, h: number) {
  const stone = 0xdedbd4, trim = 0xf4eee2;
  glazing(mesh, at, 0, 3.15, 4.38, w - 0.9, h - 4.61, 32, 6);
  frontFace(at, mesh, -w / 2, w / 2, 0, 3.17, 4.35, stone);
  for (const x of [-27.6, -23.1, -18.5, 18.5, 23.1, 27.6]) {
    glazing(mesh, at, x, 0.75, 4.29, 1.28, 1.72, 1, 2);
  }
  for (const x of [-7.95, 0, 7.95]) {
    const base = centennialDoorThreshold, doorWidth = x === 0 ? 4.45 : 3.3;
    glazing(mesh, at, x, base, 4.23, doorWidth, 2.68, 4, 1);
    for (const y of [base + 0.035, base + 2.18]) {
      frontFace(at, mesh, x - doorWidth / 2, x + doorWidth / 2, y, y + 0.057, 4.14, 0x929f9b);
    }
    if (x !== 0) continue;
    for (const handle of [-0.28, 0.28]) {
      mesh.box(at, x + handle, base + 0.9, 4.10, 0.047, 0.30, 0.046, 0xb0b5ab);
    }
  }
  for (let row = 1; row <= 3; row++) mesh.box(at, 0, h * row / 4, 4.16, w - 0.6, 0.47, 0.34, stone);
  for (const side of [-1, 1]) mesh.box(at, side * (w / 2 - 1.18), 0, 2.7, 2.3, h, 5.2, stone);

  function portico(width: number, z: number, height: number, depth: number, pairs: readonly number[],
    radius: number, plinthWidth: number, plinthDepth: number, plinthHeight: number) {
    for (const center of pairs) {
      mesh.box(at, center, 0.033, z + 0.72, plinthWidth, plinthHeight, plinthDepth, stone);
      for (const shift of [-0.66, 0.66]) {
        mesh.column(at(center + shift, plinthHeight + 0.033, z + 0.72),
          at(center + shift, height, z + 0.72), radius, 0.89 * radius, trim, 9);
        mesh.box(at, center + shift, height - 0.2, z + 0.72, 2.23 * radius, 0.28, 2.23 * radius, trim);
      }
    }
    mesh.box(at, 0, height, z + depth / 2, width, 0.86, depth, stone);
    mesh.box(at, 0, height + 0.86, z + depth / 2, width + 0.3, 0.22, depth + 0.26, 0xc7c6bf);
    mesh.box(at, 0, height + 1.08, z + depth / 2, width + 0.46, 0.19, depth + 0.44, trim);
  }
  portico(w, 0.27, h - 1.25, 5, centennialFacadeColumns, 0.52, 2.36, 1.5, 0.48);
  portico(centennialSouthAxis.canopyWidth, centennialSouthAxis.canopyFront, h * 0.55, 10.16,
    centennialColumns, 0.48, 2.66, 2.08, 1.02);
}

function drawLibrary(mesh: WorldMesh, at: Frame, w: number, h: number) {
  const brick = 0xad7967, metal = 0x547c76;
  const roof = h + 0.2, half = w * 0.475, depth = w * 0.88;
  glazing(mesh, at, 0, 0.55, 0.4, w * 0.78, h * 0.57, 8, 4);
  for (const side of [-1, 1]) mesh.box(at, side * w * 0.445, 0, 0.65, w * 0.11, h * 0.78, 1.3, brick);
  mesh.box(at, 0, h * 0.64, 0.55, w * 0.99, h * 0.19, 1.1, brick);
  glazing(mesh, at, 0, h * 0.83, 0.2, w * 0.99, h * 0.17, 16, 1);
  // The western edge of the atrium faces the real pedestrian crossing.
  const side: Frame = (x, y, z) => at(-w / 2 + z, y, w * 0.547 - x);
  glazing(mesh, side, 0, 0.42, 0.63, w * 0.9, h * 0.62, 8, 3);
  for (const sign of [-1, 1]) mesh.box(side, sign * w * 0.48, 0, 0.83, w * 0.135, h * 0.82, 1.65, brick);
  mesh.box(side, 0, h * 0.64, 0.63, w * 1.095, h * 0.19, 1.24, brick);
  glazing(mesh, side, 0, h * 0.83, 0.22, w * 1.09, h * 0.17, 15, 1);
  const peak = at(0, roof + w * 0.31, depth * 0.53);
  const eaves = [at(-half, roof, 0.64), at(-half, roof, depth), at(half, roof, depth), at(half, roof, 0.64)];
  for (let face = 0; face < 4; face++) {
    const a = eaves[face], b = eaves[(face + 1) % 4];
    mesh.triangle(a, b, peak, face === 3 ? 0x81b1a4 : 0x75a397);
    function pane(span: number, rise: number): Vertex {
      return [0, 1, 2].map(i => ((1 - span) * a[i] + span * b[i]) * (1 - rise) + peak[i] * rise + (i === 1 ? 0.025 : 0)) as Vertex;
    }
    for (let col = 1; col < 12; col++) {
      mesh.triangle(pane(col / 12 - 0.0038, 0), pane(col / 12 + 0.0038, 0), pane(0.5, 1), metal);
    }
    for (let row = 1; row < 6; row++) {
      const t = row / 6;
      mesh.quad(pane(0, t), pane(1, t), pane(1, t + 0.011), pane(0, t + 0.011), metal);
    }
  }
}
