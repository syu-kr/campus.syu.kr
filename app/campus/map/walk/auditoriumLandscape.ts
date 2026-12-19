import type { WorldPoint } from "./campusWorld";
import { westReturnFootprints } from "./auditoriumWestEntrance";
import { southwestBeds, southwestFootprints } from "./auditoriumSouthwest";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

function foliage(mesh: WorldMesh, at: Frame, x: number, y: number, z: number,
  width: number, height: number, depth: number, color: number, phase: number, grounded = false) {
  const rim = (i: number): Vertex => {
    const a = i * Math.PI / 3 + phase;
    const uneven = i % 3 === 1 ? 0.89 : 1;
    const up = grounded ? -0.39 : 0.07 * Math.sin(a * 2);
    return at(x + width * Math.cos(a) * uneven, y + height * up, z + depth * Math.sin(a) * uneven);
  };
  const top = at(x - width * 0.12, y + height, z + depth * 0.09), bottom = at(x, y - height, z);
  for (let i = 0; i < 6; i++) {
    const a = rim(i), b = rim((i + 1) % 6);
    if (!grounded) mesh.triangle(bottom, a, b, color, 0.82);
    mesh.triangle(a, top, b, color);
  }
}

// The framed beds remain on either side of the shallow apron. June 2026 Kakao
// 1212021177/1252/1256 shows separated foliage pads and the exposed trunks.
export function drawAuditoriumEastLandscape(mesh: WorldMesh, at: Frame, base: number) {
  for (const [x, z, width, height] of [
    [-8.87, -1.36, 0.69, 0.79], [-7.78, -2.23, 0.78, 0.35], [-5.98, -2.66, 0.99, 0.31],
    [-3.98, -2.61, 0.93, 0.33], [-2.44, -2.07, 0.74, 0.48], [2.79, -1.32, 0.76, 0.52],
    [3.53, -2.09, 0.90, 0.47], [5.46, -2.46, 0.94, 0.39], [7.45, -2.58, 0.91, 0.39],
    [9.10, -2.31, 0.77, 0.38],
  ]) {
    foliage(mesh, at, x, base + height * 0.39, z, width, height, width * 0.60, 0x50723a, x * 0.13, true);
  }

  const wood = 0x695e4a;
  for (const { x, z, high, pads } of [
    { x: -6.05, z: -1.35, high: 2.94, pads: [
      [-0.63, 1.16, 0.65, 0.34], [0.66, 1.43, 0.58, 0.35],
      [-0.43, 2.06, 0.83, 0.41], [0.63, 2.56, 0.60, 0.40], [-0.10, 2.91, 0.68, 0.43],
    ] },
    { x: 5.10, z: -1.35, high: 3.23, pads: [
      [-0.78, 1.22, 0.62, 0.32], [0.54, 1.49, 0.54, 0.31],
      [-0.52, 2.09, 0.59, 0.32], [0.62, 2.36, 0.60, 0.38],
      [0.79, 2.90, 0.64, 0.43], [-0.31, 3.23, 0.70, 0.44],
    ] },
  ]) {
    mesh.column(at(x, base, z), at(x - 0.12, high, z), 0.10, 0.042, wood, 5, false);
    for (const [offset, y, radius, height] of pads) {
      const v = z + offset * 0.23;
      mesh.column(at(x, y - 0.45, z), at(x + offset, y - 0.12, v), 0.047, 0.020, wood, 3, false);
      // A rounded shoulder on each pad instead of the old pointed crown.
      const center = x + offset;
      mesh.column(at(center, y - height, v), at(center, y + height * 0.09, v),
        radius * 0.32, radius, 0x3d6136, 6, false);
      mesh.column(at(center, y + height * 0.09, v), at(center, y + height, v),
        radius, radius * 0.52, 0x5e813f, 6);
    }
  }

  // The narrower evergreen against the stone wall has overlapping horizontal tiers.
  mesh.column(at(-3.10, base, -1.05), at(-3.04, 3.15, -1.0), 0.085, 0.032, wood, 5, false);
  for (const [y, width] of [[1.30, 0.78], [1.88, 0.90], [2.37, 0.74], [2.80, 0.57], [3.16, 0.36]]) {
    foliage(mesh, at, -3.10 + (y - 1.9) * 0.13, y, -1.05, width, 0.34, width * 0.69, 0x416342, y);
  }

  // 1212021252 shows the pair under the staggered windows. In the
  // reverse view (1256) two more flank the spiral behind the north hedge.
  for (const [x, z, width, height] of [
    [-5.24, -0.67, 0.88, 0.78], [-1.98, -0.64, 0.91, 0.61],
    [4.07, -0.57, 0.87, 0.72], [7.45, -0.68, 1.04, 1.52],
  ]) {
    mesh.box(at, x, base + 0.05, z, width, height, 0.49, 0xb9c0b8);
    const near = z - 0.251, h = base + 0.11, left = x - width * 0.15, right = x + width * 0.42;
    mesh.quad(at(left, h, near), at(left, h + height * 0.84, near),
      at(right, h + height * 0.84, near), at(right, h, near), 0x636b66);
    for (let i = 1; i < 4; i++) {
      const y = h + height * i * 0.20;
      mesh.quad(at(left, y, near - 0.003), at(left, y + 0.023, near - 0.003),
        at(right, y + 0.023, near - 0.003), at(right, y, near - 0.003), 0xb9c0b8);
    }
  }
}

// Registered to the fork, crosswalks and planting strip in June 2026 Kakao
// 1212021363/1371 and the 2025-10-28 orthophoto. Trunk positions are photo fits.
const trees = [
  { x: -196.7, z: 609.8, height: 9.6, radius: 0.32, lean: 1.87, crown: 2.76 },
  { x: -203.4, z: 621.8, height: 11.5, radius: 0.35, lean: 0.86, crown: 3.53 },
  { x: -207.6, z: 628.8, height: 11.0, radius: 0.35, lean: 0.98, crown: 3.25 },
];
const speedSign = { x: -196.95, z: 621.93 }, mirror = { x: -187.8, z: 613.2 };
const signYaw = -2.89, signFace = frame(speedSign.x, speedSign.z, signYaw);
// 1212021359 shows the two-post sign before the mirror. Only the two
// directions are legible. Keep its posts within the planted strip.
const fork = { x: -186.76, z: 609.95 }, board = frame(fork.x, fork.z, 0.27);
const verge = frame(-184.05, 591.9, -0.16);
const hedgeSpacing = 1.14;
const hedge = Array.from({ length: 18 }, (_, i) => {
  const [x, , z] = verge(0.4, 0, i * hedgeSpacing);
  return { x, z, half: 0.49 };
});

const fixtures = [
  ...hedge,
  ...trees.map(tree => ({ ...tree, half: tree.radius })), { ...speedSign, half: 0.041 }, { ...mirror, half: 0.045 },
].map(({ x, z, half }) => ({ points: [
  { x: x - half, z: z - half }, { x: x - half, z: z + half },
  { x: x + half, z: z + half }, { x: x + half, z: z - half },
] }));
export const auditoriumNorthwestLandscapeFootprints = [...fixtures, ...westReturnFootprints, ...southwestFootprints, ...southwestBeds];

export const auditoriumNorthwestLandscapeLabels: WorldLabel[] = [{
  text: "20", center: signFace(0, 1.69, -0.034), groundAnchor: speedSign,
  right: [Math.cos(signYaw), -Math.sin(signYaw)], width: 0.31, height: 0.23, color: "#292b2b",
}];

function roadDisc(mesh: WorldMesh, point: WorldPoint, at: Frame, y: number, radius: number, reflective: boolean) {
  mesh.batch("solid", point);
  mesh.column(at(0, 0.024, 0), at(0, y - 0.09, 0), 0.040, 0.036, reflective ? 0xa89b75 : 0x8b928a, 4, false);
  const edge = (angle: number, r: number, depth: number) => at(Math.cos(angle) * r, y + Math.sin(angle) * r, depth);
  const slices = reflective ? 8 : 12;
  for (let i = 0; i < slices; i++) {
    const a = i * Math.PI * 2 / slices, b = (i + 1) * Math.PI * 2 / slices, inset = radius * (reflective ? 0.88 : 0.76);
    mesh.quad(edge(a, radius, -0.019), edge(a, inset, -0.028), edge(b, inset, -0.028),
      edge(b, radius, -0.019), reflective ? 0xb39a63 : 0xa83336);
    // Two reflected shades are painted into the convex face.
    const face = reflective ? (i < slices / 2 ? 0x899b93 : 0x4c605d) : 0xeae9df;
    mesh.triangle(at(0, y, -0.031), edge(a, inset, -0.028), edge(b, inset, -0.028), face);
  }
}

// 1212021359. A low strip of yellow-green leaves separates the clipped
// hedge from the kerb. Join successive profiles inside the existing bed.
const hedgeSpan = (hedge.length - 1) * hedgeSpacing;
function drawForkBed(mesh: WorldMesh) {
  const sections = 2 * hedge.length;
  const profile = (i: number) => {
    const v = -0.49 + (hedgeSpan + 0.98) * i / sections;
    const top = 1.02 - (i % 2 ? 0 : 0.10) + 0.055 * Math.cos(i * 1.6);
    const leaf = 0.32 + 0.055 * Math.sin(i * 1.9);
    return [
      verge(-0.34, 0.12, v), verge(-0.19, leaf, v), verge(0.03, leaf - 0.08, v),
      verge(-0.06, top - 0.22, v), verge(0.13, top, v), verge(0.73, top, v),
      verge(0.92, top - 0.24, v), verge(0.87, 0.06, v),
    ];
  };
  const tones = [0x537238, 0xa1ba46, 0x37522f, 0x537c35, 0x80a73c, 0x88aa47, 0x587a33, 0x38552b];
  let a = profile(0);
  for (let i = 1; i <= sections; i++) {
    const b = profile(i);
    for (let j = 1; j < a.length; j++) {
      const low = tones[j - 1], high = tones[j];
      mesh.painted(a[j - 1], b[j - 1], b[j], [low, low, high]);
      mesh.painted(a[j - 1], b[j], a[j], [low, high, high]);
    }
    if (i === 1 || i === sections) {
      const p = i === 1 ? a : b;
      mesh.painted(p[0], p[1], p[2], tones);
      mesh.painted(p[0], p[2], p[7], [tones[0], tones[2], tones[7]]);
      for (let j = 4; j < p.length; j++) {
        mesh.painted(p[2], p[j - 1], p[j], [tones[2], tones[j - 1], tones[j]]);
      }
    }
    a = b;
  }
}

export function drawAuditoriumNorthwestLandscape(mesh: WorldMesh) {
  mesh.batch("solid", fork);
  mesh.box(verge, -0.39, 0.03, hedgeSpan / 2, 0.12, 0.12, hedgeSpan + 0.98, 0xafa99d);
  mesh.withFinish("greenery", () => drawForkBed(mesh));
  for (const u of [-0.47, 0.47]) mesh.box(board, u, 0, 0, 0.061, 2.26, 0.061, 0xa7afac);
  mesh.box(board, 0, 1.53, -0.056, 1.46, 0.96, 0.086, 0xe2ece9);
  const face = (u: number, y: number) => board(u, y, -0.109);
  const mark = (u: number, y: number) => board(u, y, -0.12);
  const white = 0xf4f6dd;
  // Three rows above each arrow. The lettering cannot be read reliably.
  for (const u of [-0.35, 0.35]) {
    mesh.quad(face(u - 0.338, 1.56), face(u - 0.338, 2.46), face(u + 0.338, 2.46), face(u + 0.338, 1.56), 0x185da9);
    for (const y of [1.94, 2.13, 2.32]) {
      mesh.quad(mark(u - 0.245, y - 0.035), mark(u - 0.245, y + 0.035),
        mark(u + 0.245, y + 0.035), mark(u + 0.245, y - 0.035), 0xbedfee);
    }
  }
  mesh.quad(mark(-0.43, 1.66), mark(-0.43, 1.72), mark(-0.14, 1.72), mark(-0.14, 1.66), white);
  mesh.triangle(mark(-0.56, 1.69), mark(-0.42, 1.78), mark(-0.42, 1.60), white);
  mesh.quad(mark(0.32, 1.60), mark(0.32, 1.75), mark(0.38, 1.75), mark(0.38, 1.60), white);
  mesh.triangle(mark(0.25, 1.74), mark(0.35, 1.84), mark(0.45, 1.74), white);

  // The leafy nose near the fork continues around to a short exposed stone
  // course on the west branch. Keep both behind the existing curb and paint.
  const bank = frame(-201, 621);
  mesh.batch("solid", { x: -201, z: 621 });
  for (const [x, z, r, h, color] of [
    [2.45, -0.73, 0.96, 0.68, 0x526c45], [1.25, -0.77, 1.20, 0.88, 0x56754a],
    [0.12, -0.26, 1.30, 0.93, 0x4d6945], [-1.24, 0.62, 1.44, 1.07, 0x62804d],
    [-2.72, 1.08, 1.53, 1.17, 0x526d48], [-4.03, 1.76, 1.43, 0.99, 0x4b6843],
  ]) foliage(mesh, bank, x, h * 0.39, z, r, h, r * 0.82, color, x * 0.41, true);
  for (const [x, z, r, h, color] of [
    [-0.35, -2.60, 0.58, 0.32, 0x999488], [-1.25, -2.48, 0.62, 0.44, 0x86867c],
    [-2.21, -2.06, 0.58, 0.39, 0x9b9889], [-3.30, -1.77, 0.75, 0.53, 0x868580],
    [-4.54, -1.43, 0.67, 0.42, 0x99978b], [-5.47, -1.05, 0.61, 0.36, 0x858779],
    [-6.48, -0.78, 0.78, 0.50, 0x929084],
  ]) mesh.column(bank(x, 0.02, z), bank(x - 0.13, h, z + 0.15), r, r * 0.68, color, 5);

  for (const tree of trees) {
    mesh.batch("solid", tree);
    const at = frame(tree.x, tree.z), { height, radius, lean, crown } = tree;
    const joint = at(lean * 0.47, height * 0.46, -0.18), top = at(lean, height * 0.84, -0.5);
    mesh.column(at(0, 0, 0), joint, radius, radius * 0.69, 0x746452, 4, false);
    mesh.column(joint, top, radius * 0.69, radius * 0.22, 0x746452, 4, false);
    mesh.column(joint, at(lean - crown * 0.82, height * 0.67, -crown * 0.50),
      radius * 0.40, radius * 0.12, 0x746452, 3, false);
    for (const [x, dy, z, scale, color] of [
      [-0.81, 0.64, -0.46, 0.89, 0x547b49], [0.84, 0.68, 0.02, 0.83, 0x668849],
      [0.05, 0.88, -0.06, 0.93, 0x70924e],
    ]) {
      foliage(mesh, at, lean + x * crown, height * dy, z * crown - 0.40,
        crown * scale, height * 0.14, crown * scale * 0.98, color, dy * 4);
    }
  }
  roadDisc(mesh, speedSign, signFace, 1.69, 0.29, false);
  roadDisc(mesh, mirror, frame(mirror.x, mirror.z, 1.08), 2.13, 0.31, true);
}
