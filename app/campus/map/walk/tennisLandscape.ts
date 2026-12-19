import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import type { Vertex, WorldMesh } from "./worldMesh";

type Section = readonly [left: number, right: number, z: number];
type Tree = WorldPoint & { height: number; width: number; depth: number; radius: number };

// June 2026 roadview 1212021431, 1212021423, 1212021419, 1212021405 and the
// October 2025 orthophoto register the asphalt south of the faculty courts.
// The model shows the strip visible from the road, ending outside the fences.
const facultyLane = [
  { x: -302.1, z: 690.1 }, { x: -292, z: 691.1 }, { x: -282.5, z: 691.3 },
  { x: -272.5, z: 690.1 }, { x: -257.4, z: 688.4 }, { x: -242.9, z: 687.2 },
];
const practiceLaneJoin = [
  { x: -232.9, z: 685.2 }, { x: -224.1, z: 681.6 },
  { x: -215.7, z: 676.0 }, { x: -213.7, z: 672.4 },
];
export const facultyTennisEdge = {
  start: { ...facultyLane[5], yaw: -1.47, pitch: -0.035 },
  lookout: facultyLane[4],
};

function tree(x: number, z: number, height: number, width: number, depth: number): Tree {
  return { x, z, height, width, depth, radius: height * 0.022 };
}

// Keep the thin, upright court-side row distinct from the heavier woods
// across the lane. Trunk centres and heights are photo-proportional estimates.
const facultyRow = [
  tree(-296.1, 696.8, 10.2, 3.4, 3.1), tree(-287.3, 695.4, 11.1, 4.0, 3.2),
  tree(-278.7, 695.1, 10.4, 3.7, 3.3), tree(-269.5, 694.1, 11.4, 4.2, 3.6),
  tree(-259.3, 692.8, 9.5, 3.4, 3.2),
];
const facultyWoodland = [
  tree(-296.2, 683.9, 12.6, 6.0, 4.9), tree(-270.1, 682.8, 12.3, 6.2, 5.8),
  tree(-305.0, 715.5, 11.2, 6.1, 5.6), tree(-266.2, 738.1, 11.7, 6.3, 5.3),
  tree(-311.8, 678.4, 11.3, 6.3, 5.5), tree(-300.6, 676.9, 12.2, 6, 5.6),
  tree(-287.9, 684.5, 10.9, 5.8, 5.4), tree(-279.2, 683.6, 11.4, 6.5, 6.1),
  tree(-260.4, 681.8, 12.2, 5.5, 5.2), tree(-250.7, 681.3, 11.6, 6.2, 5.9),
  tree(-241.0, 679.8, 12.4, 5.8, 5.4), tree(-232.4, 677.8, 10.9, 5.7, 5.2),
];
// Layered undergrowth visible opposite the fence in 1212021419/1423.
const thicket = [
  tree(-302.3, 683.2, 5.4, 4.5, 3.5), tree(-292.7, 684.4, 6.2, 5.0, 3.6),
  tree(-283.3, 685.1, 5.8, 5.4, 3.9), tree(-274.7, 684.0, 6.3, 4.5, 3.6),
  tree(-265.5, 683.3, 5.6, 5.4, 3.7), tree(-256.0, 682.5, 5.1, 5.1, 3.9),
  tree(-246.0, 681.0, 5.8, 5.4, 3.3), tree(-236.6, 680.3, 4.7, 5.1, 3.5),
];
const studentRow = [
  tree(17.4, 609.2, 6.8, 3.0, 2.9), tree(13.9, 616.1, 7.8, 3.0, 3.2),
  tree(10.8, 625.2, 8.8, 3.5, 3.35),
  tree(55.6, 621.5, 11.1, 5.1, 5.8),
];
export const tennisLandscapeTrunks = [...facultyRow, ...facultyWoodland, ...thicket, ...studentRow];

// The student roadview shows a rounded hedge below the scattered trunks.
// The gaps above and north of the hedge stay open toward the garden plots.
const studentHedge: readonly Section[] = [
  [8.3, 9.6, 598.0], [10.9, 12.6, 602.1], [11.9, 13.5, 606.7],
  [10.2, 11.9, 614.4], [7.0, 8.6, 624.2], [2.6, 4.0, 631.1], [0.7, 1.55, 634.2],
];
export const studentTennisHedge = { points: [
  ...studentHedge.map(([left, , z]) => ({ x: left, z })),
  ...studentHedge.map(([, right, z]) => ({ x: right, z })).reverse(),
] };

function broadleaf(mesh: WorldMesh, { x, z, height, width, depth, radius }: Tree, i: number, color: number, low = false) {
  mesh.batch("solid", { x, z });
  const reach = i % 2 ? 0.28 : -0.22;
  const trunkTop: Vertex = [x + reach, height * 0.75, z];
  const roots: Vertex[] = Array.from({ length: 3 }, (_, j) => {
    const angle = j * (2 * Math.PI / 3) + i * 0.71;
    return [x + radius * Math.cos(angle), 0, z + radius * Math.sin(angle)];
  });
  for (const [j, root] of roots.entries()) mesh.triangle(root, trunkTop, roots[(j + 1) % roots.length], 0x706047);
  const top: Vertex = [x + reach * 3, height, z + 0.28];
  const bottom: Vertex = [x - reach, low ? 0 : height * 0.54, z];
  const rim: Vertex[] = Array.from({ length: 6 }, (_, j) => {
    const angle = j * Math.PI / 3 + i * 0.81;
    const span = 0.94 + 0.12 * Math.sin(j * 2.39 + i);
    return [x + width * span * Math.cos(angle), height * (0.76 + 0.06 * Math.sin(j * 2.4 + i)),
      z + depth * span * Math.sin(angle)];
  });
  for (const [j, p] of rim.entries()) {
    const next = rim[(j + 1) % rim.length];
    mesh.triangle(top, next, p, color, j % 2 ? 0.99 : 0.94);
    mesh.triangle(bottom, p, next, color, 0.84);
  }
}

const lane = [...facultyLane, ...practiceLaneJoin];
const sides = lane.map((p, i) => {
  const a = lane[Math.max(0, i - 1)], b = lane[Math.min(lane.length - 1, i + 1)];
  const dx = b.x - a.x, dz = b.z - a.z, offset = 2.25 / Math.hypot(dx, dz);
  return [{ x: p.x - dz * offset, z: p.z + dx * offset },
    { x: p.x + dz * offset, z: p.z - dx * offset }] as const;
});
export const facultyLaneSeam = sides[0];
const edges = sides.map(([near]) => near);
const laneFloor = [...edges, ...sides.map(([, far]) => far).reverse()];
export const facultyLaneLevel = 0.042;

export function facultyLaneHeight(x: number, z: number) {
  if (x < -303 || x > -210 || z < 670 || z > 695) return;
  if (insideRing(x, z, laneFloor)) return facultyLaneLevel;
}

function facultyVerge(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", lane[0], lane[lane.length - 1]),
    () => mesh.floor(laneFloor, facultyLaneLevel, 0x797871));
  mesh.floor([...edges.slice(0, 5), { x: -251, z: 690.1 }, { x: -252, z: 696.2 },
    { x: -267.7, z: 697.6 }, { x: -279.9, z: 700.0 }, { x: -292.6, z: 702.8 },
    { x: -301.6, z: 700.4 }], 0.030, 0xa09377);
}

// The June 2026 views 1212021100, 1104 and 1108 only resolve the
// western screened stretch above the bank. Do not infer a gate at either end.
const studentScreen = [{ x: 21.8, z: 604.9 }, { x: 15.05, z: 626.7 }];
export const studentScreenFootprint = { points: studentScreen };

function drawStudentScreen(mesh: WorldMesh) {
  const [a, b] = studentScreen;
  const p = (t: number, y: number): Vertex => [a.x + t * (b.x - a.x), y, a.z + t * (b.z - a.z)];
  mesh.batch("solid", a);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    mesh.column(p(t, 0), p(t, 3.96), 0.045, 0.041, 0x426754, 4);
    if (!i) continue;
    const prev = (i - 1) / 8;
    for (const [low, high] of [[0.32, 1.72], [1.94, 3.86]]) {
      mesh.quad(p(prev, low), p(prev, high), p(t, high), p(t, low), i % 2 ? 0x267c58 : 0x257553);
    }
  }
}

function studentVerge(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.floor([...studentHedge.map(([, right, z]) => ({ x: right, z })),
    { x: 6.4, z: 635.2 }, { x: 14.6, z: 626.6 }, { x: 18.9, z: 612.4 },
    { x: 21.7, z: 602.0 }, { x: 15.3, z: 598.0 }], 0.031, 0xa5a078);
  mesh.batch("solid", { x: 9, z: 616 });
  const hedge = studentHedge.map(([l, r, z], i) => [
    [l, 0.035, z], [l + 0.20, 0.50, z],
    [l * 0.44 + r * 0.56, 0.68 + (i % 2) * 0.13, z], [r, 0.30, z],
  ] satisfies Vertex[]);
  for (let i = 1; i < hedge.length; i++) {
    const a = hedge[i - 1], b = hedge[i];
    mesh.quad(a[0], b[0], b[1], a[1], 0x688e3e);
    mesh.quad(a[1], b[1], b[2], a[2], 0x8aab46);
    mesh.quad(a[2], b[2], b[3], a[3], 0x698b3e);
  }
}

export function drawTennisLandscape(mesh: WorldMesh) {
  facultyVerge(mesh);
  studentVerge(mesh);
  drawStudentScreen(mesh);
  facultyRow.forEach((t, i) => broadleaf(mesh, t, i, i % 2 ? 0x6b8c48 : 0x79964e));
  facultyWoodland.forEach((t, i) => broadleaf(mesh, t, i, 0x526c3f));
  thicket.forEach((t, i) => broadleaf(mesh, t, i, i % 2 ? 0x688248 : 0x496b49, true));
  studentRow.forEach((t, i) => broadleaf(mesh, t, i, i < 3 ? 0x78974d : 0x557b43));
}
