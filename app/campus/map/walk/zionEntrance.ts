import geography from "./campus-geometry.json";
import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frontFace } from "./campusLandmarks";
import { zionBuilding } from "./westernResidenceGeometry";
import { frame, type WorldMesh } from "./worldMesh";

// School VR 15 and June 2026 Kakao pano 1212020572 show the southern crossing,
// brick forecourt, stair and right-hand return ramp at the Zion main door.
const [, , , , , east, west] = zionBuilding.points;
// Keep the surveyed crossing station on the road while moving the porch to
// the new wall line. The midpoint on the east-notched rear does not locate it.
const station = 0.459;
const origin = { x: west.x + (east.x - west.x) * station, z: west.z + (east.z - west.z) * station };
const yaw = -Math.atan2(east.z - west.z, east.x - west.x);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const at = frame(origin.x, origin.z, yaw);
const local = (x: number, z: number) => ({
  u: (x - origin.x) * cos - (z - origin.z) * sin,
  v: (x - origin.x) * sin + (z - origin.z) * cos,
});
function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

// The same mapped road supplies the centre line and its painted crossing.
const road = geography.roads.find(item => item.id === 968368474)!;
const [roadLeft, roadRight] = [8958925387, 8958925294].map(id => {
  const [, x, z] = road.nodes.find(node => node[0] === id)!;
  return local(x, z);
});
const roadTilt = (roadRight.v - roadLeft.v) / (roadRight.u - roadLeft.u);
const roadHalfDepth = road.width * Math.hypot(1, roadTilt) / 2;
const centerLine = (u: number) => roadLeft.v + (u - roadLeft.u) * roadTilt;
const curbLine = (u: number) => centerLine(u) + roadHalfDepth;

const pavingY = 0.036, topY = 0.85, midY = (pavingY + topY) / 2;
const stairLeft = -5.15, stairRight = 5.15, toe = -5.45, head = -2.58, steps = 6;
const treadDepth = (head - toe) / steps;
const glyphX = 1.35, door = point(0.55, -1.33);
const crossingX = 1.7, sidewalkLeft = -5.65, sidewalkRight = 6.1;
const start = { ...point(crossingX, centerLine(crossingX) - roadHalfDepth - 0.9), yaw, pitch: 0.015 };
const crossingEnd = point(crossingX, curbLine(crossingX) + 0.42);
export const zionEntrance = {
  start,
  door,
  approach: [start, crossingEnd, point(0.55, -7.0), point(0.55, -4.07), point(0.55, -2.30), door],
};

type Deck = { left: number; right: number; front: number; back: number; leftY: number; rightY: number };
function deck(left: number, right: number, front: number, back: number, leftY: number, rightY = leftY): Deck {
  return { left, right, front, back, leftY, rightY };
}
// Front run climbs east to the turning landing. The rear run returns west to
// the same landing used by the stair. Dimensions and turn geometry are photo fits.
const rampFloor = [
  deck(5.15, 6.75, -6.36, -4.62, pavingY),
  deck(6.75, 14.9, -6.36, -4.62, pavingY, midY),
  deck(14.9, 16.75, -6.36, -2.51, midY),
  deck(6.75, 14.9, -4.38, -2.51, topY, midY),
  deck(5.15, 6.75, -4.38, 0.015, topY),
];
export const zionRampApproach = [
  start, crossingEnd, point(4.4, -8.05), point(5.95, -5.49), point(10.9, -5.49),
  point(15.88, -5.49), point(15.88, -3.45), point(10.65, -3.45), point(5.91, -3.45),
  point(5.91, -2.14), point(0.55, -2.14), door,
];

const treads = Array.from({ length: steps }, (_, i) =>
  deck(stairLeft, stairRight, toe + i * treadDepth, toe + (i + 1) * treadDepth,
    pavingY + (topY - pavingY) * (i + 1) / steps));
const entranceDecks = [...treads, deck(stairLeft, stairRight, head, 0.015, topY), ...rampFloor];
const frontageLeft = -20.2, frontageRight = 26.3;

export function zionEntranceHeight(x: number, z: number) {
  const { u, v } = local(x, z);
  let y: number | undefined;
  for (const { left, right, front, back, leftY, rightY } of entranceDecks) {
    if (u < left || u > right || v < front || v > back) continue;
    const h = leftY + (rightY - leftY) * (u - left) / (right - left);
    y = Math.max(y ?? h, h);
  }
  if (y !== undefined) return y;
  if (u < frontageLeft || u > frontageRight || v < curbLine(u) - 0.06 || v > 0) return undefined;
  const distance = Math.max(sidewalkLeft - u, u - sidewalkRight);
  const lip = Math.max(0, Math.min(1, (curbLine(u) + 0.33 - v) / 0.14));
  if (distance > 0 && lip > 0) return pavingY + Math.min(1, distance / 0.85) * lip * 0.105;
  return pavingY;
}

function footprint(left: number, right: number, front: number, back: number) {
  return { points: [point(left, front), point(left, back), point(right, back), point(right, front)] };
}
const rails = [
  { a: [6.05, -6.36], b: [14.9, -6.36], low: pavingY, high: midY },
  { a: [6.75, -4.50], b: [14.69, -4.50], low: topY, high: midY },
  { a: [14.9, -6.36], b: [16.75, -6.36], low: midY, high: midY },
  { a: [16.75, -6.36], b: [16.75, -2.51], low: midY, high: midY },
  { a: [16.75, -2.51], b: [14.9, -2.51], low: midY, high: midY },
  { a: [14.9, -2.51], b: [6.75, -2.51], low: midY, high: topY },
  { a: [5.15, -4.38], b: [6.75, -4.38], low: topY, high: topY },
  { a: [-5.12, -5.32], b: [-5.12, -2.65], low: pavingY, high: topY },
] as const;
const planting = [
  { left: -19.8, right: -5.77, depth: 3.36 },
  { left: 6.5, right: 26.0, depth: 5.56 },
] as const;
const jambs = [-3.62, 3.65] as const;
export const zionEntranceFootprints = [
  footprint(-3.825, 3.825, -0.87, -0.19),
  ...jambs.map(u => footprint(u - 0.27, u + 0.27, -1.62, -0.84)),
  ...rails.map(({ a, b }) => footprint(Math.min(a[0], b[0]) - 0.065, Math.max(a[0], b[0]) + 0.065,
    Math.min(a[1], b[1]) - 0.065, Math.max(a[1], b[1]) + 0.065)),
  ...planting.map(({ left, right, depth }) => ({ points: [
    point(left, curbLine(left) + 0.30), point(left, curbLine(left) + depth),
    point(right, curbLine(right) + depth), point(right, curbLine(right) + 0.30),
  ] })),
];

export const zionEntranceLabels: WorldLabel[] = [
  { text: "ZION", center: at(2.97, 3.72, -1.875), right: [cos, -sin], width: 1.03, height: 0.30, color: "#f4f2e7" },
];

function floor(mesh: WorldMesh, patch: Deck, color: number, sides = false) {
  const { left, right, front, back, leftY, rightY } = patch;
  const a = at(left, leftY, front), b = at(left, leftY, back), c = at(right, rightY, back), d = at(right, rightY, front);
  mesh.quad(a, b, c, d, color);
  if (!sides) return;
  mesh.quad(at(left, pavingY, front), a, d, at(right, pavingY, front), 0xaaa89d);
  mesh.quad(at(right, pavingY, back), c, b, at(left, pavingY, back), 0xaaa89d);
  mesh.quad(at(left, pavingY, back), b, a, at(left, pavingY, front), 0xbab8ac);
  mesh.quad(at(right, pavingY, front), d, c, at(right, pavingY, back), 0xbab8ac);
}

function crossing(mesh: WorldMesh) {
  const west = crossingX - 1.62, east = crossingX + 1.62;
  const roadY = 0.039;
  const left = -18, right = 19.5, y = 0.027;
  mesh.withPaving(pavingAlong("asphalt", point(left, centerLine(left))), () => {
    mesh.quad(at(left, y, centerLine(left) - roadHalfDepth), at(left, y, curbLine(left)),
      at(right, y, curbLine(right)), at(right, y, centerLine(right) - roadHalfDepth), 0x7c7a74);
  });
  for (let z = centerLine(crossingX) - roadHalfDepth + 0.08; z < curbLine(crossingX) - 0.21; z += 0.79) {
    floor(mesh, deck(west, east, z, z + 0.41, roadY), 0xf0eee1);
  }
  // Boxed paint next to the zebra appears beside the accessible parking bay.
  const laneX = west - 0.84, lineNear = centerLine(laneX) - roadHalfDepth, lineFar = curbLine(laneX);
  for (const x of [laneX, west - 0.085]) floor(mesh, deck(x - 0.045, x + 0.045, lineNear, lineFar, roadY), 0xefede0);
  for (let z = lineNear + 0.04; z < lineFar - 0.17; z += 0.79) {
    floor(mesh, deck(laneX, west - 0.085, z, z + 0.085, roadY), 0xefede0);
  }
}

function forecourt(mesh: WorldMesh) {
  const edge = (u: number, y: number, distance: number) => at(u, y, curbLine(u) + distance);
  const paver = 0xa87868, green = 0x89977e;
  const roadLip = (u: number, y: number) => edge(u, y, -0.060);
  mesh.withPaving(pavingAlong("brick", origin, point(0, 1)), () => {
    mesh.quad(roadLip(frontageLeft, pavingY), at(frontageLeft, pavingY, -0.028), at(frontageRight, pavingY, -0.028),
      roadLip(frontageRight, pavingY), paver);
  });
  for (const [a, b] of [[frontageLeft, sidewalkLeft - 0.85], [sidewalkLeft - 0.85, sidewalkLeft],
    [sidewalkRight, sidewalkRight + 0.85], [sidewalkRight + 0.85, frontageRight]] as const) {
    const height = (u: number) => pavingY + 0.105 * Math.min(1, Math.max(sidewalkLeft - u, u - sidewalkRight) / 0.85);
    mesh.quad(roadLip(a, height(a)), edge(a, height(a), 0.19), edge(b, height(b), 0.19), roadLip(b, height(b)), 0xc1beb0);
    mesh.quad(roadLip(a, 0.025), roadLip(a, height(a)), roadLip(b, height(b)), roadLip(b, 0.025), 0xa29e92);
    mesh.quad(edge(a, height(a), 0.19), edge(a, pavingY, 0.33), edge(b, pavingY, 0.33), edge(b, height(b), 0.19), 0xb7ae9e);
  }
  for (const u of [-5.38, 5.55]) {
    mesh.quad(edge(u, pavingY + 0.004, 0.31), at(u * 0.82, pavingY + 0.004, toe),
      at(u * 0.82 + 0.31, pavingY + 0.004, toe), edge(u + 0.31, pavingY + 0.004, 0.34), green);
  }
  const tactile = 0xd8b75d, y = pavingY + 0.009;
  const tactileSections = [
    deck(glyphX - 0.18, glyphX + 0.18, curbLine(glyphX) + 0.26, -10.63, y),
    deck(-1.24, glyphX + 0.18, -10.64, -10.28, y),
    deck(-1.27, -0.91, -10.65, toe, y),
  ];
  for (const section of tactileSections) {
    const from = point(section.left, section.front);
    const along = section.back - section.front > section.right - section.left
      ? point(section.left, section.back) : point(section.right, section.front);
    mesh.withPaving(pavingAlong("tactileBars", from, along), () => floor(mesh, section, tactile));
  }
  mesh.withPaving(pavingAlong("tactileDots", point(-5.45, curbLine(-5.45)), point(5.8, curbLine(5.8))), () => {
    mesh.quad(edge(-5.45, y, 0.22), edge(-5.45, y, 0.54), edge(5.8, y, 0.54), edge(5.8, y, 0.22), tactile);
  });
}

function entranceFabric(mesh: WorldMesh) {
  const stone = 0xc7c3b5, dark = 0x525856, face = 0x6b8381, metal = 0xa6ada7;
  // Low planting against the brick base, clear of the ramp and crossing.
  for (const u of [-10.6, 17.2]) {
    mesh.box(at, u, pavingY, -0.42, 4.15, 0.61, 0.73, 0x597433);
  }
  // Central glass and pale linings extend under the graphite ZION fascia.
  mesh.box(at, 0, topY, -0.49, 7.65, 2.79, 0.60, metal);
  mesh.box(at, 0, topY + 0.105, -0.81, 6.97, 2.17, 0.05, face);
  mesh.box(at, 0, topY + 2.27, -0.82, 6.99, 0.36, 0.05, 0x476462);
  for (const u of [-2.38, -1.24, 0, 1.24, 2.38]) mesh.box(at, u, topY + 0.09, -0.849, 0.075, 2.6, 0.055, dark);
  for (const u of [-0.22, 0.22]) mesh.box(at, u, topY + 1.02, -0.89, 0.035, 0.32, 0.045, 0xe4dfcf);
  for (const u of jambs) mesh.box(at, u, topY, -1.25, 0.54, 2.78, 0.78, stone);
  mesh.box(at, 0, 3.50, -1.04, 8.5, 0.48, 1.66, dark);
  mesh.box(at, 0, 3.96, -1.04, 8.52, 0.08, 1.68, 0x8e9691);
  for (let u = -3.72; u <= 3.72; u += 0.62) frontFace(at, mesh, u - 0.022, u + 0.022, 3.53, 3.94, -1.88, metal);
  mesh.box(at, 0, 4.14, -1.65, 10.48, 0.18, 3.18, 0xb2aa66);
  mesh.box(at, 0, 4.31, -3.21, 10.56, 0.18, 0.12, dark);
  for (let u = -4.91; u < 5.0; u += 0.33) {
    mesh.quad(at(u - 0.027, 4.088, -3.22), at(u + 0.027, 4.088, -3.22),
      at(u + 0.027, 4.088, -0.14), at(u - 0.027, 4.088, -0.14), 0xd2c871);
  }
  for (const u of [-5.01, 5.01]) mesh.box(at, u, topY, -0.46, 0.39, 3.58, 0.45, stone);

  // Three tall glazed bands above the canopy interrupt the brick window grid.
  mesh.box(at, 0, 4.52, -0.195, 6.25, 6.65, 0.29, 0xd7d4c9);
  for (const [low, high] of [[4.75, 6.35], [6.62, 8.30], [8.59, 10.88]]) {
    mesh.box(at, 0, low, -0.35, 5.56, high - low, 0.04, 0x769c9a);
    for (const u of [-1.7, 0, 1.7]) frontFace(at, mesh, u - 0.028, u + 0.028, low, high, -0.404, 0xc2cbca);
  }
}

export function drawZionEntrance(mesh: WorldMesh) {
  mesh.batch("ground", origin);
  crossing(mesh);
  forecourt(mesh);
  mesh.batch("solid", origin);
  const stone = 0xc3c0b1;
  for (const tread of treads) floor(mesh, tread, stone, true);
  floor(mesh, deck(stairLeft, stairRight, head, 0.015, topY), stone, true);
  for (const deck of rampFloor) floor(mesh, deck, stone, true);
  const railJoints = new Set<string>();
  for (const { a, b, low, high } of rails) {
    const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.42);
    for (let i = 0; i <= count; i++) {
      const t = i / count, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      const y = low + t * (high - low);
      if (i === 0 || i === count) {
        const joint = at(x, y, z).join(",");
        if (railJoints.has(joint)) continue;
        railJoints.add(joint);
      }
      mesh.column(at(x, y, z), at(x, y + 0.86, z), 0.025, 0.025, 0x9faaa6, 6);
    }
    for (const h of [0.53, 0.86]) {
      mesh.quad(at(a[0], low + h - 0.037, a[1]), at(a[0], low + h, a[1]), at(b[0], high + h, b[1]),
        at(b[0], high + h - 0.037, b[1]), 0xadb6b1);
    }
  }
  entranceFabric(mesh);
  for (const { left, right, depth } of planting) {
    const curb = (u: number, y: number, side: number) => at(u, y, curbLine(u) + side);
    mesh.quad(curb(left, 0.19, 0.30), curb(left, 0.19, depth), curb(right, 0.19, depth), curb(right, 0.19, 0.30), 0x88936b);
    mesh.quad(curb(left, 0.06, 0.30), curb(left, 0.19, 0.30), curb(right, 0.19, 0.30),
      curb(right, 0.06, 0.30), 0xbeb9a8);
    for (let x = left + 0.5; x < right - 0.4; x += 0.64) {
      const z = curbLine(x) + 0.98;
      const height = 0.52 + 0.08 * Math.sin(x * 1.66);
      mesh.column(at(x, 0.19, z), at(x + 0.07, height, z + 0.13), 0.44, 0.37, 0x7b904d, 7);
    }
  }
}
