import { frontFace } from "./campusLandmarks";
import { pavingAlong } from "./pavementFinish";
import type { WorldPoint } from "./campusWorld";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

// The signed corner entrance appears in school VR 282930 and June 2025
// Kakao 1198345671, with the stairs in front and a ramp along the west wall.
// VWorld's 공릉동 B주택 confirms two floors and the stepped rear wing. The
// portal edge and staircase dimensions follow the street-view photo fit.
const corner = { x: 68.9, z: 581.5 }, east = { x: 75.5, z: 586.6 };
const west = { x: 63.7, z: 588.5 };
const rearWalls = [{ x: 80.85, z: 589.51 }, { x: 77.11, z: 594.79 },
  { x: 72.13, z: 591.51 }, { x: 69.45, z: 595.06 }, { x: 63.66, z: 590.67 }];
const sideWalls = [east, ...rearWalls, west];
const yaw = -Math.atan2(east.z - corner.z, east.x - corner.x);
const s = Math.sin(yaw), c = Math.cos(yaw), at = frame(corner.x, corner.z, yaw);
const width = Math.hypot(east.x - corner.x, east.z - corner.z);
const paving = 0.058, riser = 0.148, count = 5, upper = paving + riser * count;
const toe = -2.37, tread = 0.33, head = toe + count * tread;
const recessWidth = 2.48, recessDepth = 1.84, postWidth = 0.25, postDepth = 0.34;
const rampLeft = -1.77, rampBottom = 7.54;
const brick = 0xa97660, metal = 0x999087;

function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

function rectangle(left: number, right: number, front: number, back: number) {
  return [point(left, front), point(left, back), point(right, back), point(right, front)];
}

export const counselingBuildingId = 8000000002;
export const counselingBuildingFootprint = { points: [point(recessWidth, 0), ...sideWalls,
  point(0, recessDepth), point(recessWidth, recessDepth)] };
export const counselingBuildingRoof = { id: counselingBuildingId, points: [corner, ...sideWalls], height: 6.4 };

const start = { x: 70.6, z: 575.6, yaw: -0.215, pitch: -0.015 };
const door = point(1.28, 1.29);
export const counselingEntrance = { start, door,
  approach: [start, point(1.2, toe - 0.65), point(1.2, head + 0.26), door] };
export const counselingRampApproach = [start, point(-2.76, -3.3), point(-2.76, rampBottom + 0.56),
  point(-0.94, rampBottom + 0.56), point(-0.94, 5.1), point(-0.94, 1.16), point(0.63, 1.16), door];

const rampHeight = (v: number) => paving + (upper - paving) * (rampBottom - v) / (rampBottom - recessDepth);
export function counselingEntranceHeight(x: number, z: number) {
  if (x < 61 || x > 74 || z < 577 || z > 590) return;
  const dx = x - corner.x, dz = z - corner.z;
  const u = dx * c - dz * s, v = dx * s + dz * c;
  if (u >= postWidth && u <= recessWidth && v >= toe && v < head)
    return paving + riser * (Math.floor((v - toe) / tread) + 1);
  if (u >= rampLeft && u <= recessWidth && v >= head && v <= recessDepth) return upper;
  if (u >= rampLeft && u <= 0.05 && v > recessDepth && v <= rampBottom) return rampHeight(v);
  if (u > -1.95 && u < 2.63 && v >= toe - 0.75 && v < toe) return paving;
}

export const counselingEntranceFootprints = [
  { points: rectangle(0, postWidth, 0, postDepth) },
  { points: rectangle(rampLeft - 0.14, rampLeft + 0.06, -0.61, rampBottom) },
  { points: rectangle(2.43, 2.56, toe + 0.02, head + 0.25) },
  { points: rectangle(0.45, 2.24, recessDepth - 0.10, recessDepth + 0.02) },
  { points: rectangle(-1.87, 0.25, -2.27, head + 0.04) },
];

export const counselingEntranceLabels: WorldLabel[] = [
  { text: "학생상담센터", center: at(1.21, 3.27, -0.162), groundAnchor: corner,
    right: [c, -s], width: 2.16, height: 0.33, color: "#273f77" },
  { text: "STUDENT COUNSELING CENTER", center: at(1.21, 3.03, -0.162), groundAnchor: corner,
    right: [c, -s], width: 2.17, height: 0.14, color: "#273f77" },
];

export function drawCounselingBuilding(mesh: WorldMesh) {
  mesh.batch("solid", corner);
  const { height, points } = counselingBuildingRoof;
  frontFace(at, mesh, 0, width, 2.94, height, 0, brick);
  frontFace(at, mesh, recessWidth, width, 0, 2.94, 0, brick);
  mesh.floor(points, height, 0xb7ada1);
  mesh.box(at, postWidth / 2, 0, postDepth / 2, postWidth, 2.96, postDepth, brick);
  mesh.box(at, recessWidth + 0.048, 0, recessDepth / 2, 0.096, 2.95, recessDepth, 0x9b6b56);
  mesh.box(at, recessWidth / 2, upper - 0.07, recessDepth, recessWidth, 2.25, 0.13, 0x865e4d);
  mesh.box(at, recessWidth / 2, 2.90, recessDepth / 2, recessWidth, 0.12, recessDepth, 0xb9b3a5);

  for (const [i, from] of sideWalls.entries()) {
    const to = sideWalls[i + 1] ?? corner;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const wall = frame(from.x, from.z, -Math.atan2(to.z - from.z, to.x - from.x));
    frontFace(wall, mesh, 0, length, 2.94, height, 0, brick);
    frontFace(wall, mesh, 0, length - (to === corner ? recessDepth : 0), 0, 2.94, 0, brick);
    if (length < 3) continue;
    for (const y of [1.54, 4.5]) {
      frontFace(wall, mesh, length * 0.54, length * 0.68, y, y + 0.98, -0.034, 0xc6c3b9);
      frontFace(wall, mesh, length * 0.55, length * 0.67, y + 0.04, y + 0.94, -0.048, 0x597671);
    }
  }
  for (const [x, y, w] of [[1.24, 4.54, 1.22], [3.65, 4.55, 1.85], [6.32, 4.55, 1.86],
    [3.67, 1.64, 1.93], [6.33, 1.64, 1.89]]) {
    frontFace(at, mesh, x - w / 2 - 0.08, x + w / 2 + 0.08, y - 0.087, y, -0.076, 0xcecbc1);
    frontFace(at, mesh, x - w / 2, x + w / 2, y, y + 0.94, -0.04, 0xc7c3ba);
    frontFace(at, mesh, x - w / 2 + 0.055, x + w / 2 - 0.055, y + 0.052, y + 0.888, -0.052, 0x64817d);
    frontFace(at, mesh, x - 0.052, x + 0.052, y, y + 0.94, -0.06, 0xc7c3ba);
  }
}

export function drawCounselingEntrance(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", corner), () => mesh.floor(rectangle(-1.95, 7.84, -3.76, -0.015), 0.049, 0x8d8b83));
  mesh.withPaving(pavingAlong("concrete", corner), () => mesh.floor(rectangle(-1.95, 2.63, toe - 0.75, toe), paving, 0x9d9a93));
  mesh.batch("solid", corner);
  mesh.withPaving(pavingAlong("slab", corner, point(0, 1)), () => {
    for (let i = 0; i < count; i++)
      mesh.box(at, (postWidth + recessWidth) / 2, paving, toe + (i + 0.5) * tread,
        recessWidth - postWidth, (i + 1) * riser, tread, 0xb9bab6);
    mesh.box(at, (rampLeft + recessWidth) / 2, paving, (head + recessDepth) / 2,
      recessWidth - rampLeft, upper - paving, recessDepth - head, 0xb9bab6);
  });
  mesh.withPaving(pavingAlong("concrete", point(0, rampBottom), point(0, recessDepth)), () =>
    mesh.quad(at(rampLeft, upper, recessDepth), at(rampLeft, paving, rampBottom),
      at(0.03, paving, rampBottom), at(0.03, upper, recessDepth), 0xb4b4ae));
  mesh.quad(at(rampLeft, paving - 0.01, recessDepth), at(rampLeft, paving - 0.01, rampBottom),
    at(rampLeft, paving, rampBottom), at(rampLeft, upper, recessDepth), brick);
  mesh.box(at, rampLeft / 2 + 0.05, paving, (-2.27 + head) / 2, Math.abs(rampLeft) + 0.21,
    upper - paving, head + 2.27, brick);
  for (let u = rampLeft + 0.3; u < 0.06; u += 0.47)
    mesh.column(at(u, upper - 0.025, -1.56), at(u, upper + 0.27, -1.56), 0.37, 0.26, 0x788d42, 7);

  for (let v = -0.52; v <= rampBottom; v += 0.76) {
    const y = v <= recessDepth ? upper : rampHeight(v);
    mesh.column(at(rampLeft, y, v), at(rampLeft, y + 0.76, v), 0.038, 0.032, metal);
  }
  for (const [from, to, low, high] of [[-0.58, recessDepth, upper, upper], [recessDepth, rampBottom, upper, paving]])
    mesh.quad(at(rampLeft, low + 0.70, from), at(rampLeft, low + 0.76, from),
      at(rampLeft, high + 0.76, to), at(rampLeft, high + 0.70, to), metal);
  mesh.column(at(2.49, paving + riser, toe + 0.12), at(2.49, paving + riser + 0.74, toe + 0.12), 0.037, 0.031, metal);
  mesh.column(at(2.49, upper, head + 0.47), at(2.49, upper + 0.74, head + 0.47), 0.037, 0.031, metal);
  mesh.quad(at(2.49, paving + riser + 0.68, toe + 0.12), at(2.49, paving + riser + 0.74, toe + 0.12),
    at(2.49, upper + 0.74, head + 0.47), at(2.49, upper + 0.68, head + 0.47), metal);

  mesh.box(at, 1.24, upper, recessDepth - 0.06, 1.71, 2.11, 0.12, 0x544945);
  mesh.box(at, 1.24, upper + 0.16, recessDepth - 0.13, 1.46, 1.82, 0.05, 0x485954);
  mesh.box(at, 1.24, upper + 0.16, recessDepth - 0.161, 0.052, 1.82, 0.043, metal);
  mesh.box(at, 1.06, upper + 0.76, recessDepth - 0.19, 0.05, 0.43, 0.04, 0xbeb8ad);
  mesh.box(at, 1.20, 2.88, -0.066, 2.36, 0.61, 0.13, 0xf6f4ef);
  // 1198345671 and 1212020954. The dark blue corner directory hangs
  // below the white lintel on the left masonry return, above the planter.
  mesh.box(at, 0.13, 1.57, -0.064, 0.46, 0.94, 0.072, 0x223977);
  for (const h of [1.78,1.96,2.32]) frontFace(at,mesh,-0.05,0.30,h,h+0.021,-0.107,0xafc8d6);
}
