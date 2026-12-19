import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// Kakao 1212020884, 1212020880 and 1212020888 (June 2026) show the curb cut,
// two descending lanes, retaining walls and paired gates on Daniel's north side.
// Kunwon project 308 shows the same approach between Daniel and the Paul Hall garden.
// Widths and levels are fitted from the images. The route ends at the visible barrier.
const approachRoad = { x: 45.7, z: 479.65 };
const stations = [
  { x: 47.35, z: 480.02, y: 0.034 },
  { x: 40.55, z: 473.91, y: 0.034 },
  { x: 36.00, z: 469.95, y: 0.04 },
  { x: 31.70, z: 469.69, y: -0.38 },
  { x: 26.15, z: 469.30, y: -1.27 },
  { x: 21.20, z: 468.16, y: -2.18 },
  { x: 16.55, z: 466.56, y: -2.94 },
];
const halfWidth = 3.18;
const wallWidth = 0.23;
const wallTop = 0.22;
const paint = 0xe7e2ce;
const concrete = 0xcac6b8;
const rail = 0x383f3f;

const sections = stations.map((station, i) => {
  const a = stations[Math.max(0, i - 1)], b = stations[Math.min(stations.length - 1, i + 1)];
  return { ...station, at: frame(station.x, station.z, Math.atan2(b.x - a.x, b.z - a.z)) };
});
type Section = (typeof sections)[number];
const [road, apron, lip, , , , portal] = sections;
const asPoint = ([x, , z]: Vertex): WorldPoint => ({ x, z });
const point = (s: Section, across = 0, ahead = 0) => asPoint(s.at(across, 0, ahead));
const gateStation = { ...portal, at: frame(17.28, 466.81, Math.atan2(portal.x - 21.2, portal.z - 468.16)) };
const door = point(gateStation, 0, -2.45);

export const danielParkingEntrance = {
  start: {
    ...approachRoad, yaw: Math.atan2(portal.x - approachRoad.x, portal.z - approachRoad.z), pitch: -0.11,
  },
  door,
  approach: [approachRoad, ...sections.slice(1, -1).map(s => point(s)), door],
};

function stripOutline(run: readonly Section[], left: number, right: number) {
  return [...run.map(s => point(s, left)), ...run.map(s => point(s, right)).reverse()];
}

const ramp = sections.slice(2);
export const danielParkingOpening = stripOutline(ramp, -halfWidth, halfWidth);
export const danielParkingEntranceFootprints = [
  { points: stripOutline(ramp, -halfWidth - wallWidth, -halfWidth) },
  { points: stripOutline(ramp, halfWidth, halfWidth + wallWidth) },
  { points: [point(gateStation, -halfWidth, -0.1), point(gateStation, halfWidth, -0.1),
    point(portal, halfWidth, 0.38), point(portal, -halfWidth, 0.38)] },
];

function between(a: Section, b: Section, left: number, right: number) {
  return [point(a, left), point(b, left), point(b, right), point(a, right)];
}

const sectionsByPair = sections.slice(1).map((b, i) => {
  const a = sections[i];
  return { a, b, lane: between(a, b, -halfWidth, halfWidth) };
});
const gardenWalkStart = halfWidth + wallWidth;
const gardenWalkEnd = gardenWalkStart + 1.64;
const gardenWalk = stripOutline([apron, ...ramp], gardenWalkStart, gardenWalkEnd);
const hallWalk = stripOutline([apron, lip, sections[3]], -halfWidth - 1.78, -halfWidth);
// Pano 1212020884/0888: the pink garden walk turns away from the ramp
// before the ropes. The opposite return meets Daniel's gray pavement.
const gardenReturn = [point(apron, gardenWalkStart), point(apron, gardenWalkEnd),
  { x: 39.98, z: 480.20 }, { x: 40.58, z: 481.28 }, { x: 40.60, z: 482.90 },
  { x: 39.88, z: 484.36 }, { x: 41.29, z: 485.42 }, { x: 43.20, z: 482.67 },
  { x: 43.30, z: 481.63 }, { x: 42.94, z: 480.69 }];
const hallReturn = [point(apron, -halfWidth), point(apron, -halfWidth - 1.78),
  { x: 44.73, z: 471.05 }, { x: 45.59, z: 471.15 }, { x: 46.59, z: 470.78 },
  { x: 52.31, z: 463.67 }, { x: 54.03, z: 464.96 }, { x: 47.50, z: 473.64 },
  { x: 46.56, z: 474.01 }, { x: 45.57, z: 473.99 }];

export function danielParkingEntranceHeight(x: number, z: number) {
  if (x < 14 || x > 55 || z < 462 || z > 486) return undefined;
  for (const { a, b, lane } of sectionsByPair) {
    if (!insideRing(x, z, lane)) continue;
    const dx = b.x - a.x, dz = b.z - a.z;
    const progress = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    return a.y + (b.y - a.y) * progress;
  }
  if (insideRing(x, z, gardenWalk) || insideRing(x, z, hallWalk) ||
    insideRing(x, z, gardenReturn) || insideRing(x, z, hallReturn)) return 0.145;
}

function panel(mesh: WorldMesh, a: Section, b: Section, left: number, right: number, low: number, high: number, color: number) {
  mesh.quad(a.at(left, low, 0), b.at(left, high, 0), b.at(right, high, 0), a.at(right, low, 0), color);
}

function railBetween(mesh: WorldMesh, a: Vertex, b: Vertex, radius: number) {
  const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const at = frame((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, Math.atan2(b[0] - a[0], b[2] - a[2]));
  mesh.box(at, 0, a[1] - radius, 0, radius * 2, radius * 2, span, rail);
}

function retainingWall(mesh: WorldMesh, a: Section, b: Section, side: number) {
  const inner = side * halfWidth, outer = side * (halfWidth + wallWidth), cap = (inner + outer) / 2;
  mesh.quad(a.at(inner, a.y - 0.08, 0), a.at(inner, wallTop, 0),
    b.at(inner, wallTop, 0), b.at(inner, b.y - 0.08, 0), concrete);
  mesh.quad(a.at(outer, 0, 0), b.at(outer, 0, 0), b.at(outer, wallTop, 0), a.at(outer, wallTop, 0), concrete);
  panel(mesh, a, b, Math.min(inner, outer), Math.max(inner, outer), wallTop, wallTop, 0xd5d2c4);
  for (const y of [0.37, 0.65, 0.98]) railBetween(mesh, a.at(cap, y, 0), b.at(cap, y, 0), 0.017);
  const stationsWithNewPosts = a === lip ? [a, b] : [b];
  for (const station of stationsWithNewPosts) {
    const [x, , z] = station.at(cap, 0, 0);
    mesh.column([x, wallTop, z], [x, 1.0, z], 0.033, 0.033, rail, 4);
  }
}

export function drawDanielParkingEntrance(mesh: WorldMesh) {
  mesh.batch("garage", lip);
  for (const walk of [gardenReturn, hallReturn]) {
    mesh.withPaving(pavingAlong("brick", apron, lip), () =>
      mesh.floor(walk, 0.145, walk === gardenReturn ? 0xc5aeaa : 0xb6b1a5));
    for (let i = 1; i < walk.length; i++) {
      const a = walk[i], b = walk[(i + 1) % walk.length];
      mesh.quad([a.x, 0.024, a.z], [a.x, 0.145, a.z], [b.x, 0.145, b.z], [b.x, 0.024, b.z], concrete);
    }
  }
  mesh.withPaving(pavingAlong("brick", apron, lip), () => mesh.floor(gardenWalk, 0.145, 0xc5aeaa));
  mesh.withPaving(pavingAlong("slab", apron, lip), () => mesh.floor(hallWalk, 0.145, 0xb6b1a5));
  for (const [a, b, u] of [[apron, lip, halfWidth], [apron, lip, -halfWidth]] as const) {
    mesh.quad(a.at(u, 0.024, 0), a.at(u, 0.145, 0), b.at(u, 0.145, 0), b.at(u, 0.031, 0), concrete);
  }
  for (const { a, b } of sectionsByPair) {
    const outside = a === road || a === apron;
    mesh.withPaving(pavingAlong(outside ? "asphalt" : "concrete", road, portal), () =>
      panel(mesh, a, b, -halfWidth, halfWidth, a.y, b.y, outside ? 0x747777 : 0x8e9190));
    if (outside) continue;
    for (const side of [-1, 1]) {
      retainingWall(mesh, a, b, side);
      const line = side * (halfWidth - 0.22);
      panel(mesh, a, b, line - 0.055, line + 0.055, a.y + 0.012, b.y + 0.012, paint);
    }
  }

  // The full-width trench drain spans the driveway at the lowered kerb.
  mesh.box(lip.at, 0, 0.041, -0.09, 2 * halfWidth, 0.015, 0.205, 0x484c4d);
  for (let u = -3.08; u <= 3.08; u += 0.16) {
    mesh.box(lip.at, u, 0.056, -0.09, 0.033, 0.007, 0.17, 0x898c88);
  }

  // The gray lintel and white roof frame the visible opening. A dark rear plane
  // represents its shadowed view, with the inspection point on the exterior side.
  mesh.box(portal.at, 0, -0.53, 0.21, 2 * (halfWidth + wallWidth), 0.75, 0.52, 0xd4d2c7);
  mesh.box(portal.at, 0, portal.y - 0.05, 0.48, 2 * halfWidth, 2.5, 0.08, 0x202626);
  for (const u of [-halfWidth, halfWidth]) {
    mesh.box(portal.at, u, portal.y - 0.05, 0.14, 0.36, 2.48, 0.32, concrete);
  }

  // One barrier arm per lane, with the red and white bands visible in Kakao.
  for (const side of [-1, 1]) {
    mesh.box(gateStation.at, side * 2.87, -2.83, 0, 0.29, 0.86, 0.34, 0xcf9c4d);
    for (let band = 0; band < 9; band++) {
      mesh.box(gateStation.at, side * (0.27 + band * 0.28), -2.04, 0, 0.28, 0.083, 0.06,
        band % 2 ? 0xc54d48 : 0xe9e4d5);
    }
    const u = side * (halfWidth + 0.17);
    mesh.box(lip.at, u, 0.12, 0.5, 0.32, 0.74, 0.095, 0x214c84);
    for (const y of [0.56, 0.64, 0.72]) {
      mesh.quad(lip.at(u - 0.10, y, 0.44), lip.at(u - 0.10, y + 0.03, 0.44),
        lip.at(u + 0.10, y + 0.03, 0.44), lip.at(u + 0.10, y, 0.44), 0xf4f4ec);
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = -2.55 + i * 0.63;
    mesh.column(gateStation.at(0, -2.84 + 0.11 * (3 - i), z),
      gateStation.at(0, -2.47 + 0.11 * (3 - i), z), 0.054, 0.048, 0xa77d4e, 6);
  }
}
