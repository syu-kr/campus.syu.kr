import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// University VR 34, the university's 2021 signed exterior photograph, and
// June 2026 Kakao 1212020822 register the west door with OSM way 1535572127.
// The university's Newstart Hall residence page shows the same door and its
// permanent News Start Research Building stone beside the tactile paving.
// The grass-grid approach meets the road opposite the school sports fence.
// VWorld D010, matched to BLCM 11350-100198611 by date and both areas.
// Keep the 3-floor roof plane (LoD4 61.2 minus west path 49.5) separate
// from the registered height, used to estimate the top of the 34.52 m² room.
export const newStartRoofHeight = 11.7;
export const newStartBuilding = {
  id: 1535572127, height: 15.2,
  points: [
    { x: 157.62, z: 378.09 }, { x: 166.28, z: 348.14 },
    { x: 172.92, z: 350.07 }, { x: 174.63, z: 344.19 },
    { x: 184.11, z: 346.95 }, { x: 175.13, z: 377.99 },
    { x: 168.62, z: 376.10 }, { x: 167.38, z: 380.37 },
  ],
};
const [{ x: nx, z: nz }, { x: sx, z: sz }] = newStartBuilding.points;
const doorZ = 367.5;
const origin = { x: sx + (nx - sx) * (doorZ - sz) / (nz - sz), z: doorZ };
const yaw = Math.atan2(nz - sz, sx - nx);
const at = frame(origin.x, origin.z, yaw);
const point = ([x, , z]: Vertex): WorldPoint => ({ x, z });
const westStart = -Math.hypot(nx - origin.x, nz - origin.z);
const westEnd = Math.hypot(sx - origin.x, sz - origin.z);
const door = point(at(0, 0, -0.65));
const road = { x: 112.45, z: 348.2 };
const approach = [road, { x: 116.85, z: 350.2 }, { x: 122.0, z: 353.6 },
  { x: 133.6, z: 358.4 }, { x: 146.0, z: 363.1 }, point(at(0, 0, -3.0)), door];
export const newStartEntrance = {
  start: { ...road, yaw: Math.atan2(door.x - road.x, door.z - road.z), pitch: -0.07 }, door, approach,
};

const trailStations = [
  { ...road, y: 0.032, half: 1.86 },
  { ...approach[1], y: 0.043, half: 2.05 },
  { ...approach[2], y: 0.045, half: 2.13 },
  { ...approach[3], y: 0.047, half: 1.91 },
  { ...approach[4], y: 0.052, half: 1.77 },
  { ...approach[5], y: 0.058, half: 1.90 },
  { ...point(at(0, 0, -1.1)), y: 0.15, half: 2.1 },
  { ...point(at(0, 0, 0)), y: 0.15, half: 2.1 },
];

const stations = trailStations.map((p, i) => {
  const a = trailStations[Math.max(0, i - 1)], b = trailStations[Math.min(i + 1, trailStations.length - 1)];
  return { ...p, sample: frame(p.x, p.z, Math.atan2(b.x - a.x, b.z - a.z)) };
});
const strips = stations.slice(1).map((b, i) => {
  const a = stations[i];
  const outline = [a.sample(-a.half, 0, 0), b.sample(-b.half, 0, 0), b.sample(b.half, 0, 0), a.sample(a.half, 0, 0)].map(point);
  return { a, b, outline };
});

// South roadside strip in 1212020805/0785. The grid stops short of the
// wooded west approach. Stall spacing and post positions are estimates.
const frontage = frame(127.5, 332.7, -Math.atan2(6.9, 79.9));
const frontageBand = (left: number, right: number, near: number, far: number) =>
  [frontage(left, 0, near), frontage(left, 0, far), frontage(right, 0, far), frontage(right, 0, near)].map(point);
const ochre = frontageBand(10.2, 50.2, 2.78, 4.68);
const grid = frontageBand(12.2, 42.2, 4.68, 9.68);
const southPosts = [34, 35.9, 37.8, 39.7, 41.6, 43.5, 45.4].map(u => point(frontage(u, 0, 2.97)));

export function newStartEntranceHeight(x: number, z: number) {
  if (x >= 136 && x <= 178 && z >= 335 && z <= 347 && (insideRing(x, z, ochre) || insideRing(x, z, grid))) return 0.045;
  if (x < 111 || x > 162 || z < 346 || z > 371) return undefined;
  for (const { a, b, outline } of strips) {
    if (!insideRing(x, z, outline)) continue;
    const dx = b.x - a.x, dz = b.z - a.z;
    const progress = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    return a.y + (b.y - a.y) * progress;
  }
}

const bollardFrame = stations[1].sample;
const bollards = [-1.63, 1.63].map(u => point(bollardFrame(u, 0, -0.2)));
const marker = point(at(3.67, 0, -1.15));
const markerAt = frame(marker.x, marker.z, yaw);
const fixedObjects = [...bollards, ...southPosts, marker].map(item => {
  const { x, z } = item;
  const radius = item === marker ? 0.62 : 0.055;
  return { points: [
    { x: x - radius, z: z - radius }, { x: x + radius, z: z - radius },
    { x: x + radius, z: z + radius }, { x: x - radius, z: z + radius },
  ] };
});

// The glass and jambs project beyond the surveyed wall. Stop the camera at
// their outer face so the near plane cannot cut through to the masonry.
export const newStartEntranceFootprints = [...fixedObjects, { points: [
  point(at(westStart, 0, -0.132)), point(at(-2.16, 0, -0.132)), point(at(-2.16, 0, -0.234)),
  point(at(2.16, 0, -0.234)), point(at(2.16, 0, -0.132)), point(at(westEnd, 0, -0.132)),
  point(at(westEnd, 0, 0)), point(at(westStart, 0, 0)),
] }];

export const newStartEntranceTrees = [
  { x: 120.7, z: 357.5, height: 10, radius: 0.22, pine: true },
  { x: 127.4, z: 361.8, height: 13, radius: 0.28, pine: true },
  { x: 131.7, z: 351.2, height: 13, radius: 0.31, pine: true },
  { x: 140.2, z: 357.0, height: 10, radius: 0.21, pine: true },
  { x: 148.7, z: 371.55, height: 11, radius: 0.24, pine: true },
  { x: 152.7, z: 362.0, height: 9, radius: 0.19, pine: true },
];

const labelRight: [number, number] = [Math.cos(yaw), -Math.sin(yaw)];
export const newStartEntranceLabels: WorldLabel[] = [
  { text: "뉴스타트교육관", center: at(0, 3.01, -0.24), groundAnchor: origin,
    right: labelRight, width: 5.1, height: 0.48, color: "#e4cf81" },
  { text: "뉴스타트연구동", center: markerAt(0, 0.60, -0.34), groundAnchor: marker,
    right: labelRight, width: 1.12, height: 0.18, color: "#302b25", font: "serif" },
];

function markerStone(mesh: WorldMesh) {
  mesh.box(markerAt, 0, 0.03, 0, 1.30, 0.18, 0.60, 0x9c9b8e);
  const profile = [[-0.65, 0.37], [-0.62, 0.68], [-0.39, 0.96], [0.29, 0.89],
    [0.57, 0.79], [0.72, 0.55], [0.63, 0.34], [0.37, 0.24], [-0.39, 0.24]];
  for (let i = 0; i < profile.length; i++) {
    const [ax, ay] = profile[i], [bx, by] = profile[(i + 1) % profile.length];
    mesh.triangle(markerAt(0, 0.60, -0.333), markerAt(ax, ay, -0.26), markerAt(bx, by, -0.26), 0xb9b5a6);
    mesh.quad(markerAt(ax, ay, -0.26), markerAt(ax * 0.88, ay, 0.25), markerAt(bx * 0.88, by, 0.25),
      markerAt(bx, by, -0.26), 0xaaa797);
    mesh.triangle(markerAt(0, 0.60, 0.27), markerAt(bx * 0.88, by, 0.25), markerAt(ax * 0.88, ay, 0.25), 0xa6a293);
  }
}

function westFacade(mesh: WorldMesh) {
  const left = westStart, right = westEnd;
  const surface = (a: number, b: number, lo: number, hi: number, v: number, color: number) =>
    mesh.quad(at(a, lo, v), at(a, hi, v), at(b, hi, v), at(b, lo, v), color);
  surface(left, right, 0, 3.23, -0.132, 0x704e43);
  surface(left, right, 3.23, 6.0, -0.132, 0xb8bab3);
  surface(left, right, 6.0, newStartRoofHeight, -0.132, 0xad7853);
  surface(left + 0.8, right - 0.58, 7.54, 10.39, -0.152, 0xa6b1ae);
  surface(left, left + 0.72, 6.0, 10.45, -0.17, 0xb28d4d);
  for (let u = left + 1.0; u < right - 1.4; u += 1.86) {
    surface(u, u + 0.65, 7.59, 10.33, -0.175, 0x698789);
    surface(u, u + 0.65, 8.48, 8.57, -0.185, 0xb0bcb5);
  }
  for (let u = left + 1.0; u < right - 2.9; u += 4.35) {
    surface(u, u + 3.38, 3.35, 5.89, -0.16, 0x678689);
    surface(u, u + 3.38, 4.1, 4.16, -0.184, 0xb4bdb4);
    for (let i = 1; i <= 3; i++) surface(u + i * 0.83, u + i * 0.83 + 0.056, 3.35, 5.89, -0.186, 0xafbbb2);
  }
  for (const u of [left + 0.58, -6.15, 3.28, 8.25, 13.18, 17.89]) {
    surface(u, Math.min(u + 3.45, right - 0.28), 0.25, 2.52, -0.163, 0x557171);
  }
  surface(-2.16, 2.16, 0.15, 2.65, -0.205, 0xa9b4a8);
  surface(-2.07, 2.07, 0.18, 2.47, -0.221, 0x334e4e);
  for (const u of [-1.28, 0, 1.28]) surface(u - 0.027, u + 0.027, 0.18, 2.47, -0.234, 0xaebbb0);
  mesh.box(at, 0, 2.47, -0.36, 4.55, 0.15, 0.58, 0xbfb7a5);
  mesh.box(at, -0.1, 0.153, -0.56, 3.88, 0.009, 0.21, 0xc9ac67);
  for (const u of [-1.27, 0.93]) mesh.box(at, u, 0.153, -0.79, 0.25, 0.009, 0.55, 0xc9ac67);
}

function flatRoof(mesh: WorldMesh) {
  const height = newStartRoofHeight;
  const { points } = newStartBuilding;
  for (let i = 0; i < points.length; i++) {
    const { x: ax, z: az } = points[i], { x: bx, z: bz } = points[(i + 1) % points.length];
    const edge = frame((ax + bx) / 2, (az + bz) / 2, Math.atan2(bx - ax, bz - az));
    mesh.box(edge, 0, height, 0, 0.20, 0.23, Math.hypot(bx - ax, bz - az) + 0.12, 0xc7c6b9);
  }
  mesh.box(at, 0.55, height, 12.5, 6.2, newStartBuilding.height - height, 5.57, 0x949891);
}

function southParking(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("brick", ochre[0], ochre[1]), () => mesh.floor(ochre, 0.045, 0xc59e69));
  mesh.withPaving(pavingAlong("gravel", grid[0]), () => mesh.floor(grid, 0.045, 0x829063));
  for (let i = 0; i <= 60; i++) {
    const u = 12.2 + i * 0.5;
    mesh.floor(frontageBand(u - 0.04, u + 0.04, 4.68, 9.68), 0.05, i % 5 ? 0xadae97 : 0xe0ddcc);
  }
  for (let i = 0; i <= 10; i++) {
    const v = 4.68 + i * 0.5;
    mesh.floor(frontageBand(12.2, 42.2, v - 0.04, v + 0.04), 0.049, 0xadae97);
  }
  mesh.batch("solid", southPosts[0]);
  for (const { x, z } of southPosts) {
    mesh.column([x, 0.04, z], [x, 0.68, z], 0.084, 0.058, 0xbc6034, 4);
    mesh.column([x, 0.47, z], [x, 0.55, z], 0.071, 0.069, 0xddd9c1, 4, false);
  }
}

export function drawNewStartEntrance(mesh: WorldMesh) {
  southParking(mesh);
  mesh.batch("ground");
  for (const { a, b } of strips) {
    const landing = b === stations.at(-1);
    mesh.withPaving(pavingAlong(landing ? "slab" : "concrete", a, b), () =>
      mesh.quad(a.sample(-a.half, a.y, 0), b.sample(-b.half, b.y, 0), b.sample(b.half, b.y, 0),
        a.sample(a.half, a.y, 0), landing ? 0xc6beaa : 0xb8a179));
    if (landing) continue;
    const cells = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.44);
    const mix = (u: number, t: number): Vertex => {
      const p = a.sample(u * a.half, a.y + 0.006, 0), q = b.sample(u * b.half, b.y + 0.006, 0);
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    };
    for (let i = 0; i < cells; i++) {
      const t = i / cells, next = t + 0.032 / cells;
      mesh.quad(mix(-1, t), mix(-1, next), mix(1, next), mix(1, t), 0xc3ae83);
    }
    for (let i = -7; i <= 7; i++) {
      const u = i * 0.125;
      mesh.quad(mix(u, 0), mix(u, 1), mix(u + 0.004, 1), mix(u + 0.004, 0), 0xbda67c);
    }
  }
  mesh.batch("solid", origin);
  westFacade(mesh);
  flatRoof(mesh);
  markerStone(mesh);
  for (const { x, z } of bollards) {
    mesh.column([x, 0.035, z], [x, 0.83, z], 0.055, 0.052, 0xb5b0a2, 7);
    mesh.column([x, 0.75, z], [x, 0.81, z], 0.057, 0.055, 0xaf5e43, 7);
  }
}
