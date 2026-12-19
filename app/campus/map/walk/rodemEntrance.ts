import { frontFace } from "./campusLandmarks";
import { drawEdenRodemLane, edenRodemFixtures, edenRodemLaneHeight, rodemLaneLevel, rodemSouthSeam } from "./edenRodemLane";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { terrainHeight } from "./terrain";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

// The school guest-room photo and June 2026 Kakao 1212021602/1212021606
// identify this east door by its letter A and the L-shaped metal surround.
// The northern turn between the buildings is visible in Kakao 1212021543.
export const rodemBuildingId = 1535572120;
const toPoints = (coordinates: number[][]) => coordinates.map(([x, z]): WorldPoint => ({ x, z }));
// The southern A building and northern B building have separate GIS and
// register records. Aerial imagery shows the same diagonal ridge on both.
export const rodemA = { id: rodemBuildingId, height: 9.09, points: toPoints([
  [-481.38,512.59], [-469.05,509.65], [-471.83,496.53], [-484.55,499.63],
]) };
export const rodemB = { id: 1535572119, height: 8.68, points: toPoints([
  [-476.07,528.68], [-464.54,526.15], [-467.03,513.12], [-479.15,516.25],
]) };
const { points: ring, height } = rodemA;
const [northWest, northEast, southEast] = ring;
const doorWall = { x: (northEast.x + southEast.x) / 2, z: (northEast.z + southEast.z) / 2 };
const yaw = Math.atan2(southEast.z - northEast.z, northEast.x - southEast.x);
const at = frame(doorWall.x, doorWall.z, yaw);
const half = Math.hypot(northEast.x - southEast.x, northEast.z - southEast.z) / 2;
const depth = Math.hypot(northEast.x - northWest.x, northEast.z - northWest.z);

function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

const lower = 0.046, toe = -1.14, nextTread = -0.80, rise = 0.132;
const landing = lower + 2 * rise, left = -1.28, right = 1.53;
const stepsDatum = terrainHeight(point(0, toe).x, point(0, toe).z);
const start = { x: -463.5, z: 514.8 };
const turnFromLane = { x: -462.9, z: 508.6 };
const door = point(0, -0.45);
export const rodemEntrance = {
  start: { ...start, yaw: Math.atan2(door.x - start.x, door.z - start.z), pitch: -0.017 },
  door,
  approach: [start, turnFromLane, point(8.36, -1.70), point(0, -1.70), door],
};

const lane = [
  { x: -468.8, z: 526 }, { x: -464.7, z: 526.5 }, { x: -460.3, z: 515.8 },
  { x: -460.3, z: 506.6 }, ...rodemSouthSeam,
  { x: -464.4, z: 507.4 }, { x: -464.7, z: 515.3 },
];
// Kakao 1212021543 looks south from the gray block apron at the north end.
const northApron = toPoints([[-466.7, 522.57], [-462.9, 522.20], [-462.1, 520.22], [-466.0, 520.62]]);
// 1212021543 / 1547 / 1535: the blocks continue past the transverse
// drain to the Peniel parking lane, with room around the existing pine.
const northBlocks = toPoints([
  [-466.7, 522.57], [-462.9, 522.20], [-458.9, 527.2], [-454.4, 532.2], [-451.25, 536.8],
  [-454.95, 538.8], [-457.6, 535.2], [-461.9, 531.4], [-464.2, 529.4], [-464.55, 526.1],
]);
const crossPavers = [point(7, -1.02), point(6.9, -3.25), point(9.45, -10.38),
  point(13.65, -7.92), point(10.1, -1.02)];
const wallPavers = [point(-half - 0.25, -0.035), point(9.46, -0.035), point(9.46, -2.14), point(-half - 0.25, -2.14)];

export function rodemEntranceHeight(x: number, z: number) {
  const south = edenRodemLaneHeight(x, z);
  if (south) return south;
  if (x < -480 || x > -451 || z < 494 || z > 539) return undefined;
  if (z > 520 && (insideRing(x, z, northBlocks) || insideRing(x, z, northApron))) return 0.035;
  const dx = x - doorWall.x, dz = z - doorWall.z;
  const u = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const v = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  if (u >= left && u <= right && v >= toe && v < 0)
    return stepsDatum - terrainHeight(x, z) + (v < nextTread ? lower + rise : landing);
  if (insideRing(x, z, wallPavers) || insideRing(x, z, crossPavers)) return lower;
  if (insideRing(x, z, lane)) return rodemLaneLevel;
}

// The metal surround has one ground support to the right of the door.
export const rodemEntranceFootprints = [...edenRodemFixtures, {
  points: [point(1.24, -1.18), point(1.58, -1.18), point(1.58, 0), point(1.24, 0)],
}];

export const rodemEntranceLabels: WorldLabel[] = [{
  text: "A", center: at(5.22, 2.49, -0.066), right: [Math.cos(yaw), -Math.sin(yaw)],
  groundAnchor: point(0, toe), width: 0.63, height: 0.58, color: "#263139", font: "sans-serif",
}];

function drawRodemRoof(mesh: WorldMesh, building: typeof rodemA) {
  const eave = building.height - 1.38;
  const [northWest, northEast, southEast, southWest] = building.points;
  const at = (point: WorldPoint, y: number): [number, number, number] => [point.x, y, point.z];
  const ridge = (t: number): [number, number, number] => [southWest.x + (northEast.x - southWest.x) * t,
    building.height, southWest.z + (northEast.z - southWest.z) * t];
  const near = ridge(0.16), far = ridge(0.86);
  mesh.quad(at(northWest,eave), near, far, at(northEast,eave), 0x747f81);
  mesh.quad(at(northEast,eave), far, near, at(southEast,eave), 0x798488);
  mesh.triangle(at(northWest,eave), at(southWest,eave), near, 0x869093);
  mesh.triangle(at(southWest,eave), at(southEast,eave), near, 0x869093);
}

export function drawRodemNorthBuilding(mesh: WorldMesh) {
  const { points, height } = rodemB;
  const top = height - 1.38;
  for (let i = 0; i < points.length; i++) {
    // The registered ring runs clockwise. Face the windows out towards the lane.
    const a = points[(i + 1) % points.length], b = points[i];
    const edge = frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
    const width = Math.hypot(b.x - a.x, b.z - a.z);
    frontFace(edge, mesh, 0, width, 0, top, 0, 0x997360);
    frontFace(edge, mesh, 0, width, top - 0.23, top, -0.05, 0xbcc1bd);
    if (i === 1) {
      // 1212021543 looking southwest. A projecting upper bay shades a small
      // window. There is no visible door under this ledge.
      const mid = width - 3.0;
      mesh.box(edge, mid, 3.19, -0.39, 3.56, top - 3.19, 0.84, 0x997360);
      mesh.box(edge, mid, 3.10, -0.49, 3.65, 0.23, 1.08, 0xd5d5cc);
      for (const [u, y, half, h, v] of [[mid, 4.45, 0.85, 1.26, -0.84], [mid, 1.91, 0.56, 0.57, -0.03],
        [2.4, 1.28, 0.72, 1.24, -0.03], [4.9, 1.28, 0.72, 1.24, -0.03], [4.9, 5.68, 0.31, 0.61, -0.03]]) {
        frontFace(edge, mesh, u - half, u + half, y, y + h, v, 0xc7c4b5);
        frontFace(edge, mesh, u - half + 0.06, u + half - 0.06, y + 0.06, y + h - 0.06, v - 0.02, 0x51696b);
        frontFace(edge, mesh, u - 0.03, u + 0.03, y, y + h, v - 0.04, 0xc7c4b5);
      }
      continue;
    }
    for (const x of [2.3, width - 3.38]) {
      for (const y of [1.18, 4.46]) frontFace(edge, mesh, x, x + 1.14, y, y + 1.18, -0.026, 0x58686a);
    }
  }
  drawRodemRoof(mesh, rodemB);
}

export function drawRodemBuilding(mesh: WorldMesh) {
  const brick = 0xab795e, mortar = 0xbb8d73, roof = 0xd0d5d0;
  mesh.batch("solid", point(0, toe));
  const eave = height - 1.38;
  mesh.box(at, 0, -0.35, depth / 2, half * 2, eave + 0.35, depth, brick);
  mesh.box(at, 0, eave - 0.24, depth / 2, half * 2 + 1.02, 0.22, depth + 1.1, roof);
  mesh.quad(at(-half - 0.51, eave - 0.24, -0.55), at(half + 0.51, eave - 0.24, -0.55),
    at(half + 0.51, eave - 0.24, 0), at(-half - 0.51, eave - 0.24, 0), 0x9e9183);
  drawRodemRoof(mesh, rodemA);
  for (let y = 0.42; y < eave - 0.26; y += 0.37)
    frontFace(at, mesh, -half, half, y, y + 0.022, -0.012, mortar);

  const window = (u: number, base: number, width: number, top: number) => {
    frontFace(at, mesh, u - width / 2, u + width / 2, base, top, -0.021, 0xc0c2ba);
    frontFace(at, mesh, u - width / 2 + 0.052, u + width / 2 - 0.052, base + 0.052, top - 0.05, -0.032, 0x506b6f);
  };
  for (const u of [-4.66, -3.78, -2.9, 2.9, 3.78, 4.66]) {
    window(u, 2.30, 0.38, 2.69);
    window(u, 6.35, 0.38, 6.74);
  }
  // 1212021606. The vertical brick reveal surrounds the stair window.
  // Keep it behind the glazing, otherwise only the crossbars are visible.
  frontFace(at, mesh, -0.89, 0.89, 3.12, eave - 0.19, -0.015, 0x6f594b);
  window(0, 3.63, 1.38, 6.23);
  frontFace(at, mesh, -0.042, 0.042, 3.63, 6.23, -0.046, 0xc3cbc6);
  for (const y of [4.5, 5.36]) frontFace(at, mesh, -0.69, 0.69, y, y + 0.071, -0.046, 0xc3cbc6);

  const doorCream = 0xc2c3b7;
  frontFace(at, mesh, -0.61, 0.61, landing, 2.51, -0.067, 0x8f9487);
  frontFace(at, mesh, -0.54, 0.54, landing, 2.45, -0.082, doorCream);
  for (const y of [0.71, 1.13, 1.55])
    frontFace(at, mesh, -0.28, 0.28, y, y + 0.045, -0.095, 0x716b60);
  frontFace(at, mesh, -0.29, 0.32, 1.83, 2.08, -0.091, 0x424c4c);
  frontFace(at, mesh, -0.47, -0.38, 1.27, 1.45, -0.097, 0x454c49);
  mesh.box(at, 0.17, 2.81, -0.59, 2.82, 0.55, 1.22, roof);
  frontFace(at, mesh, -1.24, 1.58, 2.81, 2.88, -1.214, 0x899797);
  mesh.box(at, 1.4, landing, -0.59, 0.34, 2.49, 1.18, roof);

  // The adjacent A-wing elevations have pairs of broad windows on both floors.
  for (const side of [-1, 1]) {
    const wall = (u: number, y: number, v: number) => at(side * (half - v), y, depth / 2 + side * u);
    for (const u of [-3.15, 3.3]) {
      for (const base of [1.13, 4.77]) {
        frontFace(wall, mesh, u - 1.02, u + 1.02, base, base + 1.32, -0.02, 0xccc8b9);
        frontFace(wall, mesh, u - 0.94, u + 0.95, base + 0.082, base + 1.25, -0.033, 0x557377);
        frontFace(wall, mesh, u - 0.046, u + 0.046, base + 0.082, base + 1.25, -0.047, 0xc9cec7);
      }
    }
  }
}

export function drawRodemEntrance(mesh: WorldMesh) {
  drawEdenRodemLane(mesh);
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", start, turnFromLane),
    () => mesh.floor(lane, rodemLaneLevel, 0x878682));
  mesh.withPaving(pavingAlong("brick", northApron[0], northApron[1]), () => {
    mesh.floor(northApron, 0.035, 0xaaa9a1);
    mesh.floor(northBlocks, 0.035, 0xaaa9a1);
    mesh.floor(toPoints([[-466.7, 522.57], [-464.55, 526.1], [-465.45, 526.2], [-467.42, 522.65]]), 0.036, 0xaf8267);
  });
  const grate = frame(-464.8, 522.385, 0.097);
  mesh.quad(grate(-1.89, 0.038, -0.13), grate(-1.89, 0.038, 0.13),
    grate(1.89, 0.038, 0.13), grate(1.89, 0.038, -0.13), 0x666a69);
  for (let u = -1.86; u < 1.87; u += 0.16) {
    mesh.quad(grate(u, 0.039, -0.117), grate(u, 0.039, 0.117),
      grate(u + 0.047, 0.039, 0.117), grate(u + 0.047, 0.039, -0.117), 0x9fa49f);
  }
  mesh.withPaving(pavingAlong("brick", point(0, 0), point(1, 0)), () => {
    mesh.floor(crossPavers, lower, 0xa57e67);
    mesh.floor(wallPavers, lower, 0xa57e67);
  });

  // Light curb tops edge the planted strips. Leave the A–B passage mouth open.
  for (const [a, b] of [[lane[5], lane[6]], [lane[7], lane[0]]]) {
    const curb = frame(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
    const d = Math.hypot(b.x - a.x, b.z - a.z), h = 0.051;
    mesh.quad(curb(-0.068, h, 0), curb(-0.068, h, d), curb(0.068, h, d), curb(0.068, h, 0), 0xc2beb1);
  }

  mesh.batch("solid", point(0, toe));
  const steps = [
    { from: toe, to: nextTread, bottom: lower, top: lower + rise },
    { from: nextTread, to: 0.013, bottom: lower + rise, top: landing },
  ];
  for (const { from, to, bottom, top } of steps) {
    frontFace(at, mesh, left, right, bottom, top, from, 0x969a95);
    mesh.withPaving(pavingAlong("concrete", point(0, toe)), () => {
      mesh.quad(at(left, top, from), at(left, top, to), at(right, top, to), at(right, top, from), 0xbebeb4);
    });
    for (const u of [left, right])
      mesh.quad(at(u, lower, from), at(u, lower, to), at(u, top, to), at(u, top, from), 0xa4a59d);
  }
}
