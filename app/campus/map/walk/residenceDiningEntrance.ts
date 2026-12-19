import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { insideRing } from "./groundMovement";
import { diningBuildingOutline } from "./westBuildingGeometry";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// Official VR 14 shows the southwest glass doors, three shallow risers, and
// the paved approach along the west terrace. Kakao June 2026 panoramas
// 1212020538 and 1212020546 show the forecourt and its connection to the road.
// The school's accessibility inventory confirms an external ramp. Positions
// are registered to the VWorld southwest vestibule and west wall; heights
// and widths of the terrace and ramp are photo estimates.
const south = diningBuildingOutline[8], corner = diningBuildingOutline[10], northwest = diningBuildingOutline[11];
const origin = { x: (corner.x + south.x) / 2, z: (corner.z + south.z) / 2 };
const yaw = -Math.atan2(south.z - corner.z, south.x - corner.x);
const westYaw = -Math.atan2(corner.z - northwest.z, corner.x - northwest.x);
const at = frame(origin.x, origin.z, yaw);
const west = frame(northwest.x, northwest.z, westYaw);
const halfWidth = Math.hypot(south.x - corner.x, south.z - corner.z) / 2;
const patioLength = Math.hypot(corner.x - northwest.x, corner.z - northwest.z);

const paving = 0.055, rise = 0.14, stepCount = 3, tread = 0.37;
const landing = paving + rise * stepCount, stairHead = -1.48, stairFoot = stairHead - tread * stepCount;
const patioEdge = -3.65, rampEdge = -5.3, rampTop = patioLength - 5.2;
const brick = 0xb87f66, terrace = 0xad7965, stepStone = 0x916d5f;
const plaque = { x: -337.75, z: 602.95 };
const picnicTables = [14.7, 17.7];
const roadCrossing = frame(-352.8, 586.45, 0.97);
const courtyard = { x: -353.14, z: 598.85 };
const treePlanter = { x: -350.1, z: 594.65 };
const planterRim = Array.from({ length: 20 }, (_, i) => {
  const angle = i * Math.PI / 10;
  return { x: treePlanter.x + 2.8 * Math.cos(angle), z: treePlanter.z + 1.5 * Math.sin(angle) };
});

export const residenceDiningTrees = [
  { x: -351.7, z: 594.85, height: 10.6, radius: 0.29, pine: false },
  { x: -349.45, z: 594.8, height: 10.2, radius: 0.24, pine: false },
  { x: -360.35, z: 608.9, height: 11.0, radius: 0.31, pine: false },
];

function point(where: Frame, right: number, depth: number): WorldPoint {
  const [x, , z] = where(right, 0, depth);
  return { x, z };
}

const door = point(at, 0, -0.48);
const roadStart = point(roadCrossing, -0.55, -4);
const start = { ...roadStart, yaw: Math.atan2(door.x - roadStart.x, door.z - roadStart.z), pitch: -0.035 };
const roadVerge = point(roadCrossing, -3.1, -0.01);

export const residenceDiningEntrance = {
  start,
  door,
  approach: [start, roadVerge, { x: -355.1, z: 593.2 }, courtyard, point(at, 0, stairFoot - 0.35), door],
};

export const residenceDiningRoadApproach = [
  { x: -341.4, z: 594.2 }, { x: -341.9, z: 598.9 }, { x: -348.5, z: 600.1 }, courtyard,
];

export const residenceDiningRampApproach = [
  courtyard, point(west, patioLength + 0.75, -4.52), point(west, rampTop - 0.35, -4.52),
  point(west, rampTop - 0.35, -1.15), point(west, patioLength - 0.4, -1.15),
  point(at, -halfWidth + 0.55, -1.03), door,
];

// Two entrances to the brick forecourt remain open, from the road on the
// south and from the church garden to the west.
const forecourt: WorldPoint[] = [
  { x: -368.4, z: 602.1 }, { x: -364.5, z: 609.6 }, { x: -361.5, z: 626.8 },
  { x: -354.6, z: 627.6 }, { x: -353, z: 607.6 }, { x: -346, z: 603.9 },
  { x: -336.3, z: 602.9 }, { x: -336.9, z: 599.3 }, { x: -339.9, z: 598.9 },
  { x: -339.5, z: 595.9 }, { x: -343.5, z: 595.3 }, { x: -344.5, z: 598.1 },
  { x: -351.3, z: 597.4 }, { x: -352.95, z: 590.2 }, point(roadCrossing, -2.65, 0.85),
  point(roadCrossing, -2.65, -1.15), { x: -357, z: 591.4 }, { x: -357.2, z: 598.3 },
  { x: -363.2, z: 599.6 },
];

const cornerLanding = [point(west, patioLength, 0), point(west, patioLength, patioEdge),
  point(at, -halfWidth, stairHead)];

function localCoordinates(point: WorldPoint, x: number, z: number, heading: number) {
  const dx = x - point.x, dz = z - point.z, c = Math.cos(heading), s = Math.sin(heading);
  return { right: dx * c - dz * s, depth: dx * s + dz * c };
}

export function residenceDiningEntranceHeight(x: number, z: number) {
  const front = localCoordinates(origin, x, z, yaw);
  if (Math.abs(front.right) <= halfWidth && front.depth >= stairFoot && front.depth <= 0.01) {
    if (front.depth >= stairHead) return landing;
    return paving + rise * (Math.floor((front.depth - stairFoot) / tread) + 1);
  }

  const side = localCoordinates(point(west, 0, 0), x, z, westYaw);
  if (side.right >= 0 && side.right <= patioLength && side.depth >= rampEdge && side.depth <= 0.01) {
    if (side.depth >= patioEdge || side.right <= rampTop) return landing;
    return paving + (landing - paving) * (patioLength - side.right) / (patioLength - rampTop);
  }
  if (insideRing(x, z, cornerLanding)) return landing;
  if (insideRing(x, z, forecourt)) return paving;
}

// Keep the glass doors and picnic tables in collision and leave the stair and
// ramp clear.
export const residenceDiningEntranceFootprints = [{ points: [
  point(at, -halfWidth, -0.09), point(at, halfWidth, -0.09),
  point(at, halfWidth, 0.03), point(at, -halfWidth, 0.03),
] }, ...picnicTables.map(right => ({ points: [
  point(west, right - 0.9, -2.92), point(west, right + 0.9, -2.92),
  point(west, right + 0.9, -1.48), point(west, right - 0.9, -1.48),
] })), { points: planterRim }];

export const residenceDiningEntranceLabels: WorldLabel[] = [{
  text: "만나의 집", center: [plaque.x, 0.33, plaque.z - 0.13], groundAnchor: plaque,
  right: [1, 0], width: 0.73, height: 0.13, color: "#615952",
}];

function surface(mesh: WorldMesh, where: Frame, left: number, right: number, front: number, back: number,
  leftHeight: number, rightHeight: number, color: number) {
  mesh.quad(where(left, leftHeight, front), where(left, leftHeight, back),
    where(right, rightHeight, back), where(right, rightHeight, front), color);
}

function westTerrace(mesh: WorldMesh) {
  mesh.withPaving(pavingAlong("brick", northwest, point(west, 0, -1)), () => {
    surface(mesh, west, 0, patioLength, patioEdge, 0.02, landing, landing, terrace);
    surface(mesh, west, 0, rampTop, rampEdge, patioEdge, landing, landing, terrace);
    surface(mesh, west, rampTop, patioLength, rampEdge, patioEdge, landing, paving, brick);
    mesh.floor(cornerLanding, landing, terrace);
  });
  mesh.quad(west(0, paving, rampEdge), west(0, landing, rampEdge),
    west(rampTop, landing, rampEdge), west(rampTop, paving, rampEdge), stepStone);
  mesh.triangle(west(rampTop, paving, rampEdge), west(rampTop, landing, rampEdge),
    west(patioLength, paving, rampEdge), stepStone);
  // The ramp is beside the elevated sitting area, whose low edge rises next to it.
  mesh.triangle(west(rampTop, landing, patioEdge), west(patioLength, landing, patioEdge),
    west(patioLength, paving, patioEdge), stepStone);
  const [, a, b] = cornerLanding;
  mesh.quad([a.x, paving, a.z], [a.x, landing, a.z], [b.x, landing, b.z], [b.x, paving, b.z], stepStone);
}

function frontSteps(mesh: WorldMesh) {
  for (let i = 0; i < stepCount; i++) {
    const y = paving + (i + 1) * rise, depth = stairFoot + i * tread;
    mesh.box(at, 0, paving, depth + tread / 2, halfWidth * 2, y - paving, tread, stepStone);
    surface(mesh, at, -halfWidth, halfWidth, depth + 0.01, depth + 0.045, y + 0.004, y + 0.004, 0xd4ad93);
  }
  surface(mesh, at, -halfWidth, halfWidth, stairHead, 0.025, landing, landing, terrace);
}

function brickForecourt(mesh: WorldMesh) {
  mesh.batch("ground");
  // The June 2026 roadview shows staggered red blocks from the road to the terrace.
  mesh.withPaving(pavingAlong("asphalt", point(roadCrossing, 0, 0)), () => {
    surface(mesh, roadCrossing, -2.75, 2.75, -5.1, 5.1, 0.026, 0.026, 0x777b77);
  });
  mesh.withPaving(pavingAlong("brick", origin, point(at, 0, -1)), () => mesh.floor(forecourt, paving, brick));
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.64;
    surface(mesh, roadCrossing, x - 0.175, x + 0.175, -0.94, 0.94, 0.062, 0.062, 0xece9df);
  }

  mesh.batch("solid", treePlanter);
  mesh.floor(planterRim, 0.39, 0x79965b);
  for (let i = 0; i < planterRim.length; i++) {
    const a = planterRim[i], b = planterRim[(i + 1) % planterRim.length];
    mesh.quad([a.x, 0, a.z], [a.x, 0.4, a.z], [b.x, 0.4, b.z], [b.x, 0, b.z], 0x955f50);
  }
}

function cafeteriaFacade(mesh: WorldMesh) {
  const cream = 0xd8c8ac, stoneBand = 0xb8a18a, glass = 0x527272, frameBrown = 0x5d4c43;
  const bays = 6, bayWidth = patioLength / bays;
  for (let i = 0; i < bays; i++) {
    const center = (i + 0.5) * bayWidth;
    for (const [bottom, height] of [[landing, 3.12], [3.94, 3.14]]) {
      frontFace(west, mesh, center - bayWidth / 2, center + bayWidth / 2, bottom, bottom + height, -0.14, glass);
      frontFace(west, mesh, center - 0.0275, center + 0.0275, bottom, bottom + height, -0.1725, frameBrown);
      const crossbar = bottom + height * 0.54;
      frontFace(west, mesh, center - bayWidth / 2, center + bayWidth / 2, crossbar, crossbar + 0.04, -0.1725, frameBrown);
    }
  }
  for (let i = 0; i <= bays; i++) mesh.box(west, i * bayWidth, landing, -0.22, 0.56, 6.62, 0.46, cream);
  for (const y of [3.59, 7.05]) mesh.box(west, patioLength / 2, y, -0.24, patioLength + 0.1, 0.31, 0.52, stoneBand);

  mesh.box(at, 0, landing, -0.085, halfWidth * 2, 2.98, 0.17, 0x354f50);
  mesh.box(at, 0, 3.93, -0.07, halfWidth * 2, 3.12, 0.14, glass);
  for (const x of [-halfWidth + 0.19, halfWidth - 0.21]) mesh.box(at, x, landing, -0.22, 0.52, 6.6, 0.46, cream);
  for (const x of [-1.21, -0.61, 0, 0.61, 1.21]) {
    frontFace(at, mesh, x - 0.038, x + 0.038, landing, landing + 2.89, -0.225, frameBrown);
    frontFace(at, mesh, x - 0.029, x + 0.029, 3.95, 7.05, -0.165, frameBrown);
  }
  for (const y of [landing + 0.05, 2.76, 3.3]) mesh.box(at, 0, y, -0.19, halfWidth * 2 - 0.62, 0.07, 0.07, frameBrown);
  for (const x of [-0.47, -0.15, 0.15, 0.47]) mesh.box(at, x, 1.31, -0.24, 0.027, 0.37, 0.06, 0xb7a48d);
  mesh.box(at, 0, 3.55, -0.68, halfWidth * 2 + 0.13, 0.30, 1.38, stoneBand);
  mesh.box(at, 0, 3.85, -0.70, halfWidth * 2 + 0.18, 0.10, 1.42, frameBrown);
  mesh.box(at, 0, 7.05, -0.22, halfWidth * 2, 0.31, 0.48, stoneBand);
}

export function drawResidenceDiningEntrance(mesh: WorldMesh) {
  brickForecourt(mesh);
  mesh.batch("solid", origin);
  frontSteps(mesh);
  westTerrace(mesh);
  cafeteriaFacade(mesh);
  // Café tables identify the upper terrace in both ground references.
  for (const right of picnicTables) {
    mesh.box(west, right, landing + 0.70, -2.2, 1.8, 0.10, 0.67, 0x765242);
    for (const offset of [-0.59, 0.59]) {
      mesh.box(west, right, landing + 0.39, -2.2 + offset, 1.8, 0.09, 0.26, 0x765242);
      mesh.box(west, right + offset, landing, -2.2, 0.17, 0.70, 1.24, 0x604338);
    }
  }
  mesh.batch("solid", plaque);
  mesh.box(frame(plaque.x, plaque.z), 0, 0.02, 0, 0.94, 0.45, 0.24, 0xc7b89f);
}
