import { pavingAlong } from "./pavementFinish";
import { auditoriumBuilding, auditoriumEave } from "./auditoriumBuilding";
import { drawAuditoriumSouthwest, southwestApronHeight } from "./auditoriumSouthwest";
import { frontFace } from "./campusLandmarks";
import { insideRing } from "./groundMovement";
import { drawParkingLine } from "./parkingMarkings";
import { frame, type WorldMesh } from "./worldMesh";

// Kakao 1212020600 and 1212020604, June 2026, show the tall gray door beside
// the north end of the west wall and three shallow steps. Fit the exterior
// geometry to the surveyed west wall; dimensions and the threshold are estimates.
const north = auditoriumBuilding.points[6], south = auditoriumBuilding.points[5];
const yaw = Math.atan2(north.z - south.z, south.x - north.x);
const entranceOffset = 0.139;
const origin = {
  x: north.x + (south.x - north.x) * entranceOffset,
  z: north.z + (south.z - north.z) * entranceOffset,
};
const at = frame(origin.x, origin.z, yaw);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const road = 0.028, paving = 0.057, rise = 0.137, steps = 3;
const toe = -2.54, tread = 0.35, head = toe + steps * tread, top = paving + steps * rise;
const stairLeft = -1.02, stairRight = 0.97;
// 1212021367 / 1371. The rail runs OUT from the end wall toward the
// carriageway. It is not parallel to the service doors behind the stairs.
const fins = [-3.88, 1.10, 4.23], finFront = -2.48, halfFin = 0.11;
const rail = { u: -4.18, front: -3.52, back: -0.08 };
const laneWalk = [
  { x: -194.04, z: 613.0 }, { x: -190.02, z: 588.38 },
  { x: -188.70, z: 588.51 }, { x: -192.57, z: 612.23 },
];
const laneWalkY = 0.13;

function point(u: number, v: number) {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

function projection(center: number, half: number, front: number, back: number) {
  return { points: [point(center - half, front), point(center - half, back),
    point(center + half, back), point(center + half, front)] };
}
export const westReturnFootprints = [
  ...fins.map(u => projection(u, halfFin, finFront, 0)),
  projection(rail.u, 0.04, rail.front, rail.back),
];

const start = { ...point(0, -8.75), yaw, pitch: -0.07 };
const door = point(0, -0.49);
export const auditoriumWestEntrance = { start, door, approach: [start, point(0, -3.12), door] };

export function auditoriumWestEntranceHeight(x: number, z: number) {
  const dx = x - origin.x, dz = z - origin.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  if (u >= stairLeft && u <= stairRight && v >= toe && v <= 0) {
    return v >= head ? top : paving + (Math.floor((v - toe) / tread) + 1) * rise;
  }
  if (u >= -4.45 && u <= 4.44 && v >= -2.90 && v < 0) return paving;
  if (u >= -4.45 && u <= 4.44 && v >= -7.56 && v < -2.9) {
    return road + (paving - road) * Math.max(0, (v + 3.74) / 0.84);
  }
  if (u >= -2.2 && u <= 2.65 && v >= -9.36 && v < -7.56) return paving;
  if (insideRing(x, z, laneWalk)) return laneWalkY;
  return southwestApronHeight(x, z);
}

function drawWestLane(mesh: WorldMesh) {
  mesh.batch("ground", laneWalk[0]);
  // June 1212021363 shows a second zebra on the west branch of the fork.
  // The north zebra by Practice Hall is part of the Practice Hall approach.
  const cross = frame(-197.36, 614.9, -1.716), paint = 0xe7e4d8, y = 0.048;
  for (let i = 0; i < 7; i++) {
    const a = -2.60 + i * 0.79, b = a + 0.43;
    mesh.quad(cross(a, y, -0.91), cross(a, y, 0.91), cross(b, y, 0.91), cross(b, y, -0.91), paint);
  }
  // The northbound lane ends with a combined through/left arrow followed
  // by a white bar at the tip of the yellow line (1212021351 and 1359).
  // Match the shuttle stripe at the south end. The ortho puts the bar
  // just short of the corner mirror, on the building side of the road.
  const tip: [number, number] = [-189.77, 609.82];
  const start: [number, number] = [-186.85, 592.40];
  drawParkingLine(mesh, tip, start, 0.056, 0xe1bd55, 0.12);
  const lane = frame(...tip, Math.atan2(tip[0] - start[0], tip[1] - start[1]));
  const stripe = (x: number, z: number) => lane(x, 0.056, z);
  mesh.quad(stripe(0.06, 0), stripe(2.29, 0), stripe(2.29, -0.36), stripe(0.06, -0.36), paint);
  mesh.quad(stripe(1.27, -5.76), stripe(1.27, -2.24), stripe(1.49, -2.24), stripe(1.49, -5.76), paint);
  mesh.triangle(stripe(1.00, -2.24), stripe(1.38, -1.13), stripe(1.76, -2.24), paint);
  mesh.quad(stripe(1.27, -4.26), stripe(0.83, -3.82), stripe(0.83, -3.50), stripe(1.27, -3.94), paint);
  mesh.triangle(stripe(0.83, -4.16), stripe(0.27, -3.35), stripe(0.83, -3.16), paint);
  const [a, b, c, d] = laneWalk;
  mesh.withPaving(pavingAlong("slab", a, b), () => mesh.floor(laneWalk, laneWalkY, 0xb8ae9e));
  mesh.withPaving(pavingAlong("concrete", c, d), () => {
    const shift = (p: ReturnType<typeof point>) => ({ x: p.x - 0.14, z: p.z - 0.023 });
    mesh.floor([c, d, shift(d), shift(c)], laneWalkY + 0.002, 0xc6c4b9);
  });
  for (const [first, last] of [[a, b], [b, c], [c, d], [d, a]]) {
    mesh.quad([first.x, road, first.z], [first.x, laneWalkY, first.z],
      [last.x, laneWalkY, last.z], [last.x, road, last.z], 0xa6a498);
  }
}

export function drawAuditoriumWestEntrance(mesh: WorldMesh) {
  function floor(left: number, right: number, front: number, back: number, low: number, high: number, color: number) {
    mesh.quad(at(left, low, front), at(left, high, back), at(right, high, back), at(right, low, front), color);
  }

  mesh.batch("ground", origin);
  const stone = pavingAlong("slab", point(0, toe), point(0, head));
  mesh.withPaving(pavingAlong("concrete", point(0, -9.36)), () =>
    floor(-2.2, 2.65, -9.36, -7.56, paving, paving, 0xaa9c8b));
  mesh.withPaving(pavingAlong("asphalt", start), () => {
    floor(-4.45, 4.44, -7.56, -3.74, road, road, 0x8d8981);
    floor(-4.45, 4.44, -3.74, -2.90, road, paving, 0x87857d);
    floor(1.10, 4.44, -2.90, 0, paving, paving, 0x656561);
  });
  mesh.withPaving(pavingAlong("concrete", origin), () => {
    floor(-4.45, 1.10, -2.90, 0, paving, paving, 0x9b9690);
  });
  for (let i = 0; i < steps; i++) {
    const v = toe + tread * i, y = paving + (i + 1) * rise;
    mesh.withPaving(stone, () => floor(stairLeft, stairRight, v, v + tread, y, y, 0xc5c0b3));
    floor(stairLeft, stairRight, v, v + 0.029, y + 0.001, y + 0.001, 0xd4d0c5);
    frontFace(at, mesh, stairLeft, stairRight, y - rise, y, v, 0xa5a098);
    mesh.quad(at(stairRight, paving, v), at(stairRight, y, v), at(stairRight, y, v + tread),
      at(stairRight, paving, v + tread), 0xb2ada2);
  }
  mesh.withPaving(pavingAlong("brick", origin), () =>
    floor(stairLeft, stairRight, head, 0.015, top, top, 0xad856a));

  mesh.batch("solid", origin);
  const wall = 0xd9dad1;
  frontFace(at, mesh, -3.82, 1.10, paving, 5.9, -0.102, wall);
  for (const u of fins) mesh.box(at, u, paving, finFront / 2, halfFin * 2,
    auditoriumEave - paving, -finFront, wall);
  mesh.box(at, 0.18, auditoriumEave - 0.23, finFront / 2, 8.34, 0.23, -finFront, wall);
  for (const v of [rail.front + 0.36, rail.back - 0.36]) {
    mesh.box(at, rail.u, 0.03, v, 0.075, 0.41, 0.075, 0x393733);
    mesh.box(at, rail.u, 0.44, v, 0.075, 0.43, 0.075, 0xebbf54);
  }
  const span = (rail.back - rail.front) / 7;
  for (let i = 0; i < 7; i++) {
    mesh.box(at, rail.u, 0.87, rail.front + span * (i + 0.5), 0.072, 0.075, span,
      i % 2 ? 0x393733 : 0xebbf54);
  }
  frontFace(at, mesh, -0.56, 0.56, top, top + 2.20, -0.14, 0x717874);
  frontFace(at, mesh, -0.47, 0.47, top + 0.025, top + 1.91, -0.15, 0x929996);
  frontFace(at, mesh, -0.47, 0.47, top + 1.96, top + 2.13, -0.15, 0x3c4c4c);
  frontFace(at, mesh, -0.43, -0.365, top + 0.91, top + 0.95, -0.16, 0xd4d7cf);
  // 1212021367. Detached utility panels do not imply a pedestrian route.
  frontFace(at, mesh, -3.39, -2.51, 2.16, 3.42, -0.133, 0x303d40);
  for (let i = 0; i < 5; i++) {
    const u = -3.30 + i * 0.17;
    frontFace(at, mesh, u, u + 0.023, 2.16, 3.42, -0.154, 0x9eacb1);
  }
  frontFace(at, mesh, -3.39, -2.51, 2.62, 2.67, -0.154, 0x829193);
  mesh.box(at, -3.61, 0, -0.177, 0.069, 5.9, 0.088, 0xaab2ac);
  frontFace(at, mesh, 1.85, 3.38, paving, 2.06, -0.097, 0x6c797f);
  for (const u of [1.89, 2.64]) {
    frontFace(at, mesh, u, u + 0.69, paving + 0.02, 2.02, -0.118, 0x919da4);
    frontFace(at, mesh, u + 0.16, u + 0.44, 1.36, 1.5, -0.132, 0xbfc7be);
  }
  drawWestLane(mesh);
  drawAuditoriumSouthwest(mesh);
}
