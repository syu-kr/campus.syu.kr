import { frontFace } from "./campusLandmarks";
import geography from "./campus-geometry.json";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { musicBedCourtEdge, musicBedRoadEdge } from "./musicParkingLandscape";
import { pavingAlong } from "./pavementFinish";
import { musicBuilding } from "./westAcademicGeometry";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

// SYU VR 16 shows the southwest front. Kakao 1212020596 (2026-06) shows the northeast lower door.
const map = geography.buildings.find(item => item.id === 382309969)!;
const [, ax, az] = map.nodes.find(([id]) => id === 3855015712)!;
const [, bx, bz] = map.nodes.find(([id]) => id === 3855015711)!;
const yaw = Math.atan2(az - bz, bx - ax);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const origin = { x: -241, z: 565 };
const at = frame(origin.x, origin.z, yaw);
const point = (u: number, v: number): WorldPoint => {
  const [x, , z] = at(u, 0, v);
  return { x, z };
};
type UV = readonly [u: number, v: number];
const polygon = (vertices: readonly UV[]) => vertices.map(([u, v]) => point(u, v));
const rect = (left: number, right: number, front: number, back: number) =>
  polygon([[left, front], [left, back], [right, back], [right, front]]);

const pavingY = 0.036, topY = 0.966;
const toe = -10.38, head = -7.42, stairLeft = -20.1, steps = 6;
const treadDepth = (head - toe) / steps;
const doorU = -8.75, glassV = -4.49;
const start = { ...point(doorU, -23.6), yaw, pitch: 0.016 };
const door = point(doorU, glassV - 0.4);
export const musicEntrance = {
  start,
  door,
  approach: [start, point(doorU, -13.7), point(doorU, toe - 0.3), point(doorU, head + 0.26), door],
};

const treads = Array.from({ length: steps }, (_, i) => ({
  front: toe + i * treadDepth,
  back: toe + (i + 1) * treadDepth,
  right: 14.6 - i * 0.55,
  y: pavingY + (topY - pavingY) * (i + 1) / steps,
}));
const landing = rect(stairLeft, 11.85, head, -6.98);
const portico = rect(-19.85, -6.51, -7.03, glassV + 0.04);
const plaza = polygon([
  [-28, 7.6], [-25.6, 7.8], [-23.3, -2.1], [-23.6, -5.5], [-23.7, -7.44],
  [-6.6, -7.44], [14.6, -7.44], [16.8, -5.1], [21.85, -3.9], [24, 0.8], [25.9, 3.4],
  [27.65, 1.9], [26.2, -2.3], [24.1, -7.8], [17.9, -11.35], [14.7, -15.95],
  [8.0, -17.8], [3.9, -17.2], [-0.7, -18.85], [-4.85, -22.4], [-8.2, -25.3],
  [-10.7, -24.6], [-8.6, -20.8], [-9.6, -19.5], [-13.3, -17.7], [-19, -17.7],
  [-24.4, -16], [-29.2, -13.0], [-37.7, -9.1], [-37.8, -6.1], [-33.1, -7.65],
  [-28.15, -8.1], [-26.6, -6.8], [-26.5, -0.85],
]);
// VR 16 shows light flush edging between the exposed grove path and the soil.
const groveEdges: readonly (readonly UV[])[] = [
  [[-19, -17.7], [-13.3, -17.7], [-9.6, -19.5], [-8.6, -20.8], [-10.7, -24.6]],
  [[3.9, -17.2], [-0.7, -18.85], [-4.85, -22.4], [-8.2, -25.3]],
];

// The rear images show the stone apron sloping onto the brick parking court.
// They do not identify the alignment of the separate exterior ramp listed by the university.
const rearDoorU = -7.5, rearWall = 17.42, rearDoorDepth = 0.092;
const rearDoor = point(rearDoorU, rearWall + rearDoorDepth + 0.37);
const rearLevel = 0.155, rearLip = 20.65, rearPad = 19.10;
const rearLeft = -9.94, rearRight = -6.18;
// June Kakao 1212020596/1212020598 show the whole parking polygon in red
// pavers. The asphalt fork follows the lane outside this polygon.
const rearParkingLot = (geography.greenery.find(area => area.id === 968368431)?.nodes ?? [])
  .map(([, x, z]) => ({ x, z }));
// 1212020592 / 0596: flare the mouth locally to the ring road, preserving
// the planted tip west of the crossing and the last marked bay to its east.
const rearJunction = [
  { x: -249.2, z: 605.9 }, ...musicBedRoadEdge, { x: -230.7, z: 598.1 },
  { x: -222.7, z: 601 }, { x: -216.1, z: 602.9 }, { x: -213.1, z: 605.1 },
  { x: -212.5, z: 610.3 },
];
// 1212020592 / 0596. Red pavers reach the planted island on the court
// side. The gap between the mapped lot and the kerb is not a grass strip.
const rearBedApron = [
  ...musicBedCourtEdge, { x: -241.2, z: 598.25 }, { x: -239.8, z: 594.5 },
  { x: -229.3, z: 598.65 }, { x: -225.65, z: 600.2 },
];
const rearParking = polygon([
  [-12, 20.6], [-10.18, 16.17], [-3.97, 16.17], [-3.97, 21.36], [3.19, 21.36],
  [3.19, 13.57], [5.91, 12.23], [21.5, 12.23], [23.8, 15.6], [22, 20.1],
  [17.6, 24.8], [6.8, 31.8], [1.9, 40], [-2.9, 44.9], [-6.15, 43.4],
  [-0.6, 32.5], [-3.2, 30.92], [-9.2, 25.4], [-12.1, 23.6],
]);
const rearApproach = [
  point(-4.15, 43.35), point(0.5, 35), point(-1.0, 30.85),
  point(rearDoorU, 23.7), point(rearDoorU, rearLip + 0.12), point(rearDoorU, rearPad - 0.1), rearDoor,
];
const [rearStart, rearNext] = rearApproach;
export const musicRearEntrance = {
  start: {
    ...rearStart,
    yaw: Math.atan2(rearNext.x - rearStart.x, rearNext.z - rearStart.z),
    pitch: -0.035,
  },
  door: rearDoor,
  approach: rearApproach,
};

export function musicEntranceHeight(x: number, z: number) {
  const u = (x - origin.x) * cos - (z - origin.z) * sin;
  const v = (x - origin.x) * sin + (z - origin.z) * cos;
  if (u >= stairLeft && v >= toe && v < head) {
    const tread = treads[Math.floor((v - toe) / treadDepth)];
    if (tread && u <= tread.right) return tread.y;
  }
  if (insideRing(x, z, landing) || insideRing(x, z, portico)) return topY;
  if (u >= rearLeft && u <= rearRight && v >= rearWall && v <= rearLip) {
    return pavingY + (rearLevel - pavingY) * Math.min(1, (rearLip - v) / (rearLip - rearPad));
  }
  if (insideRing(x, z, plaza) || insideRing(x, z, rearParking) || insideRing(x, z, rearParkingLot)) return pavingY;
  if (x < -212 && x > -250 && z > 594 && z < 611) {
    if (insideRing(x, z, rearBedApron)) return pavingY;
    if (insideRing(x, z, rearJunction)) return 0.031;
  }
  return undefined;
}

const jambs = [-19.59, -11.1, -6.63];
const planting = rect(11.96, 20.82, -7.39, 4.43);
const sign = { u: -21.5, v: -8.63 };
export const musicEntranceFootprints = [
  { points: rect(-10.57, -6.93, glassV, glassV + 0.34) },
  { points: rect(rearDoorU - 1.07, rearDoorU + 1.07, rearWall - 0.02, rearWall + rearDoorDepth) },
  { points: rect(stairLeft - 0.52, stairLeft, toe - 0.07, head + 0.12) },
  { points: planting },
  { points: rect(sign.u - 0.36, sign.u + 0.36, sign.v - 0.10, sign.v + 0.10) },
  { points: rect(-10.95, -8.45, 17.2, 19.08) },
  ...jambs.map(u => ({ points: rect(u - 0.24, u + 0.24, glassV - 0.64, glassV) })),
];

export const musicEntranceLabels: WorldLabel[] = [
  { text: "음악관", center: at(sign.u, 1.02, sign.v - 0.106), right: [cos, -sin], width: 0.54, height: 0.20, color: "#e9e8dd" },
];

function drawStairs(mesh: WorldMesh) {
  const granite = 0xc1b9aa;
  mesh.floor(landing, topY, granite);
  mesh.floor(portico, topY, granite);
  for (const [i, { front, back, right, y }] of treads.entries()) {
    const below = treads[i - 1]?.y ?? pavingY;
    mesh.floor(rect(stairLeft, right, front, back), y, granite);
    mesh.quad(at(stairLeft, below, front), at(stairLeft, y, front), at(right, y, front), at(right, below, front), 0xaca494);
    mesh.quad(at(right, pavingY, front), at(right, y, front), at(right, y, back), at(right, pavingY, back), 0xaca494);
    mesh.floor(rect(stairLeft, right, front, front + 0.049), y + 0.001, 0xd5cdc1);
  }
  const cheek = stairLeft - 0.52;
  mesh.quad(at(cheek, 0.22, toe), at(cheek, topY + 0.14, head), at(stairLeft, topY + 0.14, head),
    at(stairLeft, 0.22, toe), 0xd6cbbb);
  for (const u of [cheek, stairLeft]) {
    mesh.quad(at(u, pavingY, toe), at(u, 0.22, toe), at(u, topY + 0.14, head), at(u, pavingY, head), 0xaa9a88);
  }
}

// School VR 16 shows a tall blue-green glazed stack above the projecting
// brick bay and a narrow pair of windows on its left. Widths are photo fits.
function drawMusicTower(mesh: WorldMesh) {
  const ivory = 0xe1ddd0, brick = 0xa6634e, trim = 0x455556;
  const face = (l: number, r: number, y: number, top: number, depth: number, color: number) =>
    frontFace(at, mesh, l, r, y, top, depth, color);
  const depth = -6.05;
  face(-6.56, 1.57, 4.01, 15.58, depth, brick);
  for (const u of [-6.56, 1.57])
    mesh.quad(at(u, 4.01, depth), at(u, 15.58, depth), at(u, 15.58, -4.55), at(u, 4.01, -4.55), 0x874c40);
  mesh.quad(at(-6.56, 15.58, depth), at(1.57, 15.58, depth),
    at(1.57, 15.58, -4.55), at(-6.56, 15.58, -4.55), 0x938474);
  for (const y of [5.2, 9.12]) {
    face(-5.34, -4.18, y, y + 1.83, -6.12, ivory);
    face(-5.26, -4.26, y + 0.1, y + 1.75, -6.16, 0x506a6b);
    face(-4.79, -4.73, y + 0.1, y + 1.75, -6.20, ivory);
  }
  face(-3.51, 1.57, 4.28, 15.24, -6.12, trim);
  for (const y of [4.51, 7.84, 11.17]) {
    face(-3.43, 1.5, y, y + 2.15, -6.17, 0x57979c);
    face(-3.43, 1.5, y + 2.15, y + 3.23, -6.17, 0x3e7178);
    face(-3.43, 1.5, y + 2.1, y + 2.17, -6.20, trim);
  }
  for (let i = 1; i < 6; i++) {
    const u = -3.43 + i * 4.93 / 6;
    face(u - 0.026, u + 0.026, 4.51, 14.4, -6.21, trim);
  }
  face(-6.76, 1.78, 15.41, 15.65, -6.19, ivory);
}

function drawPortal(mesh: WorldMesh) {
  drawMusicTower(mesh);
  const tile = 0x4c4743, ivory = 0xd4cfc3, glass = 0x547977;
  mesh.box(at, doorU, topY, glassV + 0.16, 4.37, 2.95, 0.28, tile);
  mesh.box(at, doorU, topY + 0.055, glassV - 0.006, 2.53, 2.32, 0.03, glass);
  for (const u of [-10.02, -8.75, -7.48]) mesh.box(at, u, topY + 0.06, glassV - 0.028, 0.072, 2.29, 0.028, 0xb1a493);
  for (const u of [doorU - 0.16, doorU + 0.16]) mesh.box(at, u, topY + 0.96, glassV - 0.05, 0.035, 0.37, 0.04, 0xc8bba8);
  mesh.box(at, -15.1, topY, glassV + 0.28, 8.55, 2.95, 0.4, ivory);
  for (const u of [-17.95, -15.1, -12.25]) mesh.box(at, u, topY + 0.41, glassV + 0.064, 1.43, 1.76, 0.045, glass);
  for (const u of jambs) mesh.box(at, u, topY, glassV - 0.28, 0.48, 2.92, 0.72, tile);
  const outer = -6.99, inner = glassV + 0.22;
  mesh.box(at, -13.03, topY + 2.78, (inner + outer) / 2, 13.28, 0.28, inner - outer, ivory);
  // Only the underside, open end and sides of each joist are visible below the canopy.
  const underside = topY + 2.63, ceiling = underside + 0.15;
  const joist = 0xbdb9ab;
  for (let u = -19.5; u < -6.6; u += 0.62) {
    const left = u - 0.06, right = u + 0.06;
    mesh.quad(at(left, underside, outer), at(right, underside, outer), at(right, underside, inner), at(left, underside, inner), joist);
    mesh.quad(at(left, underside, outer), at(left, ceiling, outer), at(right, ceiling, outer), at(right, underside, outer), joist);
    for (const edge of [left, right])
      mesh.quad(at(edge, underside, outer), at(edge, ceiling, outer), at(edge, ceiling, inner), at(edge, underside, inner), joist);
  }
  mesh.box(at, -2.09, topY, -7.06, 8.96, 2.98, 0.21, 0xa16251);
  mesh.box(at, -2.09, topY + 0.67, -7.169, 3.09, 1.98, 0.065, ivory);
  mesh.box(at, -2.09, topY + 0.73, -7.216, 2.92, 1.83, 0.040, glass);
  const trimFace = -7.26;
  mesh.quad(at(-2.126, topY + 0.72, trimFace), at(-2.126, topY + 2.56, trimFace),
    at(-2.054, topY + 2.56, trimFace), at(-2.054, topY + 0.72, trimFace), ivory);
  mesh.quad(at(-3.56, topY + 1.14, trimFace), at(-3.56, topY + 1.213, trimFace),
    at(-0.62, topY + 1.213, trimFace), at(-0.62, topY + 1.14, trimFace), ivory);
  mesh.box(at, -2.1, topY + 2.82, -7.12, 8.93, 0.36, 0.45, ivory);
  mesh.box(at, 16.39, pavingY, -7.06, 8.84, 0.57, 0.65, 0x975948);
  mesh.floor(planting, 0.62, 0x87963f);
  mesh.box(at, sign.u, pavingY, sign.v, 0.72, 1.19, 0.20, 0x1d3e65);
}

// Kakao 1212020596/0592: the projecting brick stair core has two
// individual windows, not the continuous bands of the adjoining wing.
function drawRearStairCore(mesh: WorldMesh) {
  const { points, height } = musicBuilding;
  for (const [a, b] of [[points[14], points[13]], [points[13], points[12]]]) {
    const width = Math.hypot(b.x - a.x, b.z - a.z);
    const wall = frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
    frontFace(wall, mesh, -0.08, width + 0.10, 0, height, -0.12, 0xad6c57);
    frontFace(wall, mesh, -0.08, width + 0.10, height - 0.13, height, -0.15, 0xaaa69c);
    if (a !== points[14]) continue;
    const u = width * 0.49;
    for (const [y, half] of [[4.4, 1.16], [8.52, 0.65]]) {
      frontFace(wall, mesh, u - half, u + half, y, y + 1.75, -0.15, 0xd9d7c8);
      frontFace(wall, mesh, u - half + 0.09, u + half - 0.09, y + 0.08, y + 1.67, -0.18, 0x48777b);
      // 1212020596. The narrow top opening has a single light above two small sashes.
      const transom = half < 1 ? 0.65 : 0.42;
      frontFace(wall, mesh, u - 0.04, u + 0.04, y + 0.08, y + (half < 1 ? transom : 1.67), -0.21, 0xc1c6c3);
      frontFace(wall, mesh, u - half, u + half, y + transom, y + transom + 0.07, -0.22, 0xc1c6c3);
    }
  }
}

function drawRear(mesh: WorldMesh) {
  drawRearStairCore(mesh);
  const concrete = 0xc5c0b5;
  mesh.withPaving(pavingAlong("concrete", rearDoor), () => {
    mesh.floor(rect(rearLeft, rearRight, rearWall, rearPad), rearLevel, concrete);
    mesh.quad(at(rearLeft, rearLevel, rearPad), at(rearLeft, pavingY, rearLip),
      at(rearRight, pavingY, rearLip), at(rearRight, rearLevel, rearPad), concrete);
  });
  mesh.box(at, rearDoorU, rearLevel, rearWall + 0.037, 2.14, 2.27, 0.11, 0x4f6a68);
  for (const u of [rearDoorU - 1.04, rearDoorU, rearDoorU + 1.04]) {
    mesh.box(at, u, rearLevel, rearWall + 0.11, 0.073, 2.28, 0.053, 0xb9b9ab);
  }
  mesh.box(at, rearDoorU, rearLevel + 2.16, rearWall + 0.11, 2.14, 0.07, 0.053, 0xb9b9ab);
  // The switchback fire stair is drawn above the walkable ground-level vestibule.
  for (const low of [0.31, 3.33]) {
    const mid = low + 1.51, high = mid + 1.51;
    for (const [v, from, to] of [[18.21, mid, low], [16.94, mid, high]]) {
      mesh.quad(at(-10.32, from - 0.22, v), at(-10.32, from + 0.68, v),
        at(-7.42, to + 0.68, v), at(-7.42, to - 0.22, v), concrete);
      mesh.quad(at(-10.32, from, v), at(-7.42, to, v),
        at(-7.42, to, v + 1.25), at(-10.32, from, v + 1.25), concrete);
    }
    mesh.box(at, -10.18, mid - 0.22, 18.21, 1.55, 0.90, 2.51, concrete);
    mesh.box(at, -5.79, high - 0.22, 17.50, 3.29, 0.90, 2.62, concrete);
  }
}

export function drawMusicEntrance(mesh: WorldMesh) {
  const bricks = pavingAlong("brick", origin, point(0, 1));
  if (rearParkingLot.length >= 3) {
    // The painted bays in westParking share this ground batch and draw later.
    mesh.batch("ground");
    mesh.withPaving(pavingAlong("asphalt", rearJunction[0], rearJunction[rearJunction.length - 1]),
      () => mesh.floor(rearJunction, 0.031, 0x707574));
    mesh.withPaving(bricks, () => {
      mesh.floor(rearParkingLot, pavingY, 0xbd8a79);
      mesh.floor(rearBedApron, pavingY, 0xbd8a79);
    });
  }
  mesh.batch("ground", origin);
  mesh.withPaving(bricks, () => {
    mesh.floor(plaza, pavingY, 0xad876d);
    mesh.floor(rearParking, pavingY, 0xbd8a79);
    for (const center of [-21, doorU, 7.55]) {
      mesh.floor(polygon([[center - 1.5, -12.73], [center, -11.9], [center + 1.5, -12.73], [center, -13.57]]),
        pavingY + 0.001, 0xc6bba4);
    }
  });
  for (const edge of groveEdges) {
    for (let i = 1; i < edge.length; i++) {
      const a = point(...edge[i - 1]), b = point(...edge[i]);
      const side = frame(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
      const d = Math.hypot(b.x - a.x, b.z - a.z), y = pavingY + 0.013;
      mesh.quad(side(-0.09, y, 0), side(-0.09, y, d), side(0.09, y, d), side(0.09, y, 0), 0xc1bfb2);
    }
  }
  mesh.floor(rect(-25.1, 14.2, -14.35, -14.02), pavingY + 0.002, 0xd8b945);
  // 2026-06 Kakao 1212020592 shows this yellow-white band at the asphalt
  // branch off the brick forecourt. Keep the marking flat until measured.
  const crossing = frame(-223.25, 605.1, 3.01), y = 0.065;
  mesh.withPaving(pavingAlong("asphalt", { x: -223.25, z: 605.1 }), () => {
    mesh.quad(crossing(-2.51, y - 0.004, -1.22), crossing(-2.51, y - 0.004, 1.23),
      crossing(2.50, y - 0.004, 1.23), crossing(2.50, y - 0.004, -1.22), 0x777a76);
  });
  for (let i = 0; i < 7; i++) {
    const u = -2.30 + i * 0.589;
    mesh.quad(crossing(u, y, -0.73), crossing(u + 0.40, y, 0.77),
      crossing(u + 0.989, y, 0.77), crossing(u + 0.589, y, -0.73), i % 2 ? 0xeae6d6 : 0xe0b751);
  }
  mesh.batch("solid", origin);
  drawStairs(mesh);
  drawPortal(mesh);
  drawRear(mesh);
}
