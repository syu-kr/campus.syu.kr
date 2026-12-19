import type { WorldPoint } from "./campusWorld";
import { centennialBuildingOutline } from "./centennialGeometry";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// Registered to the rear eave and the inside of the bend. June 2026 Kakao
// 1212021806/1810 show the curving stone face, dark foliage and the bank lamp;
// the 2025-10-28 orthophoto fixes the edge relative to the access lane.
const bankFace = [
  { x: -186.9, z: 544.1, top: 0.38 }, { x: -187.55, z: 545.37, top: 0.47 },
  { x: -188.22, z: 546.92, top: 0.58 }, { x: -189.31, z: 548.52, top: 0.64 },
  { x: -190.98, z: 549.94, top: 0.69 }, { x: -192.68, z: 550.91, top: 0.72 },
  { x: -194.07, z: 551.42, top: 0.67 },
];
const bankBack = bankFace.map(({ x, z }) => ({ x: x - 0.94, z: z - 0.72 }));
const lamp = { x: -189.64, z: 547.1, radius: 0.055 };
const trees = [
  { x: -192.65, z: 548.32, radius: 0.25, height: 9.25, spread: 3.94 },
  { x: -196.12, z: 551.8, radius: 0.30, height: 10.15, spread: 4.25 },
];

const [,, rearWest, rearEast] = centennialBuildingOutline;
const rearYaw = -Math.atan2(rearWest.z - rearEast.z, rearWest.x - rearEast.x);
const rear = frame(rearEast.x, rearEast.z, rearYaw);
const hedge = [
  { x: 6.55, front: -1.02, back: -0.44, top: 0.25 },
  { x: 12.1, front: -1.12, back: -0.38, top: 0.31 },
  { x: 15.8, front: -0.99, back: -0.44, top: 0.27 },
  { x: 17.12, front: -0.90, back: -0.46, top: 0.23 },
];
const cornerShrub = { x: -166.30, z: 542.26, radius: 0.56 };
const fromVertex = ([x, , z]: Vertex): WorldPoint => ({ x, z });
// Anchor the turnaround to the wall and stone face. The canopy obscures
// the exact outer edge and the parking count, so omit individual bay lines.
const drive = [
  rearEast, rearWest, { x: -187, z: 525 }, { x: -196, z: 522 }, { x: -199.5, z: 534 },
  { x: -195.8, z: 541.5 }, bankFace[0], ...bankFace.slice(1, 4),
  { x: -185.4, z: 554.6 }, { x: -176, z: 558 }, { x: -164.3, z: 549.7 },
];
const court = [
  { x: -190.2, z: 534.1 }, { x: -180.18, z: 506.24 }, { x: -204.9, z: 497.2 },
  { x: -209.2, z: 508.3 }, { x: -206.4, z: 516.1 }, { x: -199.5, z: 530.7 },
];
const bed = { x: -197, z: 517.6 }, radius = 3.05;
const circle = Array.from({ length: 14 }, (_, i) => ({
  x: bed.x + radius * Math.cos(i * Math.PI / 7), z: bed.z + radius * Math.sin(i * Math.PI / 7),
}));
const stops = [7.2, 9.82, 12.44, 15.06, 17.68];
const courtY = 0.041, driveY = 0.034;

export function internationalRearHeight(x: number, z: number) {
  if (x < -210 || x > -164 || z < 497 || z > 558) return;
  if (insideRing(x, z, court)) return courtY;
  if (insideRing(x, z, drive)) return driveY;
}

export const internationalRearLandscapeFootprints = [
  { points: [...bankFace.map(({ x, z }) => ({ x, z })), ...[...bankBack].reverse()] },
  { points: [
    ...hedge.map(p => fromVertex(rear(p.x, 0, p.front))),
    ...[...hedge].reverse().map(p => fromVertex(rear(p.x, 0, p.back))),
  ] },
  { points: circle },
  ...stops.map(u => ({ points: [rear(u - 0.77, 0, -1.96), rear(u + 0.77, 0, -1.96),
    rear(u + 0.77, 0, -1.76), rear(u - 0.77, 0, -1.76)].map(fromVertex) })),
];
export const internationalRearLandscapeTrunks = [lamp, ...trees.map(({ x, z, radius }) => ({ x, z, radius })), cornerShrub];

function drawBend(mesh: WorldMesh) {
  mesh.batch("solid", bankFace[3]);
  const stone = [0x79796e, 0x8b897c, 0x696b62, 0xa39e86];
  for (let i = 1; i < bankFace.length; i++) {
    const a = bankFace[i - 1], b = bankFace[i];
    const backA = bankBack[i - 1], backB = bankBack[i];
    mesh.quad([a.x, 0.02, a.z], [a.x, a.top, a.z], [b.x, b.top, b.z], [b.x, 0.02, b.z], 0x595d51);
    mesh.quad([a.x, a.top, a.z], [backA.x, a.top + 0.10, backA.z],
      [backB.x, b.top + 0.10, backB.z], [b.x, b.top, b.z], i % 2 ? 0x6c754d : 0x777c53);
    const rock = (t: number, y: number, n: number): Vertex => [
      a.x + (b.x - a.x) * t + n, 0.024 + (a.top + (b.top - a.top) * t - 0.024) * y,
      a.z + (b.z - a.z) * t + n * 0.38,
    ];
    // The cut stones sit in staggered courses with visible dark seams.
    const split = i % 2 ? 0.46 : 0.61;
    for (const [left, right, base, top, lip] of [
      [0.012, split - 0.022, 0.05, 0.48, 0.10], [split + 0.012, 0.985, 0.07, 0.44, 0.13],
      [0.014, 0.985, 0.53, 0.91, 0.067],
    ]) {
      if (i <= 2 && left > 0.2) continue;
      mesh.quad(rock(left, base, 0.021), rock(left + 0.035, top, lip),
        rock(right - 0.035, top, lip * 0.84), rock(right, base, 0.028), stone[(i + Math.round(base * 4)) % stone.length]);
    }
  }
}

function drawHedges(mesh: WorldMesh) {
  mesh.batch("solid", rearEast);
  for (let i = 1; i < hedge.length; i++) {
    const a = hedge[i - 1], b = hedge[i];
    mesh.quad(rear(a.x, 0.035, a.front), rear(a.x, a.top, a.front + 0.08),
      rear(b.x, b.top, b.front + 0.08), rear(b.x, 0.035, b.front), 0x4d6740);
    mesh.quad(rear(a.x, a.top, a.front + 0.08), rear(a.x, a.top + 0.015, a.back),
      rear(b.x, b.top + 0.015, b.back), rear(b.x, b.top, b.front + 0.08), 0x64824a);
  }
  const atCorner = frame(cornerShrub.x, cornerShrub.z);
  mesh.batch("solid", cornerShrub);
  mesh.column(atCorner(0, 0.11, 0), atCorner(0.09, 0.82, 0), 0.75, 0.55, 0x536f43, 5, false);
  mesh.column(atCorner(0.09, 0.82, 0), atCorner(0.05, 1.26, 0), 0.55, 0, 0x63814a, 5, false);
  for (const [x, z, radius, base, height] of [
    [-189.81, 547.64, 0.73, 0.70, 0.62], [-191.23, 548.87, 0.82, 0.76, 0.58],
    [-192.82, 549.73, 0.95, 0.78, 0.66],
  ]) {
    mesh.batch("solid", { x, z });
    mesh.column([x, base, z], [x + 0.09, base + height, z], radius, 0, 0x536f43, 6, false);
  }
}

function drawCanopy(mesh: WorldMesh) {
  for (const [i, tree] of trees.entries()) {
    const { x, z, radius, height, spread } = tree;
    mesh.batch("solid", tree);
    const elbow: Vertex = [x + 0.36, height * 0.46, z - 0.09];
    mesh.column([x, 0.02, z], elbow, radius, radius * 0.71, 0x706a51, 3, false);
    mesh.column(elbow, [x + 0.97, height * 0.79, z + 0.15], radius * 0.71, radius * 0.28, 0x635943, 3, false);
    for (const [offset, zOffset, level, size, color] of [
      [-0.38, -0.13, 0.70, 0.70, 0x546e42], [0.37, 0.11, 0.75, 0.71, 0x486840], [0.08, -0.05, 0.90, 0.72, 0x5c7847],
    ]) {
      const cx = x + offset * spread + 0.33, cz = z + zOffset * spread, y = height * level;
      const w = spread * size;
      const rim = (j: number): Vertex => {
        const a = j * Math.PI * 0.4 + 0.6 + i * 0.47;
        return [cx + w * Math.cos(a) * (j % 3 === 0 ? 0.85 : 1), y + 0.20 * Math.sin(a * 2), cz + w * 0.86 * Math.sin(a)];
      };
      for (let j = 0; j < 5; j++) {
        const a = rim(j), b = rim((j + 1) % 5);
        mesh.triangle(a, [cx - 0.14, y + 1.14, cz - 0.04], b, color);
        mesh.triangle(b, [cx + 0.13, y - 0.63, cz + 0.18], a, color, 0.82);
      }
    }
  }
}

export function drawInternationalRearLandscape(mesh: WorldMesh) {
  mesh.batch("ground", rearEast);
  mesh.withPaving(pavingAlong("asphalt", rearEast, rearWest), () => mesh.floor(drive, driveY, 0x80817c));
  mesh.withPaving(pavingAlong("brick", rearEast, rearWest), () => mesh.floor(court, courtY, 0xa58472));
  for (const start of [1.4, 19.1]) {
    const yellow = 0xd9af49;
    for (const z of [-4.95, -1.25]) {
      mesh.quad(rear(start, 0.041, z), rear(start, 0.041, z + 0.11),
        rear(start + 3.95, 0.041, z + 0.11), rear(start + 3.95, 0.041, z), yellow);
    }
    for (let u = start; u < start + 3.1; u += 0.79) {
      mesh.quad(rear(u, 0.041, -4.85), rear(u + 1.45, 0.041, -1.25),
        rear(u + 1.57, 0.041, -1.25), rear(u + 0.12, 0.041, -4.85), yellow);
    }
  }
  mesh.batch("solid", rearEast);
  for (const u of stops) {
    mesh.box(rear, u, 0.034, -1.86, 1.54, 0.13, 0.20, 0x383936);
    for (const du of [-0.53, 0.53]) mesh.quad(rear(u + du - 0.1, 0.055, -1.966),
      rear(u + du - 0.1, 0.161, -1.966), rear(u + du + 0.1, 0.161, -1.966), rear(u + du + 0.1, 0.055, -1.966), 0xe2b84d);
  }
  mesh.batch("solid", bed);
  const atBed = frame(bed.x, bed.z);
  mesh.column(atBed(0, 0.04, 0), atBed(0, 0.36, 0), radius, radius, 0xa28a76, circle.length);
  mesh.column(atBed(0, 0.36, 0), atBed(0, 0.45, 0), 2.85, 2.8, 0x849155, circle.length);
  for (const [x, z, h] of [[-1.2, 0.52, 1.25], [0.1, 0, 1.77], [1.35, -0.48, 1.1]]) {
    mesh.column(atBed(x, 0.44, z), atBed(x, h, z), 1.27, 0.56, 0x557549, 7);
  }
  drawBend(mesh);
  drawHedges(mesh);
  drawCanopy(mesh);
  // The June close view resolves the pale twin lanterns and the curved stem.
  // The blue shuttle A-frame belongs to the existing shuttle scene.
  mesh.batch("solid", lamp);
  const at = frame(lamp.x, lamp.z, rearYaw);
  mesh.column(at(0, 0.57, 0), at(0, 3.48, 0), lamp.radius, 0.043, 0x879288, 3, false);
  for (const side of [-1, 1]) {
    mesh.quad(at(0, 3.41, 0), at(0, 3.45, 0), at(side * 0.32, 3.60, -0.033), at(side * 0.32, 3.56, -0.033), 0x879288);
    mesh.column(at(side * 0.32, 3.58, -0.033), at(side * 0.32, 3.46, -0.033), 0.10, 0, 0xd1d5c8, 5, false);
  }
}
