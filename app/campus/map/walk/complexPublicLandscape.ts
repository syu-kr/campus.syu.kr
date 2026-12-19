import type { WorldPoint } from "./campusWorld";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

type Tree = WorldPoint & { height: number; crown: number; lean: number; evergreen?: boolean };

// 2026-06 Kakao 1212020864/0868/0884 and 2025-10-28 imagery show open grass between
// the paving and isolated crowns. The offsets distinguish the cluster from the
// Paul Hall trees on the other side of the driveway. Sizes are photo estimates.
const eastLawn: WorldPoint[] = [
  { x: 63.5, z: 409.2 }, { x: 71.9, z: 412.1 }, { x: 76.8, z: 416.8 },
  { x: 75.0, z: 422.6 }, { x: 71.5, z: 429.8 }, { x: 67.0, z: 431.9 },
  { x: 64.7, z: 427.5 }, { x: 62.4, z: 420.5 },
];
const trees: Tree[] = [
  { x: 69.0, z: 415.9, height: 10.6, crown: 4.15, lean: 1.75, evergreen: true },
  { x: 68.8, z: 423.9, height: 8.8, crown: 3.55, lean: -1.13, evergreen: true },
  { x: 66.4, z: 427.7, height: 6.1, crown: 3.12, lean: 0.53 },
  { x: 59.1, z: 414.0, height: 6.75, crown: 2.70, lean: -0.84, evergreen: true },
  { x: 28.0, z: 478.1, height: 7.0, crown: 2.51, lean: -0.42, evergreen: true },
  { x: 32.7, z: 482.5, height: 9.1, crown: 3.14, lean: 0.48 },
  // The eastbound road in 1212020650/0622 is shaded by layered crowns on the
  // athletics side. Keep the museum paving, fence and stadium entrance clear.
  { x: 14.8, z: 389.7, height: 8.1, crown: 3.27, lean: -0.47 },
  { x: 19.7, z: 388.9, height: 9.8, crown: 3.53, lean: 0.51, evergreen: true },
  { x: 30.1, z: 392.0, height: 7.6, crown: 3.61, lean: -0.89 },
  { x: 41.0, z: 395.2, height: 8.9, crown: 3.03, lean: 0.54, evergreen: true },
  { x: 50.5, z: 398.3, height: 7.7, crown: 3.32, lean: -0.18 },
  { x: 60.7, z: 401.5, height: 8.1, crown: 3.05, lean: 0.38 },
];

const shrubs = [
  { x: 68.4, z: 414.0, radius: 1.37, height: 0.74 }, { x: 67.3, z: 415.2, radius: 1.28, height: 0.51 },
  { x: 70.1, z: 417.5, radius: 1.56, height: 0.67 }, { x: 69.5, z: 421.3, radius: 1.47, height: 0.85 },
  { x: 66.8, z: 424.9, radius: 1.18, height: 0.66 }, { x: 67.0, z: 429.3, radius: 0.99, height: 0.73 },
  { x: 31.3, z: 478.6, radius: 1.05, height: 0.79 }, { x: 34.5, z: 480.2, radius: 1.10, height: 0.54 },
  { x: 36.2, z: 482.1, radius: 1.29, height: 0.62 }, { x: 14.5, z: 390.8, radius: 0.90, height: 0.52 },
  { x: 15.3, z: 389.5, radius: 0.89, height: 0.54 }, { x: 16.2, z: 389.2, radius: 0.81, height: 0.45 },
];

// The rope borders the lawn, leaving the parallel brick walk beside the
// existing ramp clear. The continuation toward Paul Hall is drawn separately.
const rope = [
  { x: 29.35, z: 476.05 }, { x: 33.0, z: 476.95 }, { x: 36.8, z: 478.60 },
  { x: 40.05, z: 481.0 }, { x: 40.38, z: 484.48 },
];
const lamps = [
  { x: 65.9, z: 432.45, height: 3.32 }, { x: 70.4, z: 415.1, height: 3.22 },
  { x: 26.0, z: 402.74, height: 3.17 },
  // Southeast lawn: a separate low lantern just west of the leaning pine.
  { x: 56.84, z: 412.62, height: 3.04 },
];
// The two projecting outlets below the museum window are visible from
// both 1212020634 (305°) and 1212020642 (30°). Fit to the curved wall.
const cabinet = { x: 23.3, z: 406.93, radius: 0.36 };
const notice = { x: -5.2, z: 396.4, yaw: 0.83 };

export const complexPublicLandscapeFixtures = [
  cabinet,
  ...trees.map(tree => ({ x: tree.x, z: tree.z, radius: tree.height * 0.027 })),
  ...lamps.map(lamp => ({ x: lamp.x, z: lamp.z, radius: 0.076 })),
  { x: notice.x, z: notice.z, radius: 0.31 },
];

function between(a: WorldPoint, b: WorldPoint) {
  return frame(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
}

export const complexPublicLandscapeFootprints = rope.slice(1).map((b, i) => {
  const a = rope[i], length = Math.hypot(b.x - a.x, b.z - a.z), at = between(a, b);
  const points = [at(-0.05, 0, 0), at(-0.05, 0, length), at(0.05, 0, length), at(0.05, 0, 0)]
    .map(([x, , z]) => ({ x, z }));
  return { points };
});

function foliage(mesh: WorldMesh, at: Frame, x: number, y: number, z: number,
  radius: number, height: number, paint: number, seed: number, skirt: boolean) {
  const crown = Array.from({ length: 6 }, (_, i) => {
    const angle = seed + i * Math.PI / 3;
    const reach = radius * (i % 3 === 1 ? 0.80 : 1);
    return at(x + reach * Math.cos(angle), y + height * 0.12 * Math.cos(i * 1.9), z + reach * 0.81 * Math.sin(angle));
  });
  const top = at(x + radius * 0.16, y + height, z - radius * 0.09), bottom = at(x, y - height * 0.32, z);
  for (let i = 0; i < crown.length; i++) {
    const a = crown[i], b = crown[(i + 1) % crown.length];
    mesh.triangle(a, top, b, paint);
    if (skirt) mesh.triangle(b, bottom, a, paint, 0.85);
  }
}

function drawTree(mesh: WorldMesh, tree: Tree, index: number) {
  const { x, z, height: h, crown, lean, evergreen } = tree;
  const at = frame(x, z, index * 1.12), girth = h * 0.027;
  const mid = at(lean * 0.56, h * 0.52, 0.28), top = at(lean, h * 0.88, -0.22);
  mesh.batch("solid", tree);
  mesh.column(at(0, 0, 0), mid, girth, girth * 0.64, evergreen ? 0x7b5544 : 0x766651, 5, false);
  mesh.column(mid, top, girth * 0.64, girth * 0.16, evergreen ? 0x7b5544 : 0x766651, 4, false);
  const colors = evergreen ? [0x3b5a41, 0x56734a, 0x6d8756] : [0x4b6e43, 0x62824b, 0x74974e];
  const stems = evergreen ? [[-0.50, 0.70, 0.58, 0.10], [0.44, 0.80, 0.58, 0.11], [0.04, 0.90, 0.65, 0.10]] :
    [[-0.49, 0.69, 0.72, 0.19], [0.44, 0.75, 0.70, 0.18], [0.02, 0.84, 0.71, 0.21]];
  for (const [i, [shift, level, radius, cap]] of stems.entries()) {
    const cx = lean + shift * crown, cy = level * h, cz = i % 2 ? -crown * 0.25 : crown * 0.19;
    if (i < stems.length - 1) mesh.column(mid, at(cx, cy, cz), girth * 0.47, girth * 0.13, 0x766651, 3, false);
    foliage(mesh, at, cx, cy, cz, crown * radius, h * cap, colors[i], i * 0.63, true);
  }
}

function drawRope(mesh: WorldMesh) {
  for (const post of rope) {
    mesh.batch("solid", post);
    mesh.column([post.x, 0.05, post.z], [post.x, 0.66, post.z], 0.047, 0.036, 0x908674, 5);
  }
  mesh.batch("solid", rope[0]);
  for (const [i, b] of rope.slice(1).entries()) {
    const a = rope[i];
    const pos = (t: number, y: number): Vertex => [a.x + (b.x - a.x) * t, y - 0.07 * 4 * t * (1 - t), a.z + (b.z - a.z) * t];
    for (const y of [0.30, 0.53]) for (const t of [0, 0.5]) {
      mesh.quad(pos(t, y), pos(t, y + 0.019), pos(t + 0.5, y + 0.019), pos(t + 0.5, y), 0xb9ab88);
    }
  }
}

function drawFixtures(mesh: WorldMesh) {
  const controls = frame(cabinet.x, cabinet.z, -0.71);
  mesh.batch("solid", cabinet);
  mesh.box(controls, 0, 0.061, 0.05, 0.64, 1.02, 0.32, 0xaeafa8);
  mesh.box(controls, 0, 1.08, 0.05, 0.69, 0.04, 0.37, 0xd1d2cd);
  for (const y of [0.44, 0.78]) {
    mesh.column(controls(0, y, -0.11), controls(0, y, -0.32), 0.063, 0.074, 0x474d51, 6);
    for (const side of [-1, 1]) {
      mesh.column(controls(0, y, -0.26), controls(side * 0.16, y, -0.34), 0.061, 0.078, 0x77736d, 6);
      mesh.column(controls(side * 0.16, y, -0.34), controls(side * 0.18, y, -0.37),
        0.083, 0.081, 0x733d2b, 6);
    }
  }

  for (const lamp of lamps) {
    const at = frame(lamp.x, lamp.z), h = lamp.height;
    mesh.batch("solid", lamp);
    mesh.column(at(0, 0.06, 0), at(0, h - 0.27, 0), 0.076, 0.052, 0x5d635d, 5, false);
    mesh.column(at(0, h - 0.45, 0), at(0, h - 0.21, 0), 0.055, 0.20, 0x777c6f, 6, false);
    mesh.column(at(0, h - 0.21, 0), at(0, h - 0.065, 0), 0.20, 0.31, 0xe1d8bc, 6, false);
    mesh.column(at(0, h - 0.065, 0), at(0, h, 0), 0.31, 0.29, 0x989581, 6);
  }

  // 1212020650 shows the notice board's white panel and blue header. Fine
  // lettering is not enough to reconstruct from the public images.
  const at = frame(notice.x, notice.z, notice.yaw);
  mesh.batch("solid", notice);
  for (const x of [-0.31, 0.31]) mesh.box(at, x, 0.015, 0, 0.067, 1.62, 0.082, 0x899e9a);
  mesh.box(at, 0, 0.72, 0, 0.80, 0.85, 0.071, 0xe1e1d4);
  mesh.quad(at(-0.38, 1.44, -0.037), at(-0.38, 1.56, -0.037),
    at(0.38, 1.56, -0.037), at(0.38, 1.44, -0.037), 0x6694ad);
}

export function drawComplexPublicLandscape(mesh: WorldMesh) {
  mesh.batch("solid", eastLawn[0]);
  mesh.floor(eastLawn, 0.083, 0x9dac70);
  for (let i = 0; i < eastLawn.length; i++) {
    const a = eastLawn[i], b = eastLawn[(i + 1) % eastLawn.length];
    mesh.quad([a.x, 0.016, a.z], [a.x, 0.083, a.z], [b.x, 0.083, b.z], [b.x, 0.016, b.z], 0xa5a295);
  }
  for (const [i, tree] of trees.entries()) drawTree(mesh, tree, i);
  for (const [i, shrub] of shrubs.entries()) {
    mesh.batch("solid", shrub);
    foliage(mesh, frame(shrub.x, shrub.z), 0, 0.15, 0, shrub.radius, shrub.height * 0.82,
      i % 2 ? 0x61814b : 0x748d4b, i * 0.47, false);
  }
  drawRope(mesh);
  drawFixtures(mesh);
}
