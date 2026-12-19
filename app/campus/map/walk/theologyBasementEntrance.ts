import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { frame, type WorldMesh } from "./worldMesh";
import { theologyBuilding, theologyLowerWall } from "./westAcademicGeometry";

// 2025 school tender 2025-19-01, B1 plan I-PL-005, and completion photos 13–14.
// Kakao 1212020347 and 1212020352 (June 2026) show the same southwest court.
const [{ x: westX, z: westZ }, { x: eastX, z: eastZ }] = theologyLowerWall;
const yaw = -Math.atan2(eastZ - westZ, eastX - westX);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const origin = { x: (westX + eastX) / 2, z: (westZ + eastZ) / 2 };
const at = frame(origin.x, origin.z, yaw);
const point = (u: number, v: number): WorldPoint => {
  const [x, , z] = at(u, 0, v);
  return { x, z };
};

const approachGrade = 0.032;
const courtGrade = -3.4;
const capHeight = 0.09;
// Fit the approach to the main wall and leave the adjacent loop road open.
const top = -13.05, foot = -6.82;
const topLeft = -0.86, topRight = 4.0, split = 1.58;
const leftBend = -7.75, rightBend = -8.39;
const left = -9.55, right = 8.33;
const leftAt = (v: number) => topLeft + (left - topLeft) * Math.min(1, (v - top) / (leftBend - top));
const rightAt = (v: number) => topRight + (right - topRight) * Math.min(1, (v - top) / (rightBend - top));

export const theologyBasementOpening = [
  point(topLeft, top), point(left, leftBend), point(left, 0.08),
  point(right, 0.08), point(right, rightBend), point(topRight, top),
];

const publicPath = [
  { x: -253.9, z: 394.9 }, { x: -264.9, z: 389.5 },
  point(5.9, top - 2.6), point(2.77, top - 2.6),
];
const stairLane = 2.77;
const stairTop = point(stairLane, top - 0.28);
const stairFoot = point(stairLane, foot + 0.15);
const door = point(0, -0.77);
export const theologyBasementEntrance = {
  start: { ...publicPath[0], yaw: Math.atan2(publicPath[1].x - publicPath[0].x, publicPath[1].z - publicPath[0].z), pitch: -0.025 },
  approach: [...publicPath, stairTop, stairFoot, point(0, -3.1), door],
  door,
};

const steps = 23;
const tiers = 11;
const lowSill = { v: -1.5, halfWidth: 1.4, height: 0.065 };

function stairGrade(v: number, count: number) {
  const tread = Math.min(count - 1, Math.floor((v - top) / (foot - top) * count));
  return approachGrade - (approachGrade - courtGrade) * (tread + 1) / count;
}

export function theologyBasementEntranceHeight(x: number, z: number) {
  if (x < -295 || x > -265 || z < 379 || z > 407) return undefined;
  const dx = x - origin.x, dz = z - origin.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  if (v < top || v > 0.08 || u < leftAt(v) || u > rightAt(v)) return undefined;
  if (v < foot) return stairGrade(v, u < split ? tiers : steps);
  return v >= lowSill.v && Math.abs(u) <= lowSill.halfWidth ? courtGrade + lowSill.height : courtGrade;
}

const retainingEdges = [
  [topLeft, top, left, leftBend], [left, leftBend, left, 0],
  [topRight, top, right, rightBend], [right, rightBend, right, 0],
] as const;

function segment(u0: number, v0: number, u1: number, v1: number) {
  const a = point(u0, v0), b = point(u1, v1);
  return { edge: frame((a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(b.x - a.x, b.z - a.z)),
    length: Math.hypot(b.x - a.x, b.z - a.z) };
}

export const theologyBasementFootprints = retainingEdges.map(([u0, v0, u1, v1]) => {
  const { edge, length } = segment(u0, v0, u1, v1);
  return { points: [edge(-0.15, 0, -length / 2), edge(0.15, 0, -length / 2),
    edge(0.15, 0, length / 2), edge(-0.15, 0, length / 2)].map(([x, , z]) => ({ x, z })) };
});

const stone = 0xd3d2cd;
const paving = 0xdad9d2;
const slabFinish = pavingAlong("slab", origin, point(0, 1));
const rail = 0x353c3e;

function strip(mesh: WorldMesh, u0: number, u1: number, v0: number, v1: number,
  high: number, low: number, color: number) {
  mesh.quad(at(u0, high, v0), at(u0, low, v1), at(u1, low, v1), at(u1, high, v0), color);
}

function stair(mesh: WorldMesh, count: number, near: (v: number) => number, far: (v: number) => number) {
  const tread = (foot - top) / count;
  const height = (approachGrade - courtGrade) / count;
  mesh.withPaving(slabFinish, () => {
    for (let i = 0; i < count; i++) {
      const a = top + i * tread, b = a + tread, y = approachGrade - (i + 1) * height;
      mesh.quad(at(near(a), y, a), at(near(b), y, b), at(far(b), y, b), at(far(a), y, a), stone);
      mesh.quad(at(near(a), y + height, a), at(near(a), y, a), at(far(a), y, a), at(far(a), y + height, a), stone);
    }
  });
}

function balustrade(mesh: WorldMesh, u0: number, v0: number, u1: number, v1: number) {
  const { edge, length } = segment(u0, v0, u1, v1);
  mesh.quad(edge(-0.15, capHeight, -length / 2), edge(-0.15, capHeight, length / 2),
    edge(0.15, capHeight, length / 2), edge(0.15, capHeight, -length / 2), stone);
  for (const y of [capHeight + 0.16, capHeight + 1.03]) {
    mesh.quad(edge(0, y, -length / 2), edge(0, y + 0.048, -length / 2),
      edge(0, y + 0.048, length / 2), edge(0, y, length / 2), rail);
  }
  const pickets = Math.ceil(length / 0.42);
  for (let i = 0; i <= pickets; i++) {
    const z = (i / pickets - 0.5) * length;
    mesh.quad(edge(0, capHeight + 0.07, z - 0.021), edge(0, capHeight + 1.06, z - 0.021),
      edge(0, capHeight + 1.06, z + 0.021), edge(0, capHeight + 0.07, z + 0.021), rail);
  }
}

function facadePanel(mesh: WorldMesh, a: number, b: number, bottom: number, top: number, depth: number, color: number) {
  mesh.quad(at(a, bottom, depth), at(a, top, depth), at(b, top, depth), at(b, bottom, depth), color);
}

function facade(mesh: WorldMesh) {
  facadePanel(mesh, left - 0.06, right + 0.06, courtGrade - 0.08, 0.09, 0.005, stone);
  // The side glass pairs sit under stone pediments, and the revolving door is recessed below the upper portal.
  for (const u of [-3.38, 0, 3.38]) {
    const revolving = u === 0;
    const width = revolving ? 1.82 : 2.82;
    const base = courtGrade + (revolving ? lowSill.height : 0.025);
    facadePanel(mesh, u - width / 2, u + width / 2, base, base + 2.41, -0.11, 0x456466);
    for (const offset of [-0.5, 0, 0.5]) {
      const trim = u + width * offset;
      facadePanel(mesh, trim - 0.025, trim + 0.025, base, base + 2.43, -0.18, 0xbbc1be);
    }
    facadePanel(mesh, u - width / 2, u + width / 2, base + 2.07, base + 2.12, -0.18, 0xbbc1be);
    if (revolving) {
      facadePanel(mesh, -1.075, 1.075, base + 2.4, base + 2.59, -0.68, 0xaeb6b2);
      strip(mesh, -1.075, 1.075, -0.68, 0, base + 2.4, base + 2.4, 0xaeb6b2);
      facadePanel(mesh, -0.95, 0.97, base + 0.025, base + 2.40, -0.32, 0x567371);
      facadePanel(mesh, -0.028, 0.028, base, base + 2.43, -0.35, 0xcccfc8);
    } else {
      mesh.triangle(at(u - 1.61, base + 2.43, -0.27), at(u, base + 3, -0.27),
        at(u + 1.61, base + 2.43, -0.27), stone);
    }
  }
}

export function drawTheologyBasementEntrance(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", publicPath[0]), () => {
    for (let i = 1; i < publicPath.length; i++) {
      const a = publicPath[i - 1], b = publicPath[i], dx = b.x - a.x, dz = b.z - a.z;
      const length = Math.hypot(dx, dz), edge = frame(a.x, a.z, Math.atan2(dx, dz));
      // The road from the front of the hall continues around the rail to the stair opening.
      mesh.quad(edge(-2.03, approachGrade, -1.35), edge(-2.03, approachGrade, length + 1.35),
        edge(2.03, approachGrade, length + 1.35), edge(2.03, approachGrade, -1.35), 0x6e706d);
    }
  });
  strip(mesh, topLeft - 0.1, topRight + 0.1, top - 1.32, top - 0.006, 0.037, 0.037, 0xc5c5bc);

  mesh.batch("theologyCourt", origin);
  mesh.withPaving(slabFinish, () => {
    strip(mesh, left, right, foot, 0.08, courtGrade, courtGrade, paving);
    for (const u of [-3.38, 3.38]) {
      strip(mesh, u - 0.78, u + 0.78, foot, -0.13, courtGrade + 0.006, courtGrade + 0.006, 0x92989a);
    }
  });
  mesh.box(at, 0, courtGrade, lowSill.v / 2, lowSill.halfWidth * 2, lowSill.height, -lowSill.v, stone);
  strip(mesh, -0.8, 0.8, -1.26, -0.62, courtGrade + 0.071, courtGrade + 0.071, 0x485052);
  stair(mesh, tiers, leftAt, () => split);
  stair(mesh, steps, () => split, rightAt);
  for (const [u0, v0, u1, v1] of retainingEdges) {
    mesh.quad(at(u0, courtGrade, v0), at(u0, capHeight, v0), at(u1, capHeight, v1), at(u1, courtGrade, v1), stone);
    balustrade(mesh, u0, v0, u1, v1);
  }
  facade(mesh);

  mesh.batch("solid", origin);
  const width = Math.hypot(eastX - westX, eastZ - westZ);
  facadePanel(mesh, -width / 2, width / 2, 0, theologyBuilding.height, -0.04, 0x9a6455);
  const windows = [-8.7, -7.25, -5.8, -4.35, -2.9, -1.45, -0.35, 0.35, 1.45, 2.9, 4.35, 5.8, 7.25, 8.7];
  for (const u of windows) {
    const bottom = Math.abs(u) < 0.5 ? 3.42 : 12.45;
    facadePanel(mesh, u - 0.23, u + 0.23, bottom, 14.25, -0.07, 0xd3d1c7);
    facadePanel(mesh, u - 0.15, u + 0.15, bottom + 0.14, 14.13, -0.09, 0x507580);
    for (let y = 13.42; y > bottom + 0.14; y -= 1.51) {
      facadePanel(mesh, u - 0.15, u + 0.15, y, y + 0.074, -0.102, 0xd0dbd9);
    }
  }
  for (const side of [-1, 1]) {
    const u = side * (width / 2 - 0.6);
    facadePanel(mesh, u - 0.084, u + 0.084, 0.08, 14.25, -0.135, 0x474e4c);
  }
  facadePanel(mesh, -1.08, 1.08, 0.27, 2.67, -0.09, 0x3c5254);
  const porch = -0.73;
  mesh.box(at, 0, -0.80, porch, 3.75, 1.22, 1.28, stone);
  for (const u of [-1.72, -0.86, 0, 0.86, 1.72]) facadePanel(mesh, u - 0.024, u + 0.024, 0.42, 1.27, -1.35, rail);
  facadePanel(mesh, -1.77, 1.77, 1.23, 1.28, -1.35, rail);
  mesh.triangle(at(-2.0, 2.68, -0.99), at(0, 3.38, -0.99), at(2.0, 2.68, -0.99), stone);
  mesh.quad(at(-2.0, 2.68, -0.99), at(-2.0, 2.68, 0), at(0, 3.38, 0), at(0, 3.38, -0.99), stone);
  mesh.quad(at(0, 3.38, -0.99), at(0, 3.38, 0), at(2.0, 2.68, 0), at(2.0, 2.68, -0.99), stone);
}

export function isTheologySouthwestWall(a: WorldPoint, b: WorldPoint) {
  return a.x === westX && a.z === westZ && b.x === eastX && b.z === eastZ ||
    a.x === eastX && a.z === eastZ && b.x === westX && b.z === westZ;
}
