import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// June 2026 Kakao 1212021122 / 1108 / 1092. Fit the lower path to the
// east wall, the opposite bank to the roadside hedge. Runs and rises are
// estimates. Neither flight establishes onward access to the tennis court.
const east = frame(-11.89, 602.92, -Math.atan2(4.61, 12.21));
const world = frame(0, 0);
const science = { at: east, foot: 5, near: 13.4, far: 15.65, base: 0.048, count: 8, run: 0.36, rise: 0.15 };
const tennis = { at: world, foot: 7.65, near: 595.25, far: 597.53, base: 0.042, count: 12, run: 0.39, rise: 0.15 };
const stone = 0xa5a59b, turf = 0x92a269, shaded = 0x778858;
type Patch = { a: Vertex; b: Vertex; c: Vertex; color: number };
const patches: Patch[] = [];
function patch(a: Vertex, b: Vertex, c: Vertex, d: Vertex, color: number) {
  patches.push({ a, b, c, color }, { a, b: c, c: d, color });
}
function flat(at: Frame, left: number, right: number, near: number, far: number, y: number, color: number) {
  patch(at(left, y, near), at(left, y, far), at(right, y, far), at(right, y, near), color);
}
const head = (s: typeof tennis) => s.foot + s.count * s.run;
const crest = (s: typeof tennis) => s.base + s.count * s.rise;
for (const s of [science, tennis]) {
  for (let i = 0; i < s.count; i++) {
    const x = s.foot + s.run * i;
    flat(s.at, x, x + s.run, s.near, s.far, s.base + s.rise * (i + 1), stone);
  }
  flat(s.at, head(s), head(s) + 1.25, s.near, s.far, crest(s), stone);
}

const high = crest(science), wall = science.foot, rim = head(science) + 1.25;
const lower = science.base;
flat(east, -0.1, wall, -2.4, 23, lower, 0xb38b78);
for (const [front, back, y0, y1] of [
  [-2.4, 3, lower, high], [3, science.near, high, high], [science.near, science.far, high, high],
  [science.far, 19.3, high, high], [19.3, 23, high, lower],
]) {
  if (front !== science.near) {
    patch(east(wall, y0, front), east(wall, y1, back), east(rim, y1, back), east(rim, y0, front), turf);
  }
  patch(east(rim, y0, front), east(rim, y1, back), east(13.8, 0, back), east(13.8, 0, front), shaded);
}

// The hedge masks the foot of the rise. Drop the far edge back to the
// flat model datum before the court. No through path or gate is assumed.
const outer = head(tennis) + 1.25;
const slope = [
  [8.3, outer, 18, 597.53, crest(tennis)], [12.3, 18.9, 21.7, 603, 1.8],
  [13, 18.7, 21, 607, 1.65], [11.4, 16.8, 19, 614.4, 1.63],
  [8.4, 13.2, 15.5, 624.2, 1.31], [1.4, 6, 8, 634.2, 0],
];
for (let i = 1; i < slope.length; i++) {
  const [a, b, c, z, h] = slope[i - 1], [d, e, f, nz, nh] = slope[i];
  patch([a, 0, z], [d, 0, nz], [e, nh, nz], [b, h, z], i % 2 ? turf : shaded);
  patch([b, h, z], [e, nh, nz], [f, 0, nz], [c, 0, z], shaded);
}
patch([outer, crest(tennis), tennis.near], [outer, crest(tennis), tennis.far],
  [18, 0, tennis.far], [18, 0, tennis.near], shaded);

// Fenced verge beyond the greenhouse corner, clear of the parked cars.
patch([-30.7, 0, 657.1], [-30.7, 1.42, 663], [-15.1, 1.32, 659.1], [-15.1, 0, 651.6], turf);
patch([-30.7, 1.42, 663], [-30.7, 0, 667.8], [-15.1, 0, 665.2], [-15.1, 1.32, 659.1], shaded);

// Interpolate the actual triangles used for paving and both sloping verges.
// The vertical faces have no support; entering across them fails the step test.
export function scienceSlopeHeight(x: number, z: number) {
  if (x < -31 || x > 22 || z < 595 || z > 668) return;
  for (const { a, b, c } of patches) {
    const bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2];
    const dx = x - a[0], dz = z - a[2], det = bx * cz - cx * bz;
    const u = (dx * cz - dz * cx) / det, v = (dz * bx - dx * bz) / det;
    if (u >= -1e-7 && v >= -1e-7 && u + v <= 1.0000001) return a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
  }
}

const call = frame(-31.32, 657.64, -0.23);
const mirror = frame(8.14, 597.96, 0.88);
function rect(at: Frame, x0: number, x1: number, z0: number, z1: number) {
  return { points: [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([u, v]) => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  }) };
}
export const scienceSlopeFootprints = [
  rect(call, -0.14, 0.14, -0.10, 0.1), rect(mirror, -0.05, 0.05, -0.05, 0.05),
  ...[tennis.near, tennis.far].map(z => rect(world, tennis.foot, outer, z - 0.05, z + 0.05)),
  rect(east, wall, wall + 0.21, -1.3, science.near), rect(east, wall, wall + 0.21, science.far, 22.4),
];
export const greenhouseCallLabels: WorldLabel[] = Array.from("EMERGENCY", (text, i) => ({
  text, center: call(0, 1.61 - i * 0.134, -0.105), right: [Math.cos(-0.23), -Math.sin(-0.23)],
  width: 0.116, height: 0.111, color: "#e6f1ff",
}));

export function drawScienceSlopes(mesh: WorldMesh) {
  mesh.batch("ground", { x: -8, z: 620 });
  for (const { a, b, c, color } of patches) {
    if (color === 0xb38b78) {
      mesh.withPaving(pavingAlong("brick", { x: -11.89, z: 602.92 }, { x: -16.5, z: 615.13 }),
        () => mesh.triangle(a, b, c, color));
    } else mesh.triangle(a, b, c, color);
  }
  for (const { at, foot, near, far, base, rise, run, count } of [science, tennis]) {
    for (let i = 0; i < count; i++) {
      const x = foot + i * run, y = base + rise * i;
      mesh.quad(at(x, y, near), at(x, y + rise, near), at(x, y + rise, far), at(x, y, far), 0x676861);
      if (at === world) for (const z of [near, far]) {
        mesh.quad(at(x, 0, z), at(x, y + rise, z), at(x + run, y + rise, z), at(x + run, 0, z), 0x8b826e);
      }
    }
  }
  mesh.batch("solid", { x: -12, z: 615 });
  for (const [a, b, y, h] of [[-2.4, 3, lower, high], [3, science.near, high, high],
    [science.far, 19.3, high, high], [19.3, 23, high, lower]]) {
    mesh.quad(east(wall, lower, a), east(wall, y, a), east(wall, h, b), east(wall, lower, b), 0x95604c);
    for (let i = 1; i < 7; i++) {
      const y0 = lower + (y - lower) * i / 7, y1 = lower + (h - lower) * i / 7;
      mesh.quad(east(wall - 0.006, y0, a), east(wall - 0.006, y0 + 0.015, a),
        east(wall - 0.006, y1 + 0.015, b), east(wall - 0.006, y1, b), 0xc29981);
    }
    mesh.quad(east(wall - 0.04, y + 0.025, a), east(wall - 0.04, h + 0.025, b),
      east(wall + 0.23, h + 0.025, b), east(wall + 0.23, y + 0.025, a), stone);
  }
  for (const z of [science.near, science.far]) {
    mesh.quad(east(wall, lower, z), east(wall, high, z), east(head(science), high, z), east(head(science), lower, z), 0x91614d);
  }
  mesh.batch("solid", { x: 9, z: 597 });
  for (const z of [tennis.near, tennis.far]) {
    mesh.quad([head(tennis), 0, z], [head(tennis), crest(tennis), z], [outer, crest(tennis), z], [outer, 0, z], 0x8b826e);
    for (const i of [0, 4, 8, 12]) {
      mesh.box(world, tennis.foot + tennis.run * i, tennis.base + i * tennis.rise, z, 0.105, 1, 0.105, 0x735240);
    }
    for (const offset of [0.48, 1.01]) {
      const y = tennis.base + offset, top = crest(tennis) + offset;
      mesh.quad([tennis.foot, y, z], [tennis.foot, y + 0.09, z],
        [head(tennis), top + 0.09, z], [head(tennis), top, z], 0x704929);
    }
  }
  mesh.column(mirror(0, 0, 0), mirror(0, 1.8, 0), 0.045, 0.043, 0xc85428, 5, false);
  const rimPoint = (i: number, r: number) => mirror(Math.cos(i * Math.PI / 6) * r, 2 + Math.sin(i * Math.PI / 6) * r, 0);
  for (let i = 0; i < 12; i++) {
    mesh.quad(rimPoint(i, 0.43), rimPoint(i, 0.39), rimPoint(i + 1, 0.39), rimPoint(i + 1, 0.43), 0xe65c28);
    mesh.triangle(mirror(0, 2, -0.04), rimPoint(i, 0.39), rimPoint(i + 1, 0.39), i < 6 ? 0xb4c8ca : 0x6b7d70);
  }
  mesh.batch("solid", { x: -31.32, z: 657.64 });
  mesh.box(call, 0, 0, 0, 0.28, 2.32, 0.20, 0x205796);
  mesh.box(call, 0, 1.74, -0.07, 0.19, 0.28, 0.09, 0x36475c);
  mesh.box(call, 0, 2.32, 0, 0.30, 0.12, 0.22, 0x5795bd);
}
