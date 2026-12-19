import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// Trunk bases and bench runs were read relative to the 20.2 m model paving circle
// in SYU's 10 May 2026 drone photograph (초여름-2) and checked against the
// north-up imagery. VR F provides ground-level silhouettes. Heights, root
// positions beneath foliage, bench dimensions and planting-bed depths are estimates.
type Plant = WorldPoint & { height: number; yaw: number; lean: number; color: number; pine: boolean };
type PineSurvey = readonly [x: number, z: number, height: number, yaw: number, lean: number];
const pines: PineSurvey[] = [
  [-94.0, 427.5, 10.9, 1.8, 1.6], [-94.9, 431.5, 9.2, 3.1, 0.8],
  [-94.2, 433.1, 10.3, 0.7, 1.1], [-92.6, 434.9, 8.8, 2.3, 0.5],
  [-108.2, 446.9, 12.8, -0.9, 2.1], [-91.7, 444.2, 11.7, 0.5, 0.7],
  [-103.6, 448.9, 11.9, -0.4, 1.3], [-99.5, 456.4, 10.8, 0.8, 1.8],
  [-93.2, 457.9, 12.4, -1.2, 1.2], [-96.8, 463.7, 10.6, 2.1, 0.9],
  [-103.1, 429.0, 10.1, -1.5, 0.9], [-111.7, 433.6, 11.5, 2.7, 1.5],
  [-113.8, 436.1, 11.0, -2.3, 2.0], [-112.1, 443.2, 12.1, 0.9, 1.4],
];
const pineColors = [0x567c49, 0x547443, 0x4e7147, 0x698654];
const trees: Plant[] = [
  ...pines.map(([x, z, height, yaw, lean], i) => ({
    x, z, height, yaw, lean, color: pineColors[i % pineColors.length], pine: true,
  })),
  { x: -76.0, z: 434.4, height: 4.8, yaw: -0.7, lean: 0.35, color: 0xa25743, pine: false },
  { x: -72.2, z: 438.7, height: 4.1, yaw: 2.1, lean: 0.27, color: 0x97aa52, pine: false },
  { x: -64.0, z: 448.7, height: 3.7, yaw: 0.5, lean: 0.19, color: 0xa7b65b, pine: false },
];

type Seat = { x: number; z: number; yaw: number; length: number };
function benchRun(ax: number, az: number, bx: number, bz: number): Seat {
  return { x: (ax + bx) / 2, z: (az + bz) / 2, yaw: -Math.atan2(bz - az, bx - ax),
    length: Math.hypot(bx - ax, bz - az) };
}

const benches = [
  benchRun(-106.1, 445.2, -103.8, 447.7), benchRun(-107.6, 445.9, -105.4, 448.3),
  benchRun(-90.8, 436.3, -90.1, 437.6), benchRun(-92.4, 441.6, -92.6, 443.3),
  benchRun(-93.4, 437.8, -93.9, 439.3), benchRun(-94.0, 438.1, -95.7, 438.6),
  benchRun(-99.8, 450.4, -98.8, 451.4), benchRun(-98.6, 451.5, -96.9, 452.0),
  benchRun(-96.7, 451.9, -95.6, 450.6), benchRun(-95.6, 450.4, -96.9, 449.7),
  benchRun(-99.8, 450.1, -98.0, 448.9), benchRun(-93.3, 446.4, -94.0, 449.5),
  benchRun(-99.3, 444.6, -100.3, 446.1),
  // A backless seat on the street side of the green maple, visible in
  // Kakao 1212020689 and SYU VR F, also visible under the crown from above.
  benchRun(-72.53, 437.46, -70.91, 438.40),
];
// June 2026 Kakao 1212021718 shows picnic units between the pines. The
// long northern unit uses the paired seat runs above, with a tabletop between them.
const picnicTables = [
  { x: -105.73, z: 446.77, yaw: benches[0].yaw, length: 2.66, seatDepth: 0 },
  { x: -105.86, z: 442.67, yaw: -0.64, length: 2.31, seatDepth: 0.51 },
  { x: -101.03, z: 441.08, yaw: -0.62, length: 2.27, seatDepth: 0.51 },
  { x: -97.18, z: 444.67, yaw: 0.34, length: 2.26, seatDepth: 0.51 },
  { x: -102.00, z: 451.13, yaw: -0.52, length: 2.26, seatDepth: 0.51 },
];
// The May 2026 drone photo and June 2026 Kakao 1212021787 distinguish
// the low polygonal seat over a square green inset from the four-sided seat.
const collars = [
  { tree: trees[8], sides: 8, outer: 1.42, inner: 0.67, angle: 0.25 },
  { tree: trees[9], sides: 4, outer: 1.78, inner: 0.78, angle: 0.47 },
];
type Collar = (typeof collars)[number];
function collarRing({ tree, sides, angle }: Collar, radius: number): WorldPoint[] {
  return Array.from({ length: sides }, (_, i) => {
    const theta = angle + i * 2 * Math.PI / sides;
    return { x: tree.x + radius * Math.cos(theta), z: tree.z + radius * Math.sin(theta) };
  });
}

// Clipped planting is visible across the service lane and against Paul Hall.
const beds = [
  { x: -69.6, z: 425.7, yaw: -0.51, length: 7.0, width: 1.32, height: 0.77 },
];

// The low planted island inside the west path wraps two mature trunks.
// The rope barrier and uneven outline are visible in Kakao 1212021708/1718.
const shrubIslandCenter = { x: -114.08, z: 433.88 };
const shrubIsland = [[-117.55, 430.65], [-116.22, 429.04], [-114.20, 429.59], [-112.36, 431.27],
  [-110.60, 433.14], [-110.73, 435.46], [-112.52, 438.12], [-114.15, 438.65], [-116.41, 436.87],
  [-117.67, 433.53]].map(([x, z]) => ({ x, z }));
// Kakao 1212021718 shows continuous gravel under the picnic tables up to the
// paved forecourt. The canopy obscures parts of the edge in the orthophoto.
// The bin and first trunks stand on the striped side of the stone divider
// (1212020693). Keep gravel behind the divider, not across the tree pits.
const gravelEdge = [[-95.8, 422.9], [-95.25, 427.5], [-95.65, 431.6], [-94.95, 434.1],
  [-93.2, 442.8], [-93.5, 450.0], [-94.7, 457.0], [-99.4, 465.8]];
const westGravel = [...gravelEdge, [-106.2, 463.5], [-109.6, 460.4], [-111.7, 458.8],
  [-115.4, 452.4], [-122.9, 438.6], [-128.1, 429.1], [-130.1, 425.8], [-124.7, 421.6],
  [-116.5, 419.7], [-109.7, 418.9], [-101.7, 420.5]].map(([x, z]) => ({ x, z }));
function rectangle(at: Frame, length: number, width: number) {
  return { points: [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => {
    const [x, , z] = at(u * length / 2, 0, v * width / 2);
    return { x, z };
  }) };
}
function trunkRadius(tree: Plant) { return tree.height * (tree.pine ? 0.027 : 0.026); }
export const plazaGroveFootprints = [
  ...trees.map(tree => {
    const radius = trunkRadius(tree);
    const at = frame(tree.x, tree.z, tree.yaw);
    const leanAtEye = tree.lean * 0.66 * 1.8 / (tree.height * 0.46);
    return { points: Array.from({ length: 8 }, (_, i) => {
      const angle = (i + 0.5) * Math.PI / 4;
      const cos = Math.cos(angle);
      const [x, , z] = at((cos > 0 ? leanAtEye : 0) + radius * cos, 0, radius * Math.sin(angle));
      return { x, z };
    }) };
  }),
  ...benches.map(b => rectangle(frame(b.x, b.z, b.yaw), b.length, 0.47)),
  ...beds.map(b => rectangle(frame(b.x, b.z, b.yaw), b.length, b.width)),
  ...collars.map(c => ({ points: collarRing(c, c.outer) })),
  { points: shrubIsland },
  ...picnicTables.map(({ x, z, yaw, length, seatDepth }) => rectangle(frame(x, z, yaw), length, seatDepth * 2 + 0.67)),
];

// Overlapping, uneven foliage pads leave clear space between the boughs at eye level.
function foliage(mesh: WorldMesh, at: Frame, x: number, y: number, z: number, width: number, depth: number,
  height: number, phase: number, color: number) {
  const edge: Vertex[] = [], shoulder: Vertex[] = [];
  const cap = at(x + width * 0.16, y + height, z - depth * 0.13);
  const underside = at(x - width * 0.13, y - height * 0.3, z);
  for (let i = 0; i < 8; i++) {
    const angle = phase + i * Math.PI / 4, r = 0.86 + 0.14 * Math.sin(phase + i * 3.8);
    const u = r * width * Math.cos(angle), v = r * depth * Math.sin(angle);
    edge.push(at(x + u, y + height * 0.13 * Math.cos(i * 4.1), z + v));
    shoulder.push(at(x + u * 0.66, y + height * (0.63 + 0.2 * Math.sin(i * 2.1)), z + v * 0.66));
  }
  mesh.withFinish("greenery", () => {
    for (let i = 0; i < edge.length; i++) {
      const j = (i + 1) % edge.length;
      mesh.triangle(cap, shoulder[j], shoulder[i], color, 1.06);
      mesh.quad(shoulder[i], shoulder[j], edge[j], edge[i], color);
      mesh.triangle(edge[i], edge[j], underside, color, 0.83);
    }
  });
}

export function drawPlazaTree(mesh: WorldMesh, tree: Plant, broadCrown = false) {
  const at = frame(tree.x, tree.z, tree.yaw);
  const h = tree.height, r = trunkRadius(tree), lean = tree.lean;
  // The west shelter pines bend most above the first fork (1212021718).
  // Keep the surveyed lower axes, trunk collisions and seating clearances.
  const west = tree.pine && tree.z >= 443 && tree.x < -91;
  const upperLean = west ? lean + 0.78 + 0.32 * Math.sin(tree.x) : lean;
  const bark = tree.pine ? 0x88634f : 0x776755;
  mesh.batch("shadow", tree);
  const [sx, , sz] = at(west ? upperLean * 0.83 : 0, 0, 0);
  const shade = Array.from({ length: west ? 20 : 12 }, (_, i) => {
    const angle = i * Math.PI / (west ? 10 : 6);
    const radius = h * (0.31 + 0.035 * Math.cos(angle * 3 + tree.yaw) +
      (west ? 0.055 + 0.081 * Math.sin(angle * 6 + tree.x) : 0));
    return { x: sx + h * (west ? 0.13 : 0.23) + radius * Math.cos(angle),
      z: sz + h * (west ? 0.08 : 0.16) + radius * 0.83 * Math.sin(angle) };
  });
  mesh.floor(shade, 0.091, 0x364a37);
  // Irregular patches of denser shade beneath the seating trees (1212021712).
  if (tree.pine) {
    for (const offset of [0.4,2.9,5.2]) {
      const theta = tree.yaw + offset;
      mesh.floor(Array.from({length: 8}, (_,i) => {
        const angle = i*Math.PI/4, radius = 1.22 + 0.34*Math.sin(3*angle+theta);
        return { x: sx + Math.cos(theta)*1.6 + radius*Math.sin(angle),
          z: sz + Math.sin(theta)*1.6 + radius*Math.cos(angle) };
      }),0.094,0x28332a);
    }
  }
  mesh.batch("solid", tree);
  const pit = tree.pine ? 1.28 : 0.92;
  mesh.box(at, 0, 0.078, 0, pit, 0.018, pit, 0x918b78);
  mesh.box(at, 0, 0.096, 0, pit - 0.18, 0.01, pit - 0.18, 0x72664d);
  const fork = at(lean * 0.66, h * 0.46, 0), leader = at(upperLean, h * 0.71, -h * 0.045);
  mesh.column(at(0, 0.09, 0), fork, r, r * 0.78, bark, 7);
  mesh.column(fork, leader, r * 0.78, r * 0.45, bark);
  mesh.column(leader, at(upperLean * 0.86, h * 0.91, 0), r * 0.45, r * 0.13, bark, 5);
  // 1212021722 and its reverse angle show a second leader growing
  // inside the north square seat. Keep the existing seat and root footprint.
  if (tree === collars[1].tree) {
    const split = at(-0.26, 0.32, 0.04), elbow = at(-1.25, h * 0.33, -0.37);
    const top = at(-1.77, h * 0.67, -0.18);
    mesh.column(split, elbow, r * 0.91, r * 0.70, bark, 7);
    mesh.column(elbow, top, r * 0.70, r * 0.30, bark);
    mesh.column(elbow, at(-3.75, h * 0.47, 0.64), r * 0.48, 0.07, bark);
    foliage(mesh, at, -3.8, h * 0.48, 0.65, 1.82, 1.43, 0.76, 0.62, tree.color);
    foliage(mesh, at, -1.85, h * 0.68, -0.18, 1.92, 1.07, 0.88, 0.43, tree.color);
  }
  const sparse = collars.some(c => c.tree === tree);
  const count = sparse ? 4 : tree.pine ? 6 : 3;
  for (let i = 0; i < count; i++) {
    const t = i / count, angle = tree.yaw + i * 2.37;
    const reach = h * (tree.pine ? 0.33 - 0.17 * t : 0.24 - 0.08 * t) * (west ? 1.14 : 1);
    const dx = reach * Math.cos(angle), dz = reach * Math.sin(angle), end = upperLean + dx;
    const y = h * (broadCrown ? 0.55 + 0.24 * t : 0.47 + 0.39 * t);
    const elbow = at(upperLean * 0.79 + dx * 0.62, y - h * 0.025, dz * 0.57);
    const attachment = west ? Math.max(0, Math.min(1, (y / h - 0.55) / 0.25)) : 0;
    const axis = west ? lean * 0.66 + (upperLean - lean * 0.66) * attachment : lean * 0.65;
    mesh.column(at(axis, y - h * 0.09, west ? -h * 0.045 * attachment : -0.1), elbow, r * 0.53, r * 0.30, bark, 5);
    mesh.column(elbow, at(end, y + h * 0.022, dz), r * 0.30, r * 0.13, bark, 5);
    const spread = h * (sparse ? 0.12 - 0.04 * t : tree.pine ? 0.19 - 0.06 * t : broadCrown ? 0.36 : 0.25);
    foliage(mesh, at, end, y + h * 0.034, dz, spread * 1.18, spread,
      h * (tree.pine ? 0.085 : broadCrown ? 0.24 : 0.21), angle, tree.color);
  }
  foliage(mesh, at, upperLean * 0.85, h * 0.89, 0, h * (west ? 0.21 : 0.17), h * 0.15, h * 0.11, tree.yaw, tree.color);
}

function drawCollar(mesh: WorldMesh, collar: Collar) {
  const { tree, sides, outer, inner } = collar;
  const outerRing = collarRing(collar, outer), innerRing = collarRing(collar, inner);
  mesh.batch("solid", tree);
  if (sides === 8) {
    const inset = rectangle(frame(tree.x, tree.z, -0.28), 2.94, 2.94);
    mesh.floor(inset.points, 0.077, 0x91a985);
  }
  const at = (p: WorldPoint, y: number): Vertex => [p.x, y, p.z];
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const a = outerRing[i], b = outerRing[next], left = innerRing[i], right = innerRing[next];
    mesh.quad(at(a, 0.49), at(b, 0.49), at(right, 0.49), at(left, 0.49), 0x8e7457);
    mesh.quad(at(a, 0.40), at(b, 0.40), at(b, 0.49), at(a, 0.49), 0x6a5440);
    mesh.quad(at(left, 0.40), at(left, 0.49), at(right, 0.49), at(right, 0.40), 0x6a5440);
    const seam = (outside: WorldPoint, inside: WorldPoint, t: number): WorldPoint => ({
      x: outside.x + (inside.x - outside.x) * t, z: outside.z + (inside.z - outside.z) * t,
    });
    for (const t of [0.33, 0.67]) {
      mesh.quad(at(seam(a, left, t), 0.493), at(seam(b, right, t), 0.493),
        at(seam(b, right, t + 0.029), 0.493), at(seam(a, left, t + 0.029), 0.493), 0x685745);
    }
    if (sides === 4 || i % 2 === 0) {
      const leg = seam(a, left, 0.24);
      mesh.box(frame(leg.x, leg.z), 0, 0.09, 0, 0.12, 0.33, 0.12, 0x48483e);
    }
  }
}

function drawShrubIsland(mesh: WorldMesh) {
  const { x, z } = shrubIslandCenter;
  mesh.batch("solid", shrubIslandCenter);
  const outline = shrubIsland.map(({ x: px, z: pz }) => ({ x: x + (px - x) * 0.84, z: z + (pz - z) * 0.84 }));
  mesh.floor(outline, 0.34, 0x627643);
  for (let i = 0; i < shrubIsland.length; i++) {
    const j = (i + 1) % shrubIsland.length;
    const a = shrubIsland[i], b = shrubIsland[j], c = outline[j], d = outline[i];
    mesh.quad([a.x, 0.058, a.z], [b.x, 0.058, b.z], [c.x, 0.34, c.z], [d.x, 0.34, d.z],
      i % 3 === 0 ? 0x697c46 : 0x597240);
    mesh.column([a.x, 0.05, a.z], [a.x, 0.68, a.z], 0.041, 0.041, 0x4f594e, 4);
    for (const h of [0.27, 0.49]) {
      mesh.quad([a.x, h, a.z], [b.x, h, b.z], [b.x, h + 0.017, b.z], [a.x, h + 0.017, a.z], 0x858b6f);
    }
  }
  const at = frame(x, z);
  for (const [u, v, width, depth, height, color] of [
    [-0.76, 1.57, 1.57, 1.42, 0.97, 0x54704b], [-0.89, 0.22, 1.15, 1.26, 0.40, 0x556e3d],
    [0.89, -2.20, 1.39, 1.25, 0.42, 0x647c44], [1.53, -0.60, 1.16, 1.49, 0.38, 0x618048],
    [0.89, 2.45, 1.10, 1.15, 0.46, 0x5c773f], [-0.93, -2.62, 0.82, 1.02, 0.55, 0x657c47],
  ]) {
    foliage(mesh, at, u, 0.34, v, width, depth, height, v, color);
  }
}

export function drawPlazaGrove(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("gravel", westGravel[0]), () => mesh.floor(westGravel, 0.052, 0x989991));
  for (let i = 1; i < gravelEdge.length; i++) {
    const a = westGravel[i - 1], b = westGravel[i];
    mesh.quad([a.x, 0.056, a.z], [b.x, 0.056, b.z], [b.x + 0.14, 0.056, b.z], [a.x + 0.14, 0.056, a.z], 0xd9d4c8);
  }
  for (const tree of trees) drawPlazaTree(mesh, tree);
  for (const collar of collars) drawCollar(mesh, collar);
  drawShrubIsland(mesh);
  for (const bench of benches) {
    mesh.batch("solid", bench);
    const at = frame(bench.x, bench.z, bench.yaw);
    for (const side of [-1, 1]) mesh.box(at, side * bench.length * 0.34, 0.085, 0, 0.09, 0.34, 0.36, 0x554f44);
    mesh.box(at, 0, 0.42, 0, bench.length, 0.09, 0.47, 0x977858);
    const half = bench.length / 2;
    for (const z of [-0.088, 0.075]) {
      mesh.quad(at(-half, 0.514, z), at(-half, 0.514, z + 0.012),
        at(half, 0.514, z + 0.012), at(half, 0.514, z), 0x695541);
    }
  }
  for (const picnic of picnicTables) {
    mesh.batch("solid", picnic);
    const table = frame(picnic.x, picnic.z, picnic.yaw);
    for (const side of [-1, 1]) {
      const leg = side * picnic.length * 0.34;
      mesh.box(table, leg, 0.08, 0, 0.095, 0.66, 0.43, 0x4e4d44);
      mesh.box(table, leg, 0.37, 0, 0.11, 0.065, picnic.seatDepth ? 1.33 : 1.66, 0x4e4d44);
      if (picnic.seatDepth) mesh.box(table, 0, 0.43, picnic.seatDepth * side, picnic.length, 0.086, 0.31, 0x91765b);
    }
    mesh.box(table, 0, 0.74, 0, picnic.length, 0.092, 0.67, 0x876b4f);
  }
  for (const bed of beds) {
    mesh.batch("solid", bed);
    const at = frame(bed.x, bed.z, bed.yaw);
    mesh.box(at, 0, 0.04, 0, bed.length, 0.21, bed.width, 0xada18e);
    const shrubs = Math.ceil(bed.length / 0.8);
    for (let i = 0; i < shrubs; i++) {
      const x = ((i + 0.5) / shrubs - 0.5) * bed.length;
      foliage(mesh, at, x, 0.33, 0, 0.63, bed.width * 0.53, bed.height * (0.55 + 0.09 * Math.sin(i)), i, 0x789645);
    }
  }
}
