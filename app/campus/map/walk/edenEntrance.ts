import geography from "./campus-geometry.json";
import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { insideRing } from "./groundMovement";
import type { WorldLabel } from "./worldLabels";
import { edenBuilding } from "./westernResidenceGeometry";
import { edenAxisX, edenNorthNode, edenSouthNode } from "./edenRoad";
import { frame, type WorldMesh } from "./worldMesh";
import { roundedCrown } from "./eastPlanting";

// VWorld wall line, university VR scene 07 and Kakao pano 1212020509 (2026-06).
// The porch is on the long east wall. The stair and south return ramp share its upper landing.
const [, north, south, southWest] = edenBuilding.points;
const { x: northX, z: northZ } = north;
const { x: southX, z: southZ } = south;
const origin = { x: (northX + southX) / 2, z: (northZ + southZ) / 2 };
const yaw = -Math.atan2(northZ - southZ, northX - southX);
const cos = Math.cos(yaw), sin = Math.sin(yaw);
const at = frame(origin.x, origin.z, yaw);

function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

function local(x: number, z: number) {
  const dx = x - origin.x, dz = z - origin.z;
  return { u: dx * cos - dz * sin, v: dx * sin + dz * cos };
}

const road = geography.roads.find(({ id }) => id === 968368474)!;
const [southRoad, northRoad] = [edenSouthNode, edenNorthNode].map(id => {
  const [, , z] = road.nodes.find(node => node[0] === id)!;
  return local(edenAxisX(z), z);
});
const roadTilt = (northRoad.v - southRoad.v) / (northRoad.u - southRoad.u);
const halfRoad = road.width * Math.hypot(1, roadTilt) / 2;
const roadCenter = (u: number) => southRoad.v + (u - southRoad.u) * roadTilt;
const curb = (u: number) => roadCenter(u) + halfRoad;

const courtY = 0.055, stairY = 0.925, turnY = (courtY + stairY) / 2;
const toe = -6.10, head = -3.45, stepCount = 6, stairHalf = 5.47;
const tread = (head - toe) / stepCount;
const courtLeft = -24, courtRight = 26, crossingU = 4.15, openingHalf = 2.32;
const door = point(0, -0.98);
// The map pin starts on the east apron, beyond the parallel parking bay.
const roadStart = { x: -376.73240862765607, z: 518.7756089926265 };
const start = { ...roadStart, yaw: Math.atan2(door.x - roadStart.x, door.z - roadStart.z), pitch: 0.004 };
const crossingEnd = point(crossingU, curb(crossingU) + 3.65);

export const edenEntrance = {
  start, door,
  approach: [start, crossingEnd, point(2.1, -14.4), point(0, toe - 0.38), point(0, -4.31), door],
};

type Deck = { left: number; right: number; front: number; back: number; low: number; high: number };
function deck(left: number, right: number, front: number, back: number, leftY: number, rightY = leftY): Deck {
  return { left, right, front, back, low: leftY, high: rightY };
}

const stairs = Array.from({ length: stepCount }, (_, i) => deck(-stairHalf, stairHalf,
  toe + i * tread, toe + (i + 1) * tread, courtY + (stairY - courtY) * (i + 1) / stepCount));
const landing = deck(-stairHalf, stairHalf, head - 0.001, 0.015, stairY);
// Summer street view shows two parallel runs with the lower opening near the stair.
const ramp = [
  deck(-7.4, -5.8, -6.66, -4.81, courtY),
  deck(-16.25, -7.4, -6.66, -4.81, turnY, courtY),
  deck(-18.4, -16.25, -6.66, -2.67, turnY),
  deck(-16.25, -7.4, -4.56, -2.67, turnY, stairY),
  deck(-7.4, -stairHalf + 0.02, -4.56, 0.015, stairY),
];
export const edenRampApproach = [start, crossingEnd, point(1.5, -14.4), point(-3.8, -8.15),
  point(-6.59, -5.70), point(-10.6, -5.70), point(-17.29, -5.70), point(-17.29, -3.64),
  point(-11, -3.64), point(-6.45, -3.64), point(-6.45, -1.54), point(0, -1.54), door];
const raised = [...stairs, landing, ...ramp];

// June 2026 Kakao 1212021640 looks onto the south end of Eden: a pale closed
// door, curved green canopy and short one-sided stair on a red-brick apron.
const { x: endX, z: endZ } = southWest;
const sideYaw = -Math.atan2(southZ - endZ, southX - endX);
const sideOrigin = { x: endX, z: endZ };
const sideAt = frame(endX, endZ, sideYaw);
const sidePoint = (u: number, v: number): WorldPoint => {
  const [x, , z] = sideAt(u, 0, v);
  return { x, z };
};
const sideDoorU = 7.25, sideToe = -3.52, sideHead = -1.41, sideRisers = 5, sideRiser = 0.156;
const sideLevel = courtY + sideRisers * sideRiser;
const sideTread = (sideHead - sideToe) / sideRisers;
const sidePaver = [
  sidePoint(4.55, -2.6), sidePoint(4.48, -4.45), sidePoint(8.80, -5.23),
  sidePoint(13.15, -6.34), sidePoint(16.16, -7.08), sidePoint(21.5, -5.37), sidePoint(17.4, -3.64),
  sidePoint(12.11, -4.20), sidePoint(8.83, -3.24), sidePoint(8.83, -1.22),
];
const sideDoor = sidePoint(sideDoorU, -0.60);
export const edenSouthApproach = [
  { x: -378.58, z: 471.65 }, { x: -389.0, z: 471.54 }, { x: -398.6, z: 468.12 }, { x: -405.88, z: 466.29 },
  sidePoint(10.54, -7.82), sidePoint(sideDoorU, -4.90), sidePoint(sideDoorU, sideToe - 0.18),
  sidePoint(sideDoorU, sideHead + 0.12), sideDoor,
];

function southPavingHeight(x: number, z: number) {
  if (x < -421 || x > -379 || z < 463 || z > 478) return undefined;
  const dx = x - endX, dz = z - endZ;
  const u = dx * Math.cos(sideYaw) - dz * Math.sin(sideYaw);
  const v = dx * Math.sin(sideYaw) + dz * Math.cos(sideYaw);
  if (Math.abs(u - sideDoorU) <= 1.19 && v >= sideToe && v <= 0.01) {
    if (v >= sideHead) return sideLevel;
    return courtY + sideRiser * (1 + Math.floor((v - sideToe) / sideTread));
  }
  if (insideRing(x, z, sidePaver)) return courtY;
  return undefined;
}

export function edenEntranceHeight(x: number, z: number) {
  const { u, v } = local(x, z);
  if (u < courtLeft || u > courtRight || v < curb(u) - 0.03 || v > 0.017) return southPavingHeight(x, z);
  let support = courtY;
  for (const { left, right, front, back, low, high } of raised) {
    if (u < left || u > right || v < front || v > back) continue;
    support = Math.max(support, low + (high - low) * (u - left) / (right - left));
  }
  return support;
}

type Rail = readonly [u0: number, v0: number, y0: number, u1: number, v1: number, y1: number];
const rails: Rail[] = [
  [-6.65, -6.66, courtY, -7.4, -6.66, courtY], [-7.4, -6.66, courtY, -16.25, -6.66, turnY],
  [-16.25, -6.66, turnY, -18.4, -6.66, turnY], [-18.4, -6.66, turnY, -18.4, -2.67, turnY],
  [-18.4, -2.67, turnY, -16.25, -2.67, turnY], [-16.25, -2.67, turnY, -7.4, -2.67, stairY],
  [-16.2, -4.68, turnY, -7.4, -4.68, stairY], [-7.4, -4.68, stairY, -5.5, -4.68, stairY],
  [5.53, toe, courtY, 5.53, head, stairY],
];
const hedgeLine = [[courtLeft, crossingU - openingHalf], [crossingU + openingHalf, courtRight]] as const;
const pillars = [-4.14, 4.14];
const signU = crossingU - 3.71, signV = curb(signU) + 0.48;

function footprint(left: number, right: number, front: number, back: number) {
  return { points: [point(left, front), point(left, back), point(right, back), point(right, front)] };
}

export const edenEntranceFootprints = [
  footprint(-3.88, 3.88, -0.51, 0.03),
  ...pillars.map(u => footprint(u - 0.39, u + 0.39, -3.08, -2.27)),
  ...rails.map(([u0, v0, , u1, v1]) => footprint(Math.min(u0, u1) - 0.045, Math.max(u0, u1) + 0.045,
    Math.min(v0, v1) - 0.045, Math.max(v0, v1) + 0.045)),
  ...hedgeLine.map(([a, b]) => ({ points: [point(a, curb(a) + 0.39), point(a, curb(a) + 2.75),
    point(b, curb(b) + 2.75), point(b, curb(b) + 0.39)] })),
  { points: [sidePoint(sideDoorU - 0.84, -0.12), sidePoint(sideDoorU + 0.84, -0.12),
    sidePoint(sideDoorU + 0.84, 0.045), sidePoint(sideDoorU - 0.84, 0.045)] },
  { points: [sidePoint(sideDoorU + 1.06, sideToe), sidePoint(sideDoorU + 1.20, sideToe),
    sidePoint(sideDoorU + 1.20, -0.32), sidePoint(sideDoorU + 1.06, -0.32)] },
];

export const edenEntranceLabels: WorldLabel[] = [
  { text: "EDEN", center: at(2.58, 3.81, -4.34), groundAnchor: origin,
    right: [cos, -sin], width: 1.18, height: 0.34, color: "#f8f8ed" },
  { text: "에덴관", center: at(signU, 1.09, signV - 0.038), groundAnchor: origin,
    right: [cos, -sin], width: 0.42, height: 0.125, color: "#f8f8ed" },
  { text: "대학교회 →", center: at(signU, 0.89, signV - 0.038), groundAnchor: origin,
    right: [cos, -sin], width: 0.43, height: 0.088, color: "#f8f8ed" },
];

function floor(mesh: WorldMesh, { left, right, front, back, low, high }: Deck, color: number, side?: number) {
  const a = at(left, low, front), b = at(left, low, back), c = at(right, high, back), d = at(right, high, front);
  mesh.quad(a, b, c, d, color);
  if (side === undefined) return;
  mesh.quad(at(left, courtY, front), a, d, at(right, courtY, front), side);
  mesh.quad(at(right, courtY, back), c, b, at(left, courtY, back), side);
  mesh.quad(at(left, courtY, back), b, a, at(left, courtY, front), side);
  mesh.quad(at(right, courtY, front), d, c, at(right, courtY, back), side);
}

function court(mesh: WorldMesh) {
  const edge = (u: number, y: number, d: number) => at(u, y, curb(u) + d);
  const red = 0xbb8b76, sage = 0x869b84;
  mesh.withPaving(pavingAlong("brick", origin, point(0, 1)), () => {
    mesh.quad(edge(courtLeft, courtY, -0.03), at(courtLeft, courtY, -0.02),
      at(courtRight, courtY, -0.02), edge(courtRight, courtY, -0.03), red);
  });
  for (const u of [-5.22, 5.24]) {
    mesh.quad(edge(u + crossingU, courtY + 0.007, 2.78), at(u, courtY + 0.007, toe),
      at(u + 0.27, courtY + 0.007, toe), edge(u + crossingU + 0.27, courtY + 0.007, 2.78), sage);
  }
  const tileY = courtY + 0.011;
  mesh.withPaving(pavingAlong("tactileBars", point(crossingU, curb(crossingU) + 0.17), point(-1.17, toe)), () => {
    mesh.quad(edge(crossingU - 0.17, tileY, 0.17), at(-1.35, tileY, toe),
      at(-0.99, tileY, toe), edge(crossingU + 0.17, tileY, 0.17), 0xebbf5c);
  });
  for (const [v, width] of [[-10.3, 1.0], [-13.0, 1.45], [-16.4, 1.55]] as const) {
    for (let i = 0; i < 4; i++) {
      const half = (i === 0 || i === 3 ? 0.55 : 1) * width;
      floor(mesh, deck(1.32 - half, 1.32 + half, v + i * 0.28, v + i * 0.28 + 0.28, courtY + 0.006), sage);
    }
  }
  const a = crossingU - 1.65, b = crossingU + 1.65, paintY = 0.035;
  for (let offset = -road.width + 0.37; offset < -0.21; offset += 0.82) {
    mesh.quad(edge(a, paintY, offset), edge(a, paintY, offset + 0.43),
      edge(b, paintY, offset + 0.43), edge(b, paintY, offset), 0xf2f0e8);
  }
}

function facade(mesh: WorldMesh) {
  const stone = 0xc6c0b7, charcoal = 0x515658, bronze = 0x673a20;
  mesh.box(at, 0, stairY, -0.24, 8.15, 2.68, 0.46, charcoal);
  mesh.box(at, 0, stairY + 0.08, -0.486, 7.58, 2.47, 0.08, 0x365653);
  for (const u of [-2.78, -1.8, -0.84, 0, 0.84, 1.8, 2.78])
    mesh.box(at, u, stairY + 0.06, -0.538, 0.055, 2.59, 0.036, charcoal);
  for (const u of pillars) mesh.box(at, u, stairY, -2.68, 0.76, 2.77, 0.80, stone);
  mesh.box(at, 0, 3.55, -2.23, 8.47, 0.53, 4.18, charcoal);
  mesh.box(at, 0, 4.10, -2.12, 12.60, 0.16, 4.38, 0xc46a31);
  // VR 07. Amber panels line the underside of both canopy overhangs.
  for (const side of [-1, 1]) {
    const a = side * 4.22, b = side * 6.25;
    mesh.quad(at(a, 4.06, -4.27), at(b, 4.06, -4.27),
      at(b, 4.06, -0.11), at(a, 4.06, -0.11), 0xd6782d);
  }
  mesh.quad(at(-4.22, 3.54, -4.31), at(4.22, 3.54, -4.31),
    at(4.22, 3.54, -0.14), at(-4.22, 3.54, -0.14), 0x854323);
  mesh.box(at, 0, 4.28, -2.17, 12.78, 0.15, 4.42, bronze);
  for (let u = -6.13; u <= 6.15; u += 0.42)
    mesh.box(at, u, 4.07, -2.13, 0.064, 0.13, 4.33, 0x713f25);
  for (const u of [-6.13, 6.13]) mesh.box(at, u, stairY, -0.44, 0.35, 3.17, 0.43, stone);

  // The tall central glazing and the white return-ramp colonnade are visible in both sources.
  mesh.box(at, 0, 4.43, -0.112, 5.59, 6.98, 0.245, stone);
  for (const y of [4.66, 6.36, 8.04, 9.74]) {
    mesh.box(at, 0, y, -0.262, 5.24, 1.43, 0.066, 0x6d9c9a);
    for (const u of [-1.75, 0, 1.75]) mesh.box(at, u, y, -0.308, 0.072, 1.43, 0.035, 0xe4e7df);
    mesh.quad(at(-2.64, y + 0.41, -0.334), at(-2.64, y + 0.48, -0.334),
      at(2.64, y + 0.48, -0.334), at(2.64, y + 0.41, -0.334), 0xe3e6db);
  }
  for (const u of [-19.71, -15.51, -11.31, -7.11]) mesh.box(at, u, courtY, -0.58, 0.44, 3.74, 0.49, stone);
  mesh.box(at, -13.43, 3.77, -0.67, 13.03, 0.27, 1.26, stone);
}

function drawSouthDoor(mesh: WorldMesh) {
  const at = sideAt, u = sideDoorU;
  mesh.batch("solid", sideOrigin);
  for (let n = 0; n < sideRisers; n++) {
    const y = courtY + sideRiser * (n + 1);
    const v = sideToe + (n + 0.5) * sideTread;
    mesh.box(at, u, courtY, v, 2.38, y - courtY, sideTread, 0xb6afa1);
    mesh.box(at, u, y - 0.027, v - sideTread / 2 + 0.021, 2.40, 0.025, 0.048, 0xd5ccbf);
  }
  mesh.box(at, u, courtY, sideHead / 2, 2.38, sideLevel - courtY, -sideHead, 0xbbb4a6);
  mesh.box(at, u, sideLevel, -0.088, 1.42, 2.24, 0.20, 0xccc8ba);
  mesh.box(at, u + 0.03, sideLevel + 0.085, -0.20, 1.16, 2.09, 0.045, 0xd9d7ca);
  mesh.box(at, u + 0.42, sideLevel + 0.93, -0.233, 0.04, 0.19, 0.04, 0x666d67);
  mesh.box(at, u - 0.98, courtY, -0.36, 0.38, 3.42, 0.77, 0xd0cbbf);
  for (let i = 0; i < 5; i++) {
    const v = -1.41 + i * 0.28, b = v + 0.28;
    const crown = (p: number) => 3.19 + 0.39 * Math.sin((p + 1.41) / 1.40 * Math.PI / 2);
    mesh.quad(at(u - 0.85, crown(v), v), at(u - 0.85, crown(b), b),
      at(u + 1.09, crown(b), b), at(u + 1.09, crown(v), v), 0x76958a);
  }
  const railU = u + 1.125;
  for (let i = 0; i <= 4; i++) {
    const t = i / 4, v = sideToe + (sideHead - sideToe) * t, y = courtY + (sideLevel - courtY) * t;
    mesh.column(at(railU, y, v), at(railU, y + 0.84, v), 0.026, 0.026, 0xa4afa8, 6);
  }
  mesh.quad(at(railU, courtY + 0.80, sideToe), at(railU, courtY + 0.85, sideToe),
    at(railU, sideLevel + 0.85, sideHead), at(railU, sideLevel + 0.80, sideHead), 0xb8c0b6);
}

export function drawEdenEntrance(mesh: WorldMesh) {
  mesh.batch("ground");
  court(mesh);
  mesh.withPaving(pavingAlong("brick", sideOrigin, sidePoint(0, 1)), () => mesh.floor(sidePaver, courtY, 0xb07f6b));
  mesh.batch("solid", origin);
  for (const step of stairs) {
    floor(mesh, step, 0xc9c4b9, 0xa7a39b);
    floor(mesh, deck(step.left, step.right, step.front, step.front + 0.065, step.low + 0.002), 0xe1ddd1);
  }
  floor(mesh, landing, 0xc9c4b9, 0xa7a39b);
  for (const section of ramp) floor(mesh, section, 0xd2d1c7, 0xd3d2c8);
  const railJoints = new Set<string>();
  for (const [u0, v0, y0, u1, v1, y1] of rails) {
    const count = Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 1.4);
    for (let i = 0; i <= count; i++) {
      const t = i / count, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t, y = y0 + (y1 - y0) * t;
      if (i === 0 || i === count) {
        const joint = at(u, y, v).join(",");
        if (railJoints.has(joint)) continue;
        railJoints.add(joint);
      }
      mesh.column(at(u, y, v), at(u, y + 0.86, v), 0.027, 0.027, 0xc0c9c7, 6);
    }
    for (const h of [0.52, 0.86]) mesh.quad(at(u0, y0 + h - 0.035, v0), at(u0, y0 + h, v0),
      at(u1, y1 + h, v1), at(u1, y1 + h - 0.035, v1), 0xd7dfdc);
  }
  for (const [a, b] of hedgeLine) {
    const base = (u: number, y: number, offset: number) => at(u, y, curb(u) + offset);
    mesh.quad(base(a, 0.14, 0.39), base(a, 0.14, 2.75), base(b, 0.14, 2.75), base(b, 0.14, 0.39), 0x899369);
    mesh.quad(base(a, courtY, 0.39), base(a, 0.14, 0.39), base(b, 0.14, 0.39), base(b, courtY, 0.39), 0xaca694);
    for (let u = a + 0.43; u < b - 0.33; u += 0.91) {
      const v = curb(u) + 1.63;
      const h = 0.65 + 0.1 * Math.sin(u * 1.69);
      mesh.column(at(u, 0.14, v), at(u - 0.02, h, v), 0.81, 0.67, u % 2 > 0 ? 0x8eae40 : 0x81a13b, 6);
    }
  }
  // 1212020501 / 0505 / 0509 / 0513. The cut shrubs continue above
  // the low hedge north of the opening, clear of the tactile strip.
  for (const u of [crossingU - 3.83, crossingU + 3.85, 14.9, 22.15]) {
    const v = curb(u) + 1.58;
    mesh.withFinish("greenery", () => {
      roundedCrown(mesh, at, [u, 1.07, v], 1.11, 1.07, 1.03, u, true);
    });
  }
  mesh.box(at, signU, 0.22, signV, 0.07, 0.62, 0.07, 0x777d77);
  mesh.box(at, signU, 0.73, signV, 0.55, 0.55, 0.065, 0x263e62);
  facade(mesh);
  drawSouthDoor(mesh);
}
