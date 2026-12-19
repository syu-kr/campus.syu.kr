import type { WorldPoint } from "./campusWorld";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// 1212021400/1405: climb from the lane to the visible fence line only.
// Heights and tread spacing are estimates, independent of the court interior.
const foot = { x: -234.2, z: 688.45 };
const yaw = Math.atan2(-4.76, 12.3), at = frame(foot.x, foot.z, yaw);
const count = 11, tread = 0.56, rise = 0.15, half = 1.16;
const landing = count * tread, top = count * rise, end = 8.4;
const stoneApron = 1.68;
const point = ([x, , z]: Vertex): WorldPoint => ({ x, z });
const lane = (x: number, z: number, rearX: number, rearZ: number, y: number) => ({
  toe: [x, 0.05, z] as Vertex, crest: [rearX, y, rearZ] as Vertex,
});
const side = (u: number) => ({ toe: at(u, 0.05, 0), crest: at(u, top, landing) });
const west = [
  lane(-299.4, 693.8, -299.1, 702.4, 0.21), lane(-283.5, 693.8, -283.2, 700.4, 0.32),
  lane(-267.7, 692.1, -267.3, 698.1, 0.57), lane(-250.2, 690.6, -250.0, 696.1, 1.16),
  lane(-242.4, 689.6, -243.6, 695.4, top), side(-half),
];
const east = [side(half), lane(-225.7, 685.16, -228.6, 692.9, 0.22)];
const fence = [...west.map(s => s.crest), at(-half, top, end), at(half, top, end)];
const lamp = { x: -241.6, z: 689.76 };
const vergeLamp = { x: -283.4, z: 693.89 };
const vergeBench = frame(-294.7, 694.43, 0.14);
const wall = [{ x: -345.5, z: 682.6 }, { x: -337.2, z: 685.4 }, { x: -331.4, z: 683.3 },
  { x: -322, z: 684.2 }, { x: -316.3, z: 687.8 }];
// The opposing portable hoops are visible together in Kakao 1467 and 1463.
// Keep both bases on the apron, out of the through lane along the bank.
const baskets = [{ x: -359.35, z: 659.8 }, { x: -338.3, z: 678.9 }];
const axis = Math.atan2(baskets[1].x - baskets[0].x, baskets[1].z - baskets[0].z);
const pads = baskets.map(({ x, z }, i) => frame(x, z, axis + i * Math.PI));
const edges = (line: WorldPoint[]) => line.slice(1).map((b, i) => ({ points: [line[i], b] }));

export const facultyBankFootprints = [
  ...[west, east].map(s => ({ points: [...s.map(v => point(v.toe)), ...s.map(v => point(v.crest)).reverse()] })),
  { points: [vergeLamp, { x: vergeLamp.x + 0.13, z: vergeLamp.z }] },
  { points: [-1, 1].flatMap(side => [point(vergeBench(side * 0.86, 0, -side * 0.25)),
    point(vergeBench(side * 0.86, 0, side * 0.25))]) },
  ...edges(fence.map(point)), ...edges(wall),
  ...pads.map(pad => ({ points: [-1, 1].flatMap(s => [
    point(pad(s * 0.57, 0, -0.71 - s * 0.97)), point(pad(s * 0.57, 0, -0.71 + s * 0.97)),
  ]) })),
  { points: [lamp, { x: lamp.x + 0.13, z: lamp.z }] },
];

export function facultyBankHeight(x: number, z: number) {
  if (x < -240 || x > -232 || z < 687 || z > 698) return;
  const dx = x - foot.x, dz = z - foot.z;
  const u = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const v = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  if (Math.abs(u) <= half && v >= 0 && v <= end) return Math.min(top, (1 + Math.floor(v / tread)) * rise);
  if (Math.abs(u) <= half && v >= -stoneApron && v < 0) return 0.043;
}

function drawScreen(mesh: WorldMesh, a: Vertex, b: Vertex) {
  const length = Math.hypot(a[0] - b[0], a[2] - b[2]);
  const posts = Math.ceil(length / 2.95);
  const p = (t: number, y: number): Vertex => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]) + y,
    a[2] + t * (b[2] - a[2])];
  for (const [low, high, color] of [[0.1, 0.18, 0x456c5c], [0.32, 1.52, 0x268662],
    [1.92, 3.09, 0x379776], [3.22, 3.28, 0x385f4c]]) {
    mesh.quad(p(0, low), p(0, high), p(1, high), p(1, low), color);
  }
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    mesh.column(p(t, 0), p(t, 3.32), 0.047, 0.047, 0x496659, 4, false);
  }
}

function drawWesternBend(mesh: WorldMesh) {
  mesh.batch("solid", baskets[1]);
  for (let i = 1; i < wall.length; i++) {
    const a = wall[i - 1], b = wall[i];
    mesh.quad([a.x, 0, a.z], [a.x, 4.9, a.z], [b.x, 4.9, b.z], [b.x, 0, b.z], 0x89877a);
    mesh.quad([a.x, 4.9, a.z], [a.x - 2, 5.42, a.z + 4], [b.x - 2, 5.42, b.z + 4], [b.x, 4.9, b.z], 0x667949);
  }
  for (const pad of pads) {
    mesh.box(pad, 0, 0.04, -0.71, 1.14, 0.29, 1.94, 0x456388);
    mesh.column(pad(0, 0.3, 0), pad(0, 2.76, 0), 0.55, 0.23, 0x315789, 5);
    mesh.column(pad(0, 0.26, -1.48), pad(0, 2.72, 0), 0.065, 0.065, 0xd3cfc2, 4, false);
    mesh.column(pad(0, 2.68, 0), pad(0, 3.23, 1.65), 0.14, 0.09, 0xe1dfd4, 4, false);
    // Open centre of the clear backboard, with a pale perimeter and brace.
    for (const side of [-1, 1]) {
      mesh.box(pad, side * 0.89, 3, 1.65, 0.055, 1.07, 0.045, 0xe4e1d6);
      mesh.box(pad, 0, 3.51 + side * 0.52, 1.65, 1.8, 0.055, 0.045, 0xe4e1d6);
      mesh.column(pad(0, 2.7, 0), pad(0.87 * side, 4, 1.64), 0.042, 0.025, 0xd6d6d0, 3, false);
    }
    const rim = (i: number, y: number) => pad(0.24 * Math.cos(i * Math.PI / 5), y, 1.91 + 0.24 * Math.sin(i * Math.PI / 5));
    for (let i = 0; i < 10; i++) mesh.quad(rim(i, 3.04), rim(i, 3.09), rim(i + 1, 3.09), rim(i + 1, 3.04), 0xb95239);
  }
  const stripe = frame(-300.4, 690.27, 0.095);
  mesh.batch("ground");
  // Faded key and sideline paint, visible between the baskets in 1453 / 1449.
  const length = Math.hypot(baskets[1].x - baskets[0].x, baskets[1].z - baskets[0].z);
  const line = (pad: typeof pads[number], x: number, z: number, w: number, d: number) =>
    mesh.quad(pad(x, 0.053, z), pad(x, 0.053, z + d), pad(x + w, 0.053, z + d), pad(x + w, 0.053, z), 0xc5c2b5);
  for (const pad of pads) {
    line(pad, -4.45, 0.75, 8.9, 0.06);
    line(pad, -2, 6.2, 4, 0.06);
    for (const side of [-1, 1]) line(pad, 2 * side, 0.75, 0.06, 5.45);
  }
  line(pads[0], 4.45, 0.75, 0.06, length - 1.5);
  for (let i = 0; i < 7; i++) {
    const u = (i - 3) * 0.44;
    mesh.quad(stripe(u, 0.056, -2.08), stripe(u, 0.056, 2.08), stripe(u + 0.44, 0.056, 2.08),
      stripe(u + 0.44, 0.056, -2.08), i % 2 ? 0xddb758 : 0xe9e6d8);
  }
}

export function drawFacultyBank(mesh: WorldMesh) {
  mesh.batch("solid", foot);
  mesh.quad(at(-half, 0.043, -stoneApron), at(-half, 0.043, 0),
    at(half, 0.043, 0), at(half, 0.043, -stoneApron), 0x9e947f);
  for (const bank of [west, east]) {
    for (let i = 1; i < bank.length; i++) {
      const a = bank[i - 1], b = bank[i];
      mesh.quad(a.toe, a.crest, b.crest, b.toe, i % 2 ? 0xa9987c : 0xa59671);
      mesh.quad(a.crest, [a.crest[0], 0, a.crest[2]], [b.crest[0], 0, b.crest[2]], b.crest, 0x857e6c);
      const n = Math.ceil(Math.hypot(a.toe[0] - b.toe[0], a.toe[2] - b.toe[2]) / 1.4);
      const edge = (j: number, h: number): Vertex => [a.toe[0] + j / n * (b.toe[0] - a.toe[0]), h,
        a.toe[2] + j / n * (b.toe[2] - a.toe[2])];
      for (let j = 0; j < n; j++) {
        const h = 0.18 + 0.035 * (j % 3);
        mesh.quad(edge(j, 0), edge(j, h), edge(j + 1, h), edge(j + 1, 0), j % 2 ? 0x817d72 : 0x959086);
      }
    }
  }
  for (let i = 1; i < fence.length; i++) drawScreen(mesh, fence[i - 1], fence[i]);
  for (let i = 0; i < count; i++) {
    const y = (i + 1) * rise;
    const face = i * tread, depth = i === count - 1 ? end - face : tread;
    const stone = i % 2 ? 0xa9a08a : 0x958e7e;
    mesh.box(at, 0, 0, face + depth / 2, half * 2, y, depth, stone);
    const joint = 0.33 * Math.cos(i * 2.4);
    mesh.quad(at(joint, y + 0.004, face), at(joint + 0.09, y + 0.004, face + tread),
      at(joint + 0.13, y + 0.004, face + tread), at(joint + 0.04, y + 0.004, face), 0x7b7466);
  }
  const light = frame(lamp.x, lamp.z, 0.15);
  mesh.box(light, 0, 0, 0, 0.15, 3.6, 0.14, 0x434a45);
  mesh.box(light, 0, 3.6, 0, 0.86, 0.12, 0.23, 0x666960);
  // 1212021423 and 1431 look back along this same verge. The lamp
  // sits between the tree row and the road, the bench faces the lane.
  mesh.batch("solid", vergeLamp);
  const upright = frame(vergeLamp.x, vergeLamp.z, 0.14);
  mesh.box(upright, 0, 0.035, 0, 0.13, 3.36, 0.13, 0x3d413b);
  for (const side of [-1, 1]) {
    const a = upright(0, 3.24, 0), b = upright(side * 0.57, 3.54, 0);
    mesh.column(a, b, 0.085, 0.086, 0x323a36, 4);
    mesh.box(upright, side * 0.48, 3.36, 0, 0.2, 0.045, 0.15, 0xece6d6);
  }
  for (const u of [-0.61, 0.61]) {
    mesh.box(vergeBench, u, 0.04, 0, 0.07, 0.45, 0.45, 0x3a4840);
    mesh.box(vergeBench, u, 0.47, 0.22, 0.06, 0.50, 0.055, 0x3a4840);
  }
  for (const d of [-0.18, 0, 0.18]) {
    mesh.box(vergeBench, 0, 0.49, d, 1.72, 0.062, 0.15, 0x785541);
    mesh.box(vergeBench, 0, 0.74 + d * 0.76, 0.2, 1.72, 0.11, 0.064, 0x79533d);
  }
  drawWesternBend(mesh);
}
