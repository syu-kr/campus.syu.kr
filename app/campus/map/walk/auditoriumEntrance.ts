import { pavingAlong } from "./pavementFinish";
import geometry from "./campus-geometry.json";
import { auditoriumCornice, auditoriumWingTop } from "./auditoriumBuilding";
import type { WorldPoint } from "./campusWorld";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

// Line of the south facade on OSM way 382309966. Detail follows the 2026-06
// Kakao views 1212021189 (forecourt), 1212021346 (west), 1212021185 (east)
// and the current school facade photograph. Dimensions are photo estimates.
const building = geometry.buildings.find(({ id }) => id === 382309966)!;
const [, westX, westZ] = building.nodes.find(([id]) => id === 13990221885)!;
const [, eastX, eastZ] = building.nodes.find(([id]) => id === 13990221886)!;
const origin = { x: (westX + eastX) / 2, z: (westZ + eastZ) / 2 };
const yaw = -Math.atan2(eastZ - westZ, eastX - westX);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const at = frame(origin.x, origin.z, yaw);

const roadHeight = 0.025, stairRise = 0.148, stairCount = 19;
const stairFoot = -6.15, stairHead = -1.42, stairWidth = 26.0;
const tread = (stairHead - stairFoot) / stairCount, landing = roadHeight + stairRise * stairCount;
const halfStair = stairWidth / 2, upperDoorDepth = -0.38;
const sideDoor = 15.38, sideDoorDepth = -3.74, sideDoorHeight = 0.16;
const portalFront = sideDoorDepth - 0.17;
const archBay = 4.67;
const stone = 0xd2cfc2, bright = 0xe2ded3, treadStone = 0xbdbab0, riserStone = 0xa5a49d;

function point(x: number, z: number): WorldPoint {
  const [east, , north] = at(x, 0, z);
  return { x: east, z: north };
}

const start = { ...point(0, -22), yaw, pitch: 0.24 };
const door = point(0, -1.0);
export const auditoriumEntrance = {
  start,
  door,
  approach: [start, point(0, stairFoot - 0.45), point(0, stairFoot + tread * 6.3), door],
};

type Paving = { left: number; right: number; front: number; back: number; foot: number; head: number };
const sidePaving = [-1, 1].map(side => ({
  left: side * sideDoor - 1.62, right: side * sideDoor + 1.62,
  front: -9.7, back: sideDoorDepth, foot: roadHeight, head: sideDoorHeight,
}));
const wingWalks: Paving[] = [
  { left: -22.1, right: -17.0, front: -8.75, back: -7.55, foot: 0.041, head: 0.041 },
  { left: 17.0, right: 23.9, front: -8.75, back: -7.55, foot: 0.041, head: 0.041 },
];
const lowerPaving = [...sidePaving, ...wingWalks];
const stairFinish = pavingAlong("slab", point(0, stairFoot), point(0, stairHead));

// The lower approaches stop at the two visible arched doors. The street
// images do not show an outdoor connection to the upper foyer's doors.
export const auditoriumLowerApproaches = [-1, 1].map(side => [
  point(side * 21.1, -8.1), point(side * sideDoor, -8.1),
  point(side * sideDoor, -5.25), point(side * sideDoor, portalFront - 0.48),
]);

function pavingHeight(z: number, paving: Paving) {
  return paving.foot + (paving.head - paving.foot) * (z - paving.front) / (paving.back - paving.front);
}

export function auditoriumEntranceHeight(x: number, z: number) {
  const dx = x - origin.x, dz = z - origin.z;
  const right = dx * cos - dz * sin, depth = dx * sin + dz * cos;
  if (Math.abs(right) < halfStair && depth >= stairFoot && depth <= upperDoorDepth) {
    if (depth >= stairHead) return landing;
    const step = Math.floor((depth - stairFoot) / tread) + 1;
    return roadHeight + stairRise * step;
  }
  for (const paving of lowerPaving) {
    if (right >= paving.left && right <= paving.right && depth >= paving.front && depth <= paving.back) {
      return pavingHeight(depth, paving);
    }
  }
}

function footprint(left: number, right: number, front: number, back: number) {
  return { points: [point(left, front), point(left, back), point(right, back), point(right, front)] };
}

// 1212021189 and the westward view across the fountain. The low curved
// beds end behind the paved cross-aisle rather than against either portal.
// Dimensions are fitted to the curb and stair foot, not cadastral edges.
const flankBeds = [
  [[17.42, -6.48], [17.87, -7.16], [21.26, -7.16], [22.34, -6.51],
    [22.48, -4.65], [21.87, -3.13], [18.24, -3.28], [17.42, -3.88]],
  [[-17.48, -6.40], [-18.14, -6.82], [-19.34, -6.14], [-19.62, -5.30],
    [-19.28, -4.33], [-18.22, -4.30], [-17.48, -4.98]],
].map(ring => ({ points: ring.map(([u, v]) => point(u, v)) }));

// Low door faces and stair parapets retain collision. The path and treads
// remain open while the common step check blocks their tall side faces.
export const auditoriumEntranceFootprints = [
  ...flankBeds,
  footprint(-19.85, 19.85, -0.035, 1.55),
  footprint(-halfStair - 0.42, -halfStair, stairFoot, upperDoorDepth),
  footprint(halfStair, halfStair + 0.42, stairFoot, upperDoorDepth),
  ...[-1, 1].flatMap(side => {
    const x = side * sideDoor;
    return [
      footprint(x - 1.58, x + 1.58, portalFront - 0.01, sideDoorDepth + 0.11),
      footprint(x - 1.69, x - 1.48, portalFront, -0.03),
      footprint(x + 1.48, x + 1.69, portalFront, -0.03),
    ];
  }),
  ...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map(index => {
    const x = archBay * index;
    return footprint(x - 0.46, x + 0.46, -0.82, -0.18);
  }),
];

export const auditoriumEntranceLabels: WorldLabel[] = [{
  text: "선교70주년기념관", center: at(archBay * 2, 4.28, -0.23), right: [cos, -sin],
  width: 2.88, height: 0.21, color: "#373832",
}];

function groundPatch(mesh: WorldMesh, patch: Paving, color: number) {
  const { left, right, front, back, foot, head } = patch;
  mesh.quad(at(left, foot, front), at(left, head, back), at(right, head, back), at(right, foot, front), color);
}

function rectangle(mesh: WorldMesh, left: number, right: number, front: number, back: number, y: number, color: number) {
  groundPatch(mesh, { left, right, front, back, foot: y, head: y }, color);
}

export function drawAuditoriumForecourt(mesh: WorldMesh) {
  mesh.batch("ground");
  // In the road view the asphalt forecourt fills the space between the
  // fountain loop and the steps. Keep existing lane paint above this surface.
  mesh.withPaving(pavingAlong("asphalt", origin), () => {
    mesh.floor([[-25.1, -7.9], [-18.4, -14.2], [-10.8, -22.8], [4.4, -23.5], [21.4, -14.0],
      [23.9, -9.6], [17.9, -7.4], [13.5, -3.8], [-13.5, -3.8], [-19.1, -4.8]].map(([x, z]) => point(x, z)),
    roadHeight, 0x858582);
  });
}

function drawPaving(mesh: WorldMesh) {
  mesh.batch("solid", origin);
  for (const patch of lowerPaving) {
    // The west lower portal has a warm paved approach beside the gray eastern slabs.
    const west = patch.left < 0;
    const finish = pavingAlong(west ? "brick" : "slab", point(patch.left, patch.front), point(patch.left, patch.back));
    mesh.withPaving(finish, () => groundPatch(mesh, patch, west ? 0xb59280 : 0xc7c1b5));
    for (const side of [patch.left, patch.right]) {
      mesh.quad(at(side, 0.024, patch.front), at(side, patch.foot, patch.front),
        at(side, patch.head, patch.back), at(side, 0.024, patch.back), 0xa8a198);
    }
  }
}

function drawFlankBeds(mesh: WorldMesh) {
  for (const { points } of flankBeds) {
    mesh.floor(points, 0.18, 0xc7c6ba);
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      mesh.quad([a.x, 0, a.z], [a.x, 0.18, a.z], [b.x, 0.18, b.z], [b.x, 0, b.z], 0x9a9c91);
    }
  }
  mesh.withFinish("greenery", () => {
    for (const [u, v, r] of [[18.47, -5.98, 0.92], [19.85, -5.87, 1.13], [21.14, -5.73, 1.07],
      [18.86, -4.42, 1.03], [20.63, -4.44, 1.20], [-18.49, -5.66, 0.81]]) {
      mesh.column(at(u, 0.18, v), at(u, 0.69, v), r, r * 0.80, 0x66893d, 7);
    }
    for (const [u, v, r] of [[20.25, -4.55, 0.98], [-18.67, -5.34, 0.72]]) {
      mesh.column(at(u, 0.58, v), at(u, 1.51, v), r, r * 0.93, 0x476533, 7, false);
      mesh.column(at(u, 1.51, v), at(u, 2.53, v), r * 0.93, r * 0.37, 0x3d5c32, 7);
    }
  });
  // A small notice stands in the east bed. Its text is not legible.
  mesh.box(at, 18.94, 0.55, -6.74, 0.058, 0.55, 0.055, 0x616962);
  mesh.box(at, 18.94, 0.79, -6.74, 0.51, 0.83, 0.04, 0xa2b8bc);
  mesh.box(at, 18.94, 1.46, -6.77, 0.48, 0.13, 0.024, 0x758fab);
}

function drawStairs(mesh: WorldMesh) {
  for (let i = 0; i < stairCount; i++) {
    const z = stairFoot + i * tread, y = roadHeight + (i + 1) * stairRise;
    mesh.withPaving(stairFinish, () => rectangle(mesh, -halfStair, halfStair, z, z + tread, y, treadStone));
    const nosing = y + 0.002;
    rectangle(mesh, -halfStair, halfStair, z, z + 0.032, nosing, bright);
    mesh.quad(at(-halfStair, y - stairRise, z), at(-halfStair, y, z),
      at(halfStair, y, z), at(halfStair, y - stairRise, z), riserStone);
    for (let x = -12.75 + (i % 2) * 0.41; x < 12.7; x += 1.08) {
      mesh.quad(at(x, y - stairRise + 0.01, z - 0.002), at(x, y - 0.011, z - 0.002),
        at(x + 0.012, y - 0.011, z - 0.002), at(x + 0.012, y - stairRise + 0.01, z - 0.002), 0x848781);
    }
  }
  mesh.withPaving(stairFinish, () => rectangle(mesh, -halfStair, halfStair, stairHead, upperDoorDepth, landing, stone));
  for (const side of [-1, 1]) {
    const x = side * halfStair, edge = x + side * 0.42, capY = landing + 0.28;
    mesh.quad(at(x, roadHeight + 0.25, stairFoot), at(x, capY, stairHead),
      at(edge, capY, stairHead), at(edge, roadHeight + 0.25, stairFoot), bright);
    // VR 17. A low planted strip follows the sloping stone cheek.
    const outer = edge + side * 0.46;
    const bedFoot = stairFoot + 0.42, bedHead = stairHead - 0.18;
    mesh.quad(at(edge, 0.59, bedFoot), at(edge, capY + 0.07, bedHead),
      at(outer, capY + 0.07, bedHead), at(outer, 0.59, bedFoot), 0x82934b);
    mesh.quad(at(outer, 0.21, bedFoot), at(outer, 0.59, bedFoot),
      at(outer, capY + 0.07, bedHead), at(outer, capY - 0.39, bedHead), 0x537136);
    for (const edgeX of [x, edge]) {
      mesh.quad(at(edgeX, 0, stairFoot), at(edgeX, roadHeight + 0.25, stairFoot),
        at(edgeX, capY, stairHead), at(edgeX, 0, stairHead), stone);
    }
    for (let i = 0; i < 5; i++) {
      const t = i / 4, z = stairFoot + 0.27 + (stairHead - stairFoot - 0.27) * t;
      const y = roadHeight + 0.40 + (capY - roadHeight - 0.25) * t;
      mesh.column(at(edge, y - 0.15, z), at(edge, y + 0.34, z), 0.028, 0.028, 0x929c96, 6);
    }
    mesh.quad(at(edge, roadHeight + 0.71, stairFoot + 0.27), at(edge, capY + 0.34, stairHead),
      at(edge, capY + 0.38, stairHead), at(edge, roadHeight + 0.75, stairFoot + 0.27), 0xaeb4ad);
  }
}

function face(mesh: WorldMesh, left: number, right: number, bottom: number, top: number, z: number, color: number) {
  mesh.quad(at(left, bottom, z), at(left, top, z), at(right, top, z), at(right, bottom, z), color);
}

function glassDoors(mesh: WorldMesh, x: number, width: number, y: number, z: number, opening: number) {
  const left = x - width / 2, right = x + width / 2;
  const frameColor = 0xaa987a;
  face(mesh, left, right, y, y + opening, z, 0x405656);
  face(mesh, left, right, y + opening * 0.53, y + opening, z - 0.004, 0x475b59);
  face(mesh, left, right, y + opening * 0.81, y + opening, z - 0.009, 0x293c3c);
  for (const ratio of [0, 0.22, 0.5, 0.78, 1]) {
    const mullion = left + width * ratio;
    face(mesh, mullion - 0.026, mullion + 0.026, y, y + opening, z - 0.016, frameColor);
  }
  face(mesh, left, right, y + opening - 0.06, y + opening, z - 0.017, frameColor);
  face(mesh, left, right, y + opening * 0.80, y + opening * 0.80 + 0.053, z - 0.023, frameColor);
  for (const offset of [-0.14, 0.14]) {
    face(mesh, x + offset - 0.012, x + offset + 0.012, y + 0.85, y + 1.13, z - 0.028, 0xc9c4ae);
  }
}

function arch(mesh: WorldMesh, x: number, y: number, width: number, height: number, z: number, color: number) {
  const curve = (t: number) => y + height * (Math.sqrt(Math.max(0, 1 - t * t)) - 0.30 * Math.abs(t));
  for (let i = 0; i < 14; i++) {
    const a = i / 7 - 1, b = (i + 1) / 7 - 1;
    const left = x + a * width, right = x + b * width;
    mesh.quad(at(left, y - 0.3 * height, z), at(left, curve(a), z),
      at(right, curve(b), z), at(right, y - 0.3 * height, z), color);
    mesh.quad(at(left, curve(a), z - 0.13), at(x + a * (width + 0.13), curve(a) + 0.16, z - 0.13),
      at(x + b * (width + 0.13), curve(b) + 0.16, z - 0.13), at(right, curve(b), z - 0.13), bright);
  }
}

function drawFront(mesh: WorldMesh) {
  mesh.box(at, 0, 0, -0.055, 39.7, auditoriumWingTop, 0.13, stone);
  mesh.box(at, 0, auditoriumWingTop - 0.10, -0.055, 29.2, 0.97, 0.13, bright);
  for (const side of [-1, 1]) {
    const left = side > 0 ? 15.6 : -19.82, right = side > 0 ? 19.82 : -15.6;
    for (let row = 0; row < 34; row++) {
      const low = row * 0.438 + 0.02;
      for (let x = left - (row % 2) * 0.62; x < right; x += 1.10) {
        const a = Math.max(left, x) + 0.014, b = Math.min(right, x + 1.07);
        if (b > a) face(mesh, a, b, low, low + 0.40, -0.145, row % 3 ? 0xbebdb2 : 0xcac7ba);
      }
    }
  }
  for (const elevation of [10.22, 10.61, 14.41, auditoriumCornice - 0.19]) {
    mesh.box(at, 0, elevation, -0.31, 29.2, 0.19, 0.54, bright);
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * archBay, centerDoor = Math.abs(i) < 2;
    // 1212021189, 312° and 336°. The three middle arches have a dark
    // transom and a deep lintel, unlike the masonry at the two ends.
    arch(mesh, x, 7.37, 2.01, 2.45, -0.235, centerDoor ? 0x203035 : 0xbfbeb4);
    if (centerDoor) {
      face(mesh, x - 1.96, x + 1.96, landing + 2.45, 6.46, -0.28, 0xbab9af);
      face(mesh, x - 1.96, x + 1.96, 6.38, 6.56, -0.41, 0x939893);
      for (const u of [-0.67, 0, 0.67]) face(mesh, x + u - 0.034, x + u + 0.034, 6.64, 8.84, -0.25, 0x485350);
    }
    if (centerDoor) glassDoors(mesh, x, 3.62, landing, upperDoorDepth, 2.45);
  }
  for (const index of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) {
    const x = index * archBay;
    mesh.box(at, x, landing, -0.51, 0.80, 0.24, 0.61, bright);
    mesh.column(at(x, landing + 0.24, -0.52), at(x, 6.56, -0.52), 0.26, 0.22, bright, 8);
    mesh.column(at(x, 6.21, -0.52), at(x, 6.49, -0.52), 0.233, 0.417, 0xbcbdb3, 8, false);
    mesh.box(at, x, 6.50, -0.43, 0.88, 0.30, 0.73, stone);
    mesh.box(at, x, 6.80, -0.458, 0.97, 0.093, 0.81, bright);
    mesh.box(at, x, 6.79, -0.34, 0.73, 3.42, 0.46, stone);
  }
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 2.57;
    face(mesh, x - 0.86, x + 0.86, 11.12, 14.00, -0.13, 0x47636a);
    face(mesh, x - 0.82, x + 0.81, 11.32, 13.95, -0.137, 0x809ea2);
    face(mesh, x - 0.035, x + 0.035, 11.12, 14.00, -0.15, 0x495951);
    for (let y = 11.18; y < 13.95; y += 0.53) face(mesh, x - 0.87, x + 0.87, y, y + 0.05, -0.15, 0x4f605f);
  }
  // Narrow paired windows separate the projecting stone flanks from the portico.
  for (const side of [-1, 1]) for (const h of [4.18, 7.07]) {
    const x = side * 14.56;
    face(mesh, x - 0.68, x + 0.68, h, h + 1.5, -0.132, 0x42575c);
    face(mesh, x - 0.027, x + 0.027, h, h + 1.5, -0.14, bright);
  }
  for (const side of [-1, 1]) {
    const x = side * sideDoor;
    mesh.box(at, x, 0, portalFront + 1.93, 3.38, 3.09, 3.85, stone);
    mesh.box(at, x, 3.09, portalFront + 1.89, 3.53, 0.18, 3.98, bright);
    arch(mesh, x, 1.86, 1.19, 0.63, portalFront - 0.035, 0x4f706e);
    glassDoors(mesh, x, 2.38, sideDoorHeight, portalFront - 0.048, 1.79);
    for (const offset of [-1.46, 0, 1.46]) {
      mesh.column(at(x + offset, 3.27, portalFront + 0.13), at(x + offset, 3.75, portalFront + 0.13),
        0.024, 0.024, 0xa3a7a0, 6);
    }
    mesh.box(at, x, 3.72, portalFront + 0.13, 2.96, 0.035, 0.038, 0xa3a7a0);
  }
}

export function drawAuditoriumEntrance(mesh: WorldMesh) {
  drawPaving(mesh);
  drawFlankBeds(mesh);
  drawStairs(mesh);
  drawFront(mesh);
}
