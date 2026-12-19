import geography from "./campus-geometry.json";
import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { insideRing } from "./groundMovement";
import type { WorldLabel } from "./worldLabels";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// Naver A-L5H_cmDqPvarxgE_Go8g (February 2026), Kakao 1212021522 (June 2026)
// and the school's residence photos show the 2020 building and its forecourt.
const building = geography.buildings.find(({ id }) => id === 1535572118)!;
const [, ax, az] = building.nodes[0], [, bx, bz] = building.nodes[1];
const origin = { x: ax + (bx - ax) * 0.83, z: az + (bz - az) * 0.83 };
const yaw = -Math.atan2(bz - az, bx - ax), sin = Math.sin(yaw), cos = Math.cos(yaw);
const at = frame(origin.x, origin.z, yaw);
function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

function rectangle(left: number, right: number, front: number, back: number) {
  return [point(left, front), point(left, back), point(right, back), point(right, front)];
}

type Station = WorldPoint & { y: number };
function strip(stations: readonly Station[], width: number) {
  const edges = stations.map((station, i) => {
    const a = stations[Math.max(0, i - 1)], b = stations[Math.min(stations.length - 1, i + 1)];
    const scale = width / (2 * Math.hypot(b.x - a.x, b.z - a.z)), dx = (b.z - a.z) * scale, dz = (a.x - b.x) * scale;
    return [{ x: station.x - dx, z: station.z - dz }, { x: station.x + dx, z: station.z + dz }];
  });
  return stations.slice(1).map((b, i) => {
    const a = stations[i];
    return { a, b, ring: [edges[i][0], edges[i + 1][0], edges[i + 1][1], edges[i][1]] };
  });
}

const atLevel = (p: WorldPoint, y: number): Station => ({ ...p, y });
const laneLevel = 0.033, landingLevel = 0.37, forecourtEdge = -8.5, landingStart = -2.2;
const grade = (distance: number) => laneLevel + (landingLevel - laneLevel) *
  Math.max(0, Math.min(1, (distance - forecourtEdge) / (landingStart - forecourtEdge)));
const parkingLane = [
  { x: -453.7, z: 535.7 }, { x: -450.2, z: 542.5 }, { x: -447.4, z: 551.4 },
  { x: -444.0, z: 561.7 }, { x: -441.1, z: 572.0 }, { x: -438.0, z: 583.8 },
  { x: -440.8, z: 588.0 }, { x: -444.8, z: 590.4 },
].map(p => atLevel(p, laneLevel));

// The turning head extends to the planting curb and around the pine ring
// (1212021522, 1527 and 1513). Keep the ramp and its marker strip on top.
const turningHead = [
  { x: -445.2, z: 559.1 }, { x: -436.2, z: 559.2 }, { x: -431.8, z: 567.1 },
  { x: -432.4, z: 574.7 }, { x: -435.5, z: 578.8 }, { x: -438.8, z: 583.7 },
  { x: -442.8, z: 572.3 },
];

// The church-side paving joins the tactile approach in the forecourt.
// The slope and handrail dimensions are estimated from the street imagery.
const rampStations = [
  { x: -423.2, z: 559.94, y: 0.057 }, { x: -430.1, z: 558.9, y: 0.079 },
  { x: -437.9, z: 557.7, y: 0.16 }, { x: -444.0, z: 557.3, y: 0.23 },
  atLevel(point(-3.8, -6.4), 0.23), atLevel(point(-2.6, landingStart), landingLevel),
];
const ramp = strip(rampStations, 2.50);
const doorOffset = 1.28, door = point(doorOffset, -0.55);
const stripTurn = point(doorOffset, landingStart);
const [sidewalkStart, firstTurn] = rampStations;
const start = { x: sidewalkStart.x, z: sidewalkStart.z,
  yaw: Math.atan2(firstTurn.x - sidewalkStart.x, firstTurn.z - sidewalkStart.z), pitch: -0.032 };
export const penielRampApproach = [...rampStations.map(({ x, z }) => ({ x, z })), stripTurn, door];
export const penielEntrance = { start, door, approach: penielRampApproach };
export const penielParkingApproach = [point(-8.95, -15.2), point(-8.5, -10.1), point(-7.4, forecourtEdge),
  point(-3.8, -5.1), stripTurn, door];
export const penielNorthApproach = parkingLane.slice(3).map(({ x, z }) => ({ x, z })).reverse();

export function penielEntranceHeight(x: number, z: number) {
  if (x < -460 || x > -421 || z < 547 || z > 584) return undefined;
  const dx = x - origin.x, dz = z - origin.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  let level = u >= -10.7 && u <= 4.35 && v >= forecourtEdge && v < 0.05 ? grade(v) : undefined;
  for (const { a, b, ring } of ramp) {
    if (!insideRing(x, z, ring)) continue;
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    level = Math.max(level ?? 0, a.y + t * (b.y - a.y));
  }
  return level ?? (insideRing(x, z, turningHead) ? laneLevel : undefined);
}

const stone = { u: -7.95, v: -5.75 }, stoneLocation = point(stone.u, stone.v);
const sideShelter = { left: 5.14, right: 8.66, front: -5.2, back: -3.7 };
const rail = { u: 2.47, front: -1.12, back: -0.23 };
export const penielEntranceFootprints = [
  { points: rectangle(-2.65, 2.65, -0.161, 0.10) },
  { points: rectangle(rail.u - 0.03, rail.u + 0.03, rail.front, rail.back) },
  { points: rectangle(stone.u - 0.61, stone.u + 0.61, stone.v - 0.30, stone.v + 0.30) },
  ...[sideShelter.left, sideShelter.right].map(u => ({ points: rectangle(u - 0.07, u + 0.07,
    sideShelter.front - 0.05, sideShelter.back + 0.05) })),
];

export const penielEntranceLabels: WorldLabel[] = [{
  text: "브니엘관", center: at(stone.u, grade(stone.v) + 0.71, stone.v - 0.158),
  groundAnchor: stoneLocation, right: [cos, -sin], width: 0.92, height: 0.22, color: "#3b3731",
}];

function panel(mesh: WorldMesh, left: number, right: number, front: number, back: number, h0: number, h1: number, color: number) {
  mesh.quad(at(left, h0, front), at(left, h1, back), at(right, h1, back), at(right, h0, front), color);
}

function drawStrip(mesh: WorldMesh, path: readonly Station[], width: number, color: number, offset = 0) {
  for (const { a, b, ring } of strip(path, width)) {
    const vertex = (p: WorldPoint, y: number): Vertex => [p.x, y + offset, p.z];
    mesh.quad(vertex(ring[0], a.y), vertex(ring[1], b.y), vertex(ring[2], b.y), vertex(ring[3], a.y), color);
  }
}

// In the February forecourt view the rack opens towards the tactile walk.
// The projecting green sheet curves down to the supports on the parking side.
function drawBikeShelter(mesh: WorldMesh) {
  const { left, right, front, back } = sideShelter;
  const metal = 0xa5aba8;
  mesh.box(at, left, 0.06, (front + back) / 2, 0.11, 0.09, back - front, metal);
  for (const v of [front, back]) {
    mesh.box(at, right, 0.06, v, 0.075, 1.89, 0.075, metal);
    mesh.quad(at(right, 1.32, v), at(right, 1.42, v),
      at(right - 1.04, 2.27, v), at(right - 1.04, 2.19, v), metal);
  }
  const roof = (t: number) => 2.47 - 0.52 * t * t;
  for (let i = 0; i < 5; i++) {
    const a = i / 5, b = (i + 1) / 5;
    const u = left + (right - left) * a, w = left + (right - left) * b;
    mesh.quad(at(u, roof(a), front - 0.11), at(u, roof(a), back + 0.11),
      at(w, roof(b), back + 0.11), at(w, roof(b), front - 0.11), 0x51877e);
    for (const v of [front, back]) {
      mesh.quad(at(u, roof(a) - 0.07, v), at(u, roof(a), v),
        at(w, roof(b), v), at(w, roof(b) - 0.07, v), metal);
    }
  }
}

export function drawPenielEntrance(mesh: WorldMesh) {
  mesh.batch("ground");
  const laneBlocks = pavingAlong("brick", parkingLane[0], parkingLane[3]);
  mesh.withPaving(laneBlocks, () => {
    drawStrip(mesh, parkingLane, 3.45, 0xaaa9a1);
    mesh.floor(turningHead, laneLevel, 0xaaa9a1);
  });
  // Parking bounds and the painted crossing stay off the raised tactile walk.
  mesh.withPaving(laneBlocks, () => panel(mesh, -15.4, 4.2, -16.35, forecourtEdge, laneLevel, laneLevel, 0xa5a39a));
  for (let i = 0; i < 7; i++) {
    const depth = -16.1 + 1.04 * i;
    panel(mesh, -10.25, -7.65, depth, depth + 0.49, 0.043, 0.043, 0xeae4ce);
  }
  panel(mesh, -14.45, -11.1, -8.45, -2.8, laneLevel, laneLevel, 0x5b8fb5);
  for (const u of [-14.45, -11.1, -8.25]) {
    panel(mesh, u - 0.038, u + 0.038, -8.46, -2.8, 0.042, 0.042, 0xf4ead6);
  }
  const courtBlocks = pavingAlong("brick", origin, point(0, 1));
  mesh.withPaving(courtBlocks, () => {
    panel(mesh, -10.7, 4.35, forecourtEdge, landingStart, laneLevel, landingLevel, 0xc8a98d);
    panel(mesh, -10.7, 4.35, landingStart, 0.04, landingLevel, landingLevel, 0xc5ab90);
    // Three transverse block bands are visible across the tan court in the February view.
    for (const [v, color] of [[-6.42, 0x938b87], [-4.40, 0xbcbab0], [-2.62, 0x9b938b]]) {
      panel(mesh, -10.7, 4.35, v, v + 0.29, grade(v) + 0.007, grade(v + 0.29) + 0.007, color);
    }
  });
  drawStrip(mesh, rampStations, 2.73, 0xbdb8ad, 0.013);
  const rampBlocks = pavingAlong("brick", sidewalkStart, firstTurn);
  mesh.withPaving(rampBlocks, () => {
    drawStrip(mesh, rampStations, 2.50, 0x77867c, 0.021);
    drawStrip(mesh, rampStations, 2.06, 0x91867d, 0.023);
  });
  // The school exterior photo shows yellow bars down the visible uphill walk.
  for (let i = 1; i < rampStations.length; i++) {
    const a = rampStations[i - 1], b = rampStations[i];
    const section = ramp[i - 1];
    const center = (p: WorldPoint, q: WorldPoint, t: number, y: number): Vertex =>
      [p.x + (q.x - p.x) * t, y + 0.035, p.z + (q.z - p.z) * t];
    const [p, q, r, s] = section.ring;
    mesh.withPaving(pavingAlong("tactileBars", a, b), () => {
      mesh.quad(center(p, s, 0.44, a.y), center(q, r, 0.44, b.y),
        center(q, r, 0.56, b.y), center(p, s, 0.56, a.y), 0xdfba54);
    });
  }
  const tactileHeight = landingLevel + 0.038;
  mesh.withPaving(pavingAlong("tactileBars", stripTurn, point(doorOffset + 1, landingStart)), () => {
    panel(mesh, -2.6, doorOffset - 0.15, landingStart - 0.15, landingStart + 0.15, tactileHeight, tactileHeight, 0xdfba54);
  });
  mesh.withPaving(pavingAlong("tactileBars", stripTurn, door), () =>
    panel(mesh, doorOffset - 0.15, doorOffset + 0.15, landingStart - 0.15, -0.93, tactileHeight, tactileHeight, 0xdfba54));
  mesh.withPaving(pavingAlong("tactileDots", door), () =>
    panel(mesh, doorOffset - 0.52, 2.24, -0.94, -0.60, tactileHeight, tactileHeight, 0xe0bb53));

  mesh.batch("solid", origin);
  const pale = 0xe0ddd0, glass = 0x2e4849, trim = 0xc0c6c3;
  mesh.box(at, 0, landingLevel, -0.11, 4.97, 2.66, 0.22, glass);
  for (const u of [-2.64, 2.64]) mesh.box(at, u, landingLevel, -0.28, 0.31, 2.99, 0.53, pale);
  mesh.box(at, 0, landingLevel + 2.66, -0.31, 5.59, 0.40, 0.6, pale);
  // February 2026 A-L5H_cmDqPvarxgE_Go8g and June 1212021522.
  // Tall plaque in the left reveal and a small dark plaque on the right pier.
  mesh.box(at, -2.24, landingLevel + 0.09, -0.36, 0.26, 1.91, 0.08, 0xbfa470);
  mesh.box(at, 2.64, landingLevel + 1.38, -0.57, 0.24, 0.31, 0.05, 0x393a34);
  mesh.quad(at(-2.47, landingLevel + 2.17, -0.24), at(-2.47, landingLevel + 2.59, -0.24),
    at(2.47, landingLevel + 2.59, -0.24), at(2.47, landingLevel + 2.17, -0.24), 0x263735);
  mesh.box(at, 0, landingLevel + 2.54, -0.25, 4.94, 0.09, 0.12, trim);
  mesh.box(at, 0, landingLevel + 2.10, -0.26, 4.94, 0.07, 0.13, trim);
  for (const u of [-2.48, -1.28, -0.50, 0.50, 1.28, 2.48]) {
    mesh.quad(at(u - 0.035, landingLevel, -0.33), at(u - 0.035, landingLevel + 2.56, -0.33),
      at(u + 0.035, landingLevel + 2.56, -0.33), at(u + 0.035, landingLevel, -0.33), trim);
  }
  for (const u of [-1.35, -1.21, 1.21, 1.35]) mesh.box(at, u, landingLevel + 0.92, -0.35, 0.036, 0.41, 0.058, pale);
  const gripStart = landingLevel + 0.81, gripEnd = landingLevel + 0.97;
  mesh.box(at, rail.u, landingLevel, rail.front + 0.11, 0.047, 0.84, 0.047, pale);
  mesh.quad(at(rail.u, gripStart, rail.front), at(rail.u, gripEnd, rail.back),
    at(rail.u, gripEnd + 0.046, rail.back), at(rail.u, gripStart + 0.046, rail.front), pale);
  mesh.box(at, stone.u, grade(stone.v), stone.v, 1.2, 0.19, 0.59, 0xa6a29b);
  mesh.box(at, stone.u, grade(stone.v) + 0.19, stone.v, 1.06, 0.68, 0.29, 0xc2c0b6);

  drawBikeShelter(mesh);
}
