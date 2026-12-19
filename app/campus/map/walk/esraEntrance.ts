import { pavingAlong } from "./pavementFinish";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { frame, type Frame, type WorldMesh } from "./worldMesh";
import type { WorldLabel } from "./worldLabels";

// SYU VR 25 shows the recessed west entrance, shallow steps and left ramp.
// June 2026 Kakao 1212021306 and 1212021096 confirm both exterior doors.
// The west recess is part of the VWorld GIS building outline dated 2026-11-06.
// The school LAN drawings show the independent north wing and linking hall.
export const esraBuildingId = 1535572123;
export const esraBuilding = {
  id: esraBuildingId,
  height: 16.45,
  points: [
    [-53.66,586.71],[-49.75,576.52],[-50.84,576.01],[-49.96,573.92],
    [-19.74,585.44],[-13.76,568.24],[-54.85,552.94],[-58.85,564.12],
    [-51.48,567.37],[-54.04,574.61],[-61.65,571.95],[-65.50,582.10],
  ].map(([x, z]): WorldPoint => ({ x, z })),
};
const [northTip, northJoin, northInset, bodyJoin, northEast, southEast, southWest,
  tower, portalRight, portalLeft, westAnnexCorner, northWest] = esraBuilding.points;
const westYaw = -Math.atan2(portalRight.z - portalLeft.z, portalRight.x - portalLeft.x);
const eastYaw = -Math.atan2(northEast.z - southEast.z, northEast.x - southEast.x);
const west = frame(tower.x, tower.z, westYaw), east = frame(southEast.x, southEast.z, eastYaw);
// The approach fork remains at the independently mapped road kerbs.
const fork = frame(-62.3, 560.8, -Math.atan2(-15.1, 5.6));

function point(at: Frame, u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

function local(x: number, z: number, origin: WorldPoint, yaw: number) {
  const dx = x - origin.x, dz = z - origin.z, c = Math.cos(yaw), s = Math.sin(yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}

const [left, glazedWall] = local(portalLeft.x, portalLeft.z, tower, westYaw);
const [right] = local(portalRight.x, portalRight.z, tower, westYaw);
// LoD4 and the school fourth-floor plan show the terrace behind the long wing.
const mainRoofHeight = 15.2, terraceRoofHeight = 11.45, northRoofHeight = 11.05, connectorRoofHeight = 10.1;
const eastRoofJoin = {
  x: southEast.x + (northEast.x - southEast.x) * 0.51,
  z: southEast.z + (northEast.z - southEast.z) * 0.51,
};

const base = 0.047, westRise = 0.126, westTop = base + 2 * westRise;
const stairFoot = glazedWall - 3.22, tread = 0.36, stairHead = stairFoot + tread * 2;
const railU = left + 2.02, rampFoot = glazedWall - 4.99, rampHead = glazedWall - 2.16;
const westCenter = left + (right - left) * 0.59;
const westDoor = point(west, westCenter, glazedWall - 0.48);
const westStart = { ...point(fork, -5.1, -15.5), yaw: westYaw - 0.14, pitch: 0.025 };
const westJunction = point(fork, -6.48, -5.3);
export const esraEntrance = {
  start: westStart,
  door: westDoor,
  approach: [westStart, westJunction, point(west, westCenter, 1.1), point(west, westCenter, stairFoot - 0.27),
    point(west, westCenter, rampHead + 0.11), westDoor],
};
const rampCenter = left + 1.06, rampLanding = rampHead + 0.67;
export const esraRampApproach = [westStart, westJunction, point(west, rampCenter, rampFoot - 0.91),
  point(west, rampCenter, rampFoot + 1.09), point(west, rampCenter, rampLanding), point(west, westCenter, rampLanding), westDoor];

const eastCenter = 10.8, eastTop = base + 0.176;
const eastLeft = eastCenter - 2.05, eastHead = eastCenter + 1.55, eastToe = eastCenter + 4.68;
const eastOuter = -1.98, eastInner = -0.28, eastMiddle = (eastOuter + eastInner) / 2;
const eastDoor = point(east, eastCenter, -0.5);
const eastStart = { x: -9.6606, z: 583.0545, yaw: eastYaw - 0.43, pitch: -0.015 };
export const esraEastEntrance = {
  start: eastStart,
  door: eastDoor,
  approach: [eastStart, point(east, eastToe + 0.92, -5.25), point(east, eastToe + 0.92, eastMiddle),
    point(east, (eastToe + eastHead) / 2, eastMiddle), point(east, eastCenter, eastMiddle), eastDoor],
};

function rampHeight(t: number, a: number, b: number, y: number) {
  return base + (y - base) * (t - a) / (b - a);
}

export function esraEntranceHeight(x: number, z: number) {
  if (x < -82 || x > -6 || z < 546 || z > 590) return;
  const [u, v] = local(x, z, tower, westYaw);
  if (u >= left && u <= right && v >= -0.55 && v <= glazedWall) {
    if (v >= rampHead || (u >= railU && v >= stairHead)) return westTop;
    if (u < railU && v >= rampFoot) return rampHeight(v, rampFoot, rampHead, westTop);
    if (u >= railU && v >= stairFoot) return base + westRise * (1 + Math.floor((v - stairFoot) / tread));
    return base;
  }
  const [r, d] = local(x, z, southEast, eastYaw);
  if (r < eastLeft || r > eastToe + 1.4 || d < -2.9 || d > 0) return;
  if (d >= eastOuter && r <= eastHead) return eastTop;
  if (d >= eastOuter && d <= eastInner && r <= eastToe) return rampHeight(r, eastToe, eastHead, eastTop);
  return base;
}

function rectangle(at: Frame, l: number, r: number, f: number, b: number) {
  return [point(at, l, f), point(at, l, b), point(at, r, b), point(at, r, f)];
}

const hedgeA = rectangle(west, -19.1, left - 0.24, -2.22, -0.27);
const hedgeB = rectangle(west, 0.24, 11.8, -1.22, -0.15);
const eastHedgeEnd = eastLeft - 0.36;
const eastHedge = rectangle(east, 0.25, eastHedgeEnd, -2.02, -0.16);
const forkKerbs = [
  [[-9.28, -20.0], [-9.28, -8.6], [-9.57, -7.2], [-10.38, -6.22], [-11.68, -5.71]],
  [[-3.51, -20.0], [-3.51, -8.6], [-3.18, -7.2], [-2.47, -6.22], [-1.17, -5.71]],
] as const;
export const esraEntranceFootprints = [
  { points: hedgeA },
  { points: hedgeB },
  { points: rectangle(fork, -3.27, -1.89, -18.47, -7.77) },
  { points: eastHedge },
  { points: rectangle(west, railU - 0.045, railU + 0.045, rampFoot + 0.10, rampHead + 0.03) },
  { points: rectangle(east, eastLeft + 0.16, eastToe - 0.12, eastOuter - 0.04, eastOuter + 0.04) },
];

const westLabelRight = [Math.cos(westYaw), -Math.sin(westYaw)] as const;
export const esraEntranceLabels: WorldLabel[] = [
  { text: "25 에스라관", center: west(1.75, mainRoofHeight - 1.02, -0.062), right: [...westLabelRight],
    width: 2.14, height: 0.30, color: "#e9dcc2" },
  { text: "에 스 라 관", center: west((left + right) / 2, 3.78, glazedWall - 0.085), right: [...westLabelRight],
    width: 2.20, height: 0.23, color: "#d8b967" },
];

const brick = 0x8d6f60, glass = 0x516e6c, trim = 0xc0c1ad;
const stone = 0xc6baad, rail = 0xb2b6ab;
const segmentFrame = (a: WorldPoint, b: WorldPoint) => frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));

function drawWing(mesh: WorldMesh, ring: WorldPoint[], height: number, base = 0) {
  mesh.floor(ring, height, 0x688176);
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length], width = Math.hypot(b.x - a.x, b.z - a.z);
    const at = segmentFrame(a, b);
    frontFace(at, mesh, 0, width, base, height, 0, brick);
    const continuesAbove = height === terraceRoofHeight && [southWest, southEast, tower].includes(a);
    if (!continuesAbove) frontFace(at, mesh, 0, width, height - 0.16, height, -0.019, 0xaaa99c);
    if (a === southEast || a === eastRoofJoin || a === tower || a === portalRight || a === portalLeft) continue;
    const mid = width * 0.52, half = (width > 10 && a !== northWest) || a === northTip ? Math.min(8.3, width * 0.42) : 0.55;
    for (const y of [1.03, 4.41, 7.79, 12.13]) {
      if (y < base) continue;
      if (y + 1.45 >= height) break;
      frontFace(at, mesh, mid - half, mid + half, y, y + 1.42, -0.031, glass);
      frontFace(at, mesh, mid - half - 0.08, mid + half + 0.08, y + 1.40, y + 1.53, -0.041, trim);
      if (half > 1.5) {
        for (let u = mid - half + 1.5; u < mid + half - 0.25; u += 1.5)
          frontFace(at, mesh, u, u + 0.063, y, y + 1.42, -0.045, 0x8b9990);
      }
    }
  }
}

function drawWestConnectorGlazing(mesh: WorldMesh) {
  const start = left + 0.14, end = right - 0.14;
  for (const [bottom, top, color] of [[4.46, 5.96, glass], [7.81, 8.93, 0x608482]]) {
    frontFace(west, mesh, start, end, bottom, top, glazedWall - 0.042, color);
    frontFace(west, mesh, start, end, bottom - 0.06, bottom + 0.03, glazedWall - 0.059, trim);
    for (let u = start + 0.74; u < end - 0.25; u += 0.74)
      frontFace(west, mesh, u, u + 0.05, bottom, top, glazedWall - 0.062, 0x40504b);
  }
  const wall = segmentFrame(portalRight, tower), middle = Math.hypot(portalRight.x - tower.x, portalRight.z - tower.z) * 0.51;
  frontFace(wall, mesh, middle - 0.39, middle + 0.39, 2.2, 8.57, -0.031, glass);
  for (let y = 2.92; y < 8.47; y += 0.92)
    frontFace(wall, mesh, middle - 0.42, middle + 0.42, y, y + 0.07, -0.042, trim);
  frontFace(wall, mesh, middle - 0.36, middle + 0.36, 10.28, 11.43, -0.031, glass);
  frontFace(wall, mesh, middle - 0.44, middle + 0.44, 11.4, 11.53, -0.045, trim);
}

export function drawEsraBuilding(mesh: WorldMesh) {
  mesh.batch("solid", tower);
  drawWing(mesh, [southWest, southEast, northEast, bodyJoin, portalRight, tower], terraceRoofHeight);
  drawWing(mesh, [portalLeft, northJoin, northTip, northWest, westAnnexCorner], northRoofHeight);
  drawWing(mesh, [portalRight, bodyJoin, northInset, northJoin, portalLeft], connectorRoofHeight);

  // The constructed fourth floor and the east stair tower border the exposed terrace.
  drawWing(mesh, [southWest, southEast, eastRoofJoin, tower], mainRoofHeight, terraceRoofHeight);
  const yaw = -Math.atan2(southEast.z - southWest.z, southEast.x - southWest.x);
  const towardWest = (p: WorldPoint) => point(frame(p.x, p.z, yaw), -6.2, 0);
  drawWing(mesh, [towardWest(eastRoofJoin), eastRoofJoin, northEast, towardWest(northEast)], esraBuilding.height, terraceRoofHeight);
  for (const [x, z, width, depth, height] of [[-48.9, 568.71, 3.4, 3.1, 15.9], [-42.17, 573.47, 3.3, 3.0, 13.6]]) {
    const at = frame(x, z, yaw);
    mesh.box(at, 0, terraceRoofHeight, 0, width, height - terraceRoofHeight - 0.1, depth, brick);
    mesh.box(at, 0, height - 0.1, 0, width + 0.05, 0.1, depth + 0.05, 0x688176);
  }

  for (const y of [3.05, 6.43, 9.81]) {
    frontFace(west, mesh, 7.05, 8.02, y, y + 1.44, -0.026, glass);
    frontFace(west, mesh, 7.03, 8.04, y + 1.40, y + 1.51, -0.052, trim);
    frontFace(east, mesh, eastCenter - 0.93, eastCenter + 0.82, y + 0.63, y + 2.05, -0.031, glass);
    frontFace(east, mesh, eastCenter - 1.06, eastCenter + 0.96, y + 2.04, y + 2.20, -0.051, trim);
    for (const u of [eastCenter - 0.38, eastCenter + 0.22])
      frontFace(east, mesh, u, u + 0.059, y + 0.63, y + 2.05, -0.064, 0xc5c7bd);
    frontFace(east, mesh, eastCenter - 0.93, eastCenter + 0.82, y + 1.74, y + 1.8, -0.065, 0xc5c7bd);
    frontFace(west, mesh, 7.05, 8.02, y + 0.33, y + 0.42, -0.048, 0x494f47);
    mesh.box(west, 7.54, y + 1.44, -0.118, 1.17, 0.1, 0.26, trim);
  }
  drawWestConnectorGlazing(mesh);
}

function railAlong(mesh: WorldMesh, at: Frame, from: readonly [number, number, number],
  to: readonly [number, number, number], posts: number) {
  const p = (t: number, h: number) => at(from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t + h, from[2] + (to[2] - from[2]) * t);
  for (let i = 0; i <= posts; i++) {
    const [x, y, z] = p(i / posts, 0);
    const low = y, high = low + 0.79, half = 0.0185;
    mesh.quad([x - half, low, z], [x - half, high, z], [x + half, high, z], [x + half, low, z], rail);
    mesh.quad([x, low, z - half], [x, high, z - half], [x, high, z + half], [x, low, z + half], rail);
  }
  for (const y of [0.19, 0.78])
    mesh.quad(p(0, y - 0.025), p(0, y), p(1, y), p(1, y - 0.025), rail);
}

function glazedPortal(mesh: WorldMesh, at: Frame, left: number, right: number, y: number, depth: number, panels: number,
  doorCenter = (left + right) / 2) {
  frontFace(at, mesh, left, right, y, y + 2.48, depth, trim);
  const bay = (right - left) / panels;
  for (let i = 0; i < panels; i++) {
    const u = left + i * bay;
    frontFace(at, mesh, u + 0.045, u + bay - 0.045, y + 0.06, y + 2.11, depth - 0.01, 0x45625b);
    if (panels > 2) frontFace(at, mesh, u + 0.045, u + bay - 0.045, y + 0.06, y + 0.69, depth - 0.016, 0x697c73);
    frontFace(at, mesh, u + 0.045, u + bay - 0.045, y + 2.15, y + 2.43, depth - 0.01, 0x74918a);
    frontFace(at, mesh, u + 0.045, u + bay - 0.045, y + 0.69, y + 0.755, depth - 0.021, 0x9ba397);
  }
  for (const u of [doorCenter - 0.11, doorCenter + 0.11])
    frontFace(at, mesh, u - 0.022, u + 0.022, y + 0.92, y + 1.15, depth - 0.037, 0xc5c5b8);
}

function clippedCrown(mesh: WorldMesh, at: Frame, u: number, v: number, y: number,
  width: number, depth: number, height: number, color: number, sides = 5) {
  const ring = (level: number, scale: number, angle: number) =>
    at(u + width / 2 * scale * Math.cos(angle), y + height * level, v + depth / 2 * scale * Math.sin(angle));
  const crown = at(u + width * 0.08, y + height, v - depth * 0.06);
  for (let i = 0; i < sides; i++) {
    const a = i * 2 * Math.PI / sides, b = (i + 1) * 2 * Math.PI / sides;
    const shoulderA = ring(0.63, 1, a), shoulderB = ring(0.63, 1, b);
    mesh.quad(ring(0, 0.69, a), shoulderA, shoulderB, ring(0, 0.69, b), color);
    mesh.triangle(shoulderA, crown, shoulderB, color);
  }
}

function drawWestPlanting(mesh: WorldMesh) {
  // June 2026 Kakao 1212021303, 1212021306 and 1212021310 show a rounded hedge
  // along the fork and the noticeboard, with a tiered garden tree beside the tower.
  clippedCrown(mesh, fork, -2.56, -15.39, 0.14, 1.43, 6.0, 1.02, 0x688842);
  clippedCrown(mesh, fork, -2.54, -10.53, 0.14, 1.38, 5.7, 0.81, 0x79974b);
  clippedCrown(mesh, west, -16.56, -1.26, 0.16, 5.4, 1.82, 0.61, 0x5d7d3d);
  clippedCrown(mesh, west, -12.18, -1.17, 0.16, 5.2, 1.94, 0.73, 0x7b9a48);
  clippedCrown(mesh, west, 6.24, -0.69, 0.16, 10.7, 1.02, 0.59, 0x708a45);
  const stem = west(2.07, 0.17, -0.74), tip = west(2.20, 1.59, -0.72);
  mesh.column(stem, tip, 0.061, 0.027, 0x554838, 3, false);
  clippedCrown(mesh, west, 2.20, -0.77, 1.10, 1.37, 0.96, 0.45, 0x466b35, 4);
  clippedCrown(mesh, west, 2.42, -0.67, 1.47, 1.04, 0.85, 0.51, 0x61883e, 4);
  // VR 25 shows the lower, spreading branches beside the existing topiary.
  for (const [u, height] of [[3.57, 1.68], [4.86, 1.28], [6.37, 1.2]]) {
    mesh.column(west(u, 0.17, -0.68), west(u + 0.15, height, -0.68), 0.067, 0.043, 0x614a39, 4, false);
    clippedCrown(mesh, west, u + 0.19, -0.7, height - 0.34, 1.57, 0.99, 0.57, 0x567739, 6);
    clippedCrown(mesh, west, u - 0.03, -0.81, height - 0.78, 1.36, 0.96, 0.42, 0x4c6836, 6);
  }
}

export function drawEsraEntrance(mesh: WorldMesh) {
  mesh.batch("ground", tower);
  const westPaving = pavingAlong("slab", point(west, 0, stairFoot), point(west, 0, glazedWall));
  const eastPaving = pavingAlong("concrete", point(east, eastToe, eastOuter));
  mesh.withPaving(westPaving, () => mesh.floor(rectangle(west, left, right, -6.2, stairFoot), base, 0xb0a595));
  mesh.withPaving(eastPaving, () => mesh.floor(rectangle(east, eastLeft, eastToe + 1.4, -2.9, 0), base, 0xaa9e8e));
  mesh.withPaving(pavingAlong("asphalt", westStart), () => {
    mesh.floor([point(fork, -17.85, 1.62), point(fork, 11.5, -1.7),
      point(fork, 13.4, -5.15), point(fork, -21.9, -1.45)], 0.027, 0x7f8078);
  });
  for (const hedge of [hedgeA, hedgeB]) {
    mesh.floor(hedge, 0.17, 0x87954a);
    for (const [i, a] of hedge.entries()) {
      const b = hedge[(i + 1) % hedge.length];
      mesh.quad([a.x, base, a.z], [a.x, 0.17, a.z], [b.x, 0.17, b.z], [b.x, base, b.z], stone);
    }
  }
  for (const [side, stations] of forkKerbs.entries()) {
    const shift = side === 0 ? -0.21 : 0.21;
    for (let i = 1; i < stations.length; i++) {
      const [a, f] = stations[i - 1], [b, g] = stations[i];
      const kerb = pavingAlong("concrete", point(fork, a, f), point(fork, b, g));
      mesh.withPaving(kerb, () => {
        mesh.quad(fork(a, 0.14, f), fork(b, 0.14, g), fork(b + shift, 0.14, g), fork(a + shift, 0.14, f), 0xb9b6a7);
        mesh.quad(fork(a, 0.031, f), fork(b, 0.031, g), fork(b - shift, 0.031, g), fork(a - shift, 0.031, f), 0xa5a399);
      });
      mesh.quad(fork(a, 0.024, f), fork(b, 0.024, g), fork(b, 0.14, g), fork(a, 0.14, f), 0x978f81);
    }
  }

  mesh.batch("solid", tower);
  drawWestPlanting(mesh);
  mesh.withPaving(westPaving, () => {
    mesh.box(west, (left + right) / 2, base, (rampHead + glazedWall) / 2,
      right - left, westTop - base, glazedWall - rampHead, stone);
    mesh.box(west, (railU + right) / 2, base, (stairHead + rampHead) / 2,
      right - railU, westTop - base, rampHead - stairHead, stone);
    for (let i = 0; i < 2; i++) {
      mesh.box(west, (railU + right) / 2, base, stairFoot + (i + 0.5) * tread,
        right - railU, (i + 1) * westRise, tread, stone);
    }
    mesh.quad(west(left, base, rampFoot), west(left, westTop, rampHead),
      west(railU, westTop, rampHead), west(railU, base, rampFoot), stone);
  });
  mesh.triangle(west(railU, base, rampFoot), west(railU, westTop, rampHead), west(railU, base, rampHead), 0xa79785);
  railAlong(mesh, west, [railU, base, rampFoot], [railU, westTop, rampHead + 0.02], 6);
  const tactile = pavingAlong("tactileDots", point(west, westCenter, stairFoot), point(west, westCenter, rampHead));
  mesh.withPaving(tactile, () => {
    mesh.floor(rectangle(west, westCenter - 0.68, westCenter + 2.00, stairFoot - 0.25, stairFoot - 0.065), base + 0.008, 0xd8b858);
    mesh.floor(rectangle(west, westCenter - 0.68, westCenter + 2.00, rampHead + 0.32, rampHead + 0.50), westTop + 0.006, 0xd8b858);
  });
  glazedPortal(mesh, west, left + 0.10, right - 0.11, westTop, glazedWall - 0.032, 7, westCenter);

  const canopy = [[glazedWall - 2.57, 3.14], [glazedWall - 2.18, 3.35], [glazedWall - 1.58, 3.46], [glazedWall, 3.48]];
  for (let i = 1; i < canopy.length; i++) {
    const [a, low] = canopy[i - 1], [b, high] = canopy[i];
    mesh.quad(west(left, low, a), west(left, high, b), west(right, high, b), west(right, low, a), 0x6eaa92);
    const z = a + 0.065, y = low + 0.012;
    mesh.quad(west(left, low + 0.008, a), west(left, y, z), west(right, y, z), west(right, low + 0.008, a), 0x8eb2a0);
  }
  frontFace(west, mesh, left, right, 3.02, 3.14, glazedWall - 2.574, 0x9ba8a0);
  const boardZ = -2.45, boardL = -18.55, boardR = -10.85;
  for (const u of [boardL + 0.16, (boardL + boardR) / 2, boardR - 0.16])
    mesh.box(west, u, 0.13, boardZ, 0.11, 1.98, 0.14, 0xd5d8ca);
  frontFace(west, mesh, boardL, boardR, 0.83, 2.04, boardZ - 0.077, 0xb6bbaf);
  // School panorama 25: pale frame, dark dividers, green top and
  // separate notice panels. The dated poster text is deliberately omitted.
  for (const [i, color] of [0x658c85, 0xb0cf71, 0xe5e2cd, 0xd4c7bc, 0x829993, 0xe2ddd2].entries()) {
    const u = boardL + 0.26 + i * 1.22;
    frontFace(west, mesh, u, u + 1.08, 0.97, 1.94, boardZ - 0.093, color);
  }
  for (const u of [boardL + 0.08, (boardL + boardR) / 2, boardR - 0.08])
    frontFace(west, mesh, u - 0.043, u + 0.043, 0.82, 2.02, boardZ - 0.105, 0x5e7161);
  clippedCrown(mesh, west, -11.21, -1.45, 0.25, 1.73, 1.32, 2.54, 0x68863f);
  mesh.box(west, (boardL + boardR) / 2, 2.02, boardZ, boardR - boardL + 0.28, 0.13, 0.60, 0x7db392);

  mesh.batch("solid", southEast);
  // June 2026 Kakao 1212021088 and 1212021096 show the dense planting south of the east portal.
  clippedCrown(mesh, east, 2.33, -1.09, 0.06, 4.16, 1.87, 1.37, 0x688f3d);
  clippedCrown(mesh, east, 5.93, -1.11, 0.06, 4.92, 1.82, 1.20, 0x779d47);
  mesh.withPaving(eastPaving, () => {
    mesh.box(east, (eastLeft + eastHead) / 2, base, eastOuter / 2, eastHead - eastLeft,
      eastTop - base, -eastOuter, stone);
    mesh.quad(east(eastToe, base, eastOuter), east(eastHead, eastTop, eastOuter),
      east(eastHead, eastTop, eastInner), east(eastToe, base, eastInner), stone);
  });
  mesh.triangle(east(eastToe, base, eastOuter), east(eastHead, eastTop, eastOuter), east(eastHead, base, eastOuter), 0xa79785);
  railAlong(mesh, east, [eastToe, base, eastOuter], [eastHead, eastTop, eastOuter], 4);
  railAlong(mesh, east, [eastHead, eastTop, eastOuter], [eastLeft + 0.18, eastTop, eastOuter], 4);
  glazedPortal(mesh, east, eastCenter - 0.92, eastCenter + 0.92, eastTop, -0.034, 2);
  mesh.box(east, eastCenter, 2.92, -0.45, 2.74, 0.13, 0.93, 0xcac9ba);
}
