import { pavingAlong } from "./pavementFinish";
import { paulBuilding } from "./centralBuildingGeometry";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { paulBrickTile } from "./paulSouthFacade";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

const { points, height } = paulBuilding;
const [{ x: bx, z: bz }, { x: ax, z: az }] = points;
const yaw = Math.atan2(az - bz, bx - ax);
const wallWidth = Math.hypot(bx - ax, bz - az);
// The December 2021 first-floor plan centers the vestibule on the north wall.
const origin = { x: (ax + bx) / 2, z: (az + bz) / 2 };
export const paulNorthFrame = frame(origin.x, origin.z, yaw);
const at = paulNorthFrame;
const s = Math.sin(yaw), c = Math.cos(yaw);

const paving = 0.058, riser = 0.145, count = 3, landing = paving + count * riser;
const toe = -3.15, tread = 0.39, head = toe + count * tread, half = 3.24;
const apron = { left: -10.2, right: 13.2, front: -5.43 };
const concrete = 0xb4aea4, metal = 0xb9bcbc;
const portalFace = -0.42;

// School VR 36 shows a short ramp facing the court and a longer return ramp
// along the wall. The curved western edge starts turning near the bottom.
const rampEast = { left: -4.63, front: -5.22, back: -1.63, landingBack: -0.80 };
const rampWest = { end: 12.3, front: -3.5, width: 1.72 };
const westOffset = (run: number) => Math.max(0, 0.43 * (1 - run / 2.95));
const eastFrame: Frame = (across, y, run) => at(rampEast.left + across, y, rampEast.front + run);
const westFrame: Frame = (across, y, run) => at(rampWest.end - run, y, rampWest.front + westOffset(run) + across);
const eastRun = rampEast.back - rampEast.front, westRun = rampWest.end - half;

function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

function rectangle(left: number, right: number, front: number, back: number) {
  return [point(left, front), point(left, back), point(right, back), point(right, front)];
}

const start = { ...point(0, -20.5), yaw, pitch: -0.025 };
const door = point(0, -0.61);
export const paulNorthEntrance = {
  start, door,
  approach: [start, point(0, toe - 0.45), point(0, head + 0.31), door],
};

export const paulNorthRampApproach = [start, point(0, -4.95), point(rampWest.end + 0.65, -4.95),
  point(rampWest.end + 0.65, -2.13), point(6, -2.37), point(3.72, -2.28), point(3.47, -1.87), point(2.45, -1.87), door];
export const paulNorthEastRampApproach = [start, point(-4.0, -5.23), point(-4.0, -3.2),
  point(-4.0, -1.15), point(-2.65, -1.15), door];

const riseAlong = (run: number, length: number) => paving + (landing - paving) * run / length;
export function paulNorthEntranceHeight(x: number, z: number) {
  if (Math.abs(x - origin.x) > 20 || Math.abs(z - origin.z) > 11) return;
  const dx = x - origin.x, dz = z - origin.z;
  const u = dx * c - dz * s, v = dx * s + dz * c;
  if (Math.abs(u) <= half && v >= toe && v <= 0.02) {
    return v >= head ? landing : paving + riser * (1 + Math.floor((v - toe) / tread));
  }
  if (u >= rampEast.left && u < -half && v >= rampEast.front && v <= rampEast.landingBack) {
    return riseAlong(Math.min(eastRun, v - rampEast.front), eastRun);
  }
  if (u > half && u <= rampWest.end) {
    const run = rampWest.end - u, edge = rampWest.front + westOffset(run);
    if (v >= edge && v <= edge + rampWest.width) return riseAlong(run, westRun);
  }
  if (u >= apron.left && u <= apron.right && v >= apron.front && v <= 0) return paving;
}

const rails = [
  { at: eastFrame, width: -half - rampEast.left, length: eastRun, turns: [0, eastRun], innerEnd: eastRun - 0.57 },
  { at: westFrame, width: rampWest.width, length: westRun, turns: [0, 2.95, westRun], innerEnd: westRun - 1.17 },
];

function railStops(ramp: (typeof rails)[number], side: number) {
  // The inner rails end before the top so each ramp opens onto the central landing.
  return side === ramp.width ? [...ramp.turns.slice(0, -1), ramp.innerEnd] : ramp.turns;
}

function rampPoint(rampFrame: Frame, across: number, run: number): WorldPoint {
  const [x, , z] = rampFrame(across, 0, run);
  return { x, z };
}

// VR 36 looking from the library: low hedges flank the red walk up to
// the asphalt. End both before the exposed joints to the lateral paths.
const crossingHedges = [{ u: -3.05, end: -25.2 }, { u: 3.05, end: -23.35 }];
const hedgeStart = -15.94;
export const paulNorthEntranceFootprints = [
  { points: rectangle(-2.91, 2.91, -0.17, 0.04) },
  ...crossingHedges.map(({ u, end }) => ({ points: rectangle(u - 0.4, u + 0.4, end, hedgeStart) })),
];
for (const ramp of rails) {
  for (const side of [0, ramp.width]) {
    const segments = railStops(ramp, side);
    for (let i = 1; i < segments.length; i++) {
      const a = segments[i - 1], b = segments[i];
      paulNorthEntranceFootprints.push({ points: [rampPoint(ramp.at, side - 0.035, a), rampPoint(ramp.at, side - 0.035, b),
        rampPoint(ramp.at, side + 0.035, b), rampPoint(ramp.at, side + 0.035, a)] });
    }
  }
}

const right: [number, number] = [c, -s];
export const paulNorthEntranceLabels: WorldLabel[] = [
  { text: "바 울 관", center: at(0, 3.05, -2.04), groundAnchor: origin,
    right, width: 1.97, height: 0.33, color: "#dbd0ad" },
];

function surfaceTile(u: number, y: number, v: number, width: number, height: number,
  surface: WorldLabel["surface"], color: string) {
  paulNorthEntranceLabels.push({ text: "", center: at(u, y, v), groundAnchor: origin, right, width, height, surface, color });
}

for (let row = 0; row < 5; row++) {
  for (let column = 0; column < 14; column++) {
    surfaceTile(-wallWidth / 2 + (column + 0.5) * paulBrickTile.width, (row + 0.5) * paulBrickTile.height,
      -0.009, paulBrickTile.width, paulBrickTile.height, "brickwork", "#896b5f");
  }
}
for (const side of [-1, 1]) {
  for (let row = 1; row < 5; row++) {
    surfaceTile(side * paulBrickTile.width / 2, (row + 0.5) * paulBrickTile.height,
      portalFace - 0.011, paulBrickTile.width, paulBrickTile.height, "brickwork", "#896b5f");
  }
}

// Five east bays, six west bays, and narrow windows in both end bays.
// June 2026 roadview and the school's VR show grey grilles in the lowest row.
const eastBays = [-26.44, -22.76, -17.95, -12.85, -7.63];
const westBays = [5.92, 10.15, 14.55, 18.94, 23.12, 26.44];
for (const u of [...eastBays, ...westBays]) {
  const w = Math.abs(u) > 25 ? 1.47 : 2.62;
  [1.14, 4.39, 7.67, 10.92].forEach((sill, level) => {
    surfaceTile(u, sill + 0.59, -0.03, w, 1.18, level === 0 ? "barredWindow" : "window", "#252523");
  });
  surfaceTile(u, 13.55, -0.027, w + 0.34, 1.23, "brickDiamond", "#826352");
}

function drawNorthWall(mesh: WorldMesh) {
  const edge = wallWidth / 2;
  const panel = (x0: number, x1: number, y0: number, y1: number, v: number, color: number) =>
    frontFace(at, mesh, x0, x1, y0, y1, v, color);
  panel(-edge, edge, 0, height, 0, 0xa57263);
  panel(-edge, edge, height - 0.14, height + 0.014, -0.042, 0x987366);
  mesh.box(at, 0, 3, portalFace / 2, paulBrickTile.width * 2, height - 2.66, -portalFace, 0xa57263);
  const divisions = [eastBays, westBays].flatMap(bays => bays.slice(1).map((u, i) => (u + bays[i]) / 2));
  for (const u of divisions) {
    mesh.box(at, u, 0, -0.13, 0.24, height + 0.1, 0.24, 0x9d7465);
  }
  for (const u of [-3.25, -2.83, 2.83, 3.25]) {
    mesh.box(at, u, 3, portalFace - 0.06, 0.19, height - 2.72, 0.19, 0x9d7465);
  }

  panel(-1.32, 1.32, 3.12, 12.33, portalFace - 0.037, 0x564943);
  const panes = [3.2, 4.4, 5.65, 7.8, 9.16, 11.05, 12.32];
  for (const [i, sill] of panes.slice(0, -1).entries()) {
    panel(-1.16, 1.16, sill, panes[i + 1] - 0.058, portalFace - 0.053, i % 2 ? 0x557c74 : 0x729993);
  }
  for (const [radius, rise, v, color] of [[1.32, 0.62, portalFace - 0.038, 0x564943], [1.16, 0.48, portalFace - 0.054, 0x729993]]) {
    const arch = (u: number) => at(u, 12.31 + Math.sqrt(Math.max(0, 1 - (u / radius) ** 2)) * rise, v);
    for (let i = 0; i < 8; i++) {
      const a = radius * (i / 4 - 1), b = radius * ((i + 1) / 4 - 1);
      mesh.quad(at(a, 12.25, v), arch(a), arch(b), at(b, 12.25, v), color);
    }
  }
}

function drawRamps(mesh: WorldMesh) {
  for (const ramp of rails) {
    const { at: onRamp, width, length, turns } = ramp;
    const y = (run: number) => riseAlong(run, length);
    for (let i = 1; i < turns.length; i++) {
      const a = turns[i - 1], b = turns[i];
      mesh.quad(onRamp(0, y(a), a), onRamp(0, y(b), b), onRamp(width, y(b), b), onRamp(width, y(a), a), concrete);
      for (const [side, tone] of [[0, 0x8f8b83], [width, 0xa5a095]]) {
        mesh.quad(onRamp(side, paving, a), onRamp(side, y(a), a), onRamp(side, y(b), b), onRamp(side, paving, b), tone);
      }
    }
    for (const side of [0, width]) {
      const railTurns = railStops(ramp, side);
      for (let i = 1; i < railTurns.length; i++) {
        const a = railTurns[i - 1], b = railTurns[i];
        mesh.quad(onRamp(side, y(a) + 0.81, a), onRamp(side, y(a) + 0.865, a),
          onRamp(side, y(b) + 0.865, b), onRamp(side, y(b) + 0.81, b), metal);
      }
      const end = railTurns[railTurns.length - 1];
      const posts = Math.ceil(end / 0.72);
      for (let i = 0; i <= posts; i++) {
        const r = end * i / posts;
        mesh.column(onRamp(side, y(r), r), onRamp(side, y(r) + 0.83, r), 0.024, 0.024, metal, 4);
      }
    }
  }
}

function drawAccessSign(mesh: WorldMesh, u: number, v: number, base: number) {
  const y = base + 0.61;
  // Put the front of the post against the back of the plate. Centring
  // both on v lets the thicker post obscure the blue face and pictogram.
  mesh.box(at, u, base, v + 0.054, 0.058, 1.01, 0.06, metal);
  mesh.box(at, u, y, v, 0.35, 0.43, 0.048, 0xdeebdf);
  frontFace(at, mesh, u - 0.15, u + 0.15, y + 0.022, y + 0.407, v - 0.026, 0x3568a5);
  const white = 0xf4f3e8, face = v - 0.03;
  const wheel = (a: number, r: number) => at(u - 0.032 + r * Math.cos(a), y + 0.146 + r * Math.sin(a), face);
  for (let i = 0; i < 7; i++) {
    const a = (0.25 + i * 0.23) * Math.PI, b = a + 0.23 * Math.PI;
    mesh.quad(wheel(a, 0.092), wheel(b, 0.092), wheel(b, 0.068), wheel(a, 0.068), white);
  }
  frontFace(at, mesh, u - 0.041, u + 0.005, y + 0.301, y + 0.35, face, white);
  frontFace(at, mesh, u - 0.032, u - 0.004, y + 0.19, y + 0.29, face, white);
  frontFace(at, mesh, u - 0.014, u + 0.064, y + 0.178, y + 0.205, face, white);
  mesh.quad(at(u + 0.05, y + 0.186, face), at(u + 0.067, y + 0.204, face),
    at(u + 0.124, y + 0.106, face), at(u + 0.099, y + 0.099, face), white);
}

// VR 36 shows a continuous grey surface between the lane and the first
// stone riser. Share its texture origin with the path up from the asphalt.
export const northApronFinish = pavingAlong("asphalt", point(-2.65, -10.13), point(-2.65, -5.40));
export const northApronColor = 0x96938c;

export function drawPaulNorthEntrance(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(northApronFinish, () =>
    mesh.floor(rectangle(apron.left, apron.right, apron.front, 0), paving, northApronColor));

  mesh.batch("solid", origin);
  for (const { u, end } of crossingHedges) {
    mesh.box(at, u, 0.025, (end + hedgeStart) / 2, 0.8, 0.48, hedgeStart - end, 0x607d37);
    mesh.floor(rectangle(u - 0.39, u + 0.39, end, hedgeStart), 0.508, 0x79963e);
  }
  drawNorthWall(mesh);
  for (let i = 0; i < count; i++) {
    mesh.box(at, 0, paving, toe + (i + 0.5) * tread, half * 2, (i + 1) * riser, tread, concrete);
  }
  mesh.box(at, 0, paving, head / 2, half * 2, landing - paving, -head, concrete);
  mesh.box(at, (rampEast.left - half) / 2, paving, (rampEast.back + rampEast.landingBack) / 2,
    -half - rampEast.left, landing - paving, rampEast.landingBack - rampEast.back, concrete);
  drawRamps(mesh);

  mesh.box(at, 0, landing + 2.29, -1.01, 6.85, 0.46, 2.02, 0x615049);
  const doorFace = (left: number, right: number, bottom: number, top: number, v: number, color: number) =>
    frontFace(at, mesh, left, right, landing + bottom, landing + top, v, color);
  doorFace(-2.92, 2.92, 0, 2.3, -0.13, 0x76695b);
  for (const u of [-2.166, -0.722, 0.722, 2.166]) {
    doorFace(u - 0.695, u + 0.695, 0.03, 2.25, -0.155, 0x4f7066);
    doorFace(u - 0.695, u + 0.695, 0.08, 0.96, -0.177, 0x636d65);
  }
  // The north canopy and door kick plates in the school's courtyard VR.
  doorFace(-3.41, 3.41, 2.33, 2.36, -2.026, 0x887661);
  doorFace(-3.41, 3.41, 2.68, 2.71, -2.026, 0x887661);
  for (const u of [-1.45, 0, 1.45])
    doorFace(u - 0.036, u + 0.036, 0.08, 2.26, -0.186, 0x968670);
  doorFace(-2.89, 2.89, 1.83, 1.89, -0.183, 0x9e8d6e);
  doorFace(-2.83, 2.83, 0, 0.028, -0.18, 0xad9157);
  for (const u of [-3.05, 3.05]) mesh.box(at, u, landing, -0.55, 0.27, 2.31, 0.29, 0x6d5c4d);
  drawAccessSign(mesh, -4.77, -5.35, paving);
  // VR 36, left of the red walk when facing the doors. Keep the post
  // inside the existing hedge so it takes no space from the crossing.
  drawAccessSign(mesh, crossingHedges[0].u, hedgeStart - 0.72, 0.025);
}
