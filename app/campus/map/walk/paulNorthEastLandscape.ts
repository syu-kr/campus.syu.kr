import type { WorldPoint } from "./campusWorld";
import { paulEastApproach } from "./paulEastPath";
import { paulNorthFrame } from "./paulNorthEntrance";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

const point = ([x, , z]: Vertex) => ({ x, z });
const east = paulEastApproach.at;

// The eastward entrance path splits the lawn. Naver February/October 2026
// and Kakao 1212020888 show the twin ropes bent around the south turf corner.
const ropePosts = [
  point(east(2.55, 0, 35)), point(east(2.65, 0, 38.2)),
  { x: 38.67, z: 480.18 },
];
const benches = [{ x: 12.15, z: 476.6, yaw: -1.14 }, { x: 16.65, z: 491.45, yaw: -1.52 }];
const stones = [{ x: 21.3, z: 491.6, size: 0.96 }, { x: 8.6, z: 491.0, size: 0.62 }];
const limitSign = point(east(-2.80, 0, 38.5));
const signYaw = 2.81, sign = frame(limitSign.x, limitSign.z, signYaw);

export const paulNorthEastLandscapeLabels: WorldLabel[] = [{
  text: "20", center: sign(0, 1.88, -0.039), groundAnchor: limitSign,
  right: [Math.cos(signYaw), -Math.sin(signYaw)], width: 0.34, height: 0.24, color: "#242321",
}];

// Canopy offsets come from the October 2025 orthophoto and 1212020888/0911.
// Trunk positions, branch heights and crown diameters are photo fits.
type Tree = WorldPoint & { height: number; radius: number; width: number; lean: number; color: number; form: "upright" | "spreading" | "evergreen" };
const trees: Tree[] = [
  { x: 9.9, z: 473.8, height: 8.6, radius: 0.23, width: 2.78, lean: -0.21, color: 0x41614b, form: "evergreen" },
  { x: 14.1, z: 479.1, height: 5.6, radius: 0.19, width: 3.08, lean: 0.77, color: 0x6c8745, form: "spreading" },
  { x: 5.1, z: 486.8, height: 10.2, radius: 0.28, width: 2.70, lean: -0.32, color: 0x466644, form: "upright" },
  { x: 17.8, z: 487.7, height: 12.3, radius: 0.29, width: 3.34, lean: 0.98, color: 0x78964b, form: "upright" },
  { x: 20.6, z: 493.7, height: 4.9, radius: 0.17, width: 2.55, lean: 0.75, color: 0x70634d, form: "spreading" },
];
const shrubs = [
  { x: 3.10, z: 489.15, width: 1.33, height: 1.57 },
  { x: 7.0, z: 493.0, width: 1.56, height: 1.4 },
  { x: 19.4, z: 481.2, width: 1.56, height: 0.66 },
  { x: 27.0, z: 489.55, width: 1.38, height: 0.74 },
];

function rectangle(at: Frame, left: number, right: number, front: number, back: number) {
  return { points: [point(at(left, 0, front)), point(at(left, 0, back)), point(at(right, 0, back)), point(at(right, 0, front))] };
}

export const paulNorthEastLandscapeFootprints = [
  ...trees.map(({ x, z, radius }) => rectangle(frame(x, z), -radius, radius, -radius, radius)),
  ...benches.map(({ x, z, yaw }) => rectangle(frame(x, z, yaw), -0.94, 0.94, -0.30, 0.30)),
  rectangle(sign, -0.045, 0.045, -0.045, 0.045),
  ...ropePosts.slice(1).map((b, i) => {
    const a = ropePosts[i];
    const run = Math.hypot(b.x - a.x, b.z - a.z);
    return rectangle(frame(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z)), -0.055, 0.055, -0.055, run + 0.055);
  }),
];

function crown(mesh: WorldMesh, at: Frame, x: number, y: number, z: number,
  width: number, depth: number, top: number, bottom: number, color: number, phase: number, sides = 5) {
  const shoulder = (i: number) => {
    const a = phase + i * Math.PI * 2 / sides;
    const radius = i % 3 === 1 ? 0.87 : 1;
    return at(x + width * Math.cos(a) * radius, y + top * 0.12 * Math.sin(i * 1.8), z + depth * Math.sin(a) * radius);
  };
  const upper = at(x + width * 0.12, y + top, z - depth * 0.10);
  for (let i = 0; i < sides; i++) {
    const a = shoulder(i), b = shoulder(i + 1);
    mesh.triangle(a, upper, b, color);
    if (bottom > 0) mesh.triangle(b, at(x, y - bottom, z), a, color, 0.83);
  }
}

function drawTrees(mesh: WorldMesh) {
  for (const tree of trees) {
    const { x, z, height, radius, width, lean, color, form } = tree;
    const at = frame(x, z), knot = at(lean * 0.53, height * 0.52, -0.18);
    mesh.batch("solid", tree);
    mesh.column(at(0, 0, 0), knot, radius, radius * 0.64, 0x756755, 3, false);
    mesh.column(knot, at(lean, height * 0.80, 0.15), radius * 0.64, 0.041, 0x756755, 3, false);
    if (form === "evergreen") {
      for (const [scale, level, top] of [[1, 0.45, 0.24], [0.72, 0.62, 0.22], [0.44, 0.78, 0.22]]) {
        crown(mesh, at, lean, height * level, 0, width * scale, width * scale, height * top, 0.39, color, level, 5);
      }
    } else {
      const upright = form === "upright";
      const lobes = upright ? [[-0.56, 0.71, 0.53, 0.73], [0.59, 0.76, -0.42, 0.68], [0.06, 0.86, 0.06, 0.72]] :
        [[-0.53, 0.73, -0.08, 0.79], [0.51, 0.83, 0.31, 0.77]];
      for (const [side, level, depth, scale] of lobes) {
        crown(mesh, at, lean + width * side, height * level, width * depth, width * scale,
          width * scale * 0.75, height * (upright ? 0.17 : 0.12), height * 0.11, color, side, 4);
      }
    }
  }
}

function drawRopes(mesh: WorldMesh) {
  mesh.batch("solid", ropePosts[0]);
  for (const { x, z } of ropePosts) mesh.column([x, 0, z], [x, 0.59, z], 0.067, 0.055, 0x9a9681, 3);
  for (let i = 1; i < ropePosts.length; i++) {
    const a = ropePosts[i - 1], b = ropePosts[i];
    const rope = (t: number, y: number): Vertex => [a.x + (b.x - a.x) * t, y - 0.052 * 4 * t * (1 - t), a.z + (b.z - a.z) * t];
    for (const y of [0.27, 0.53]) for (const t of [0, 0.5]) {
      mesh.quad(rope(t, y), rope(t, y + 0.018), rope(t + 0.5, y + 0.018), rope(t + 0.5, y), 0xc8c2a8);
    }
  }
}

function drawLimitSign(mesh: WorldMesh) {
  mesh.batch("solid", limitSign);
  mesh.column(sign(0, 0, 0), sign(0, 1.66, 0), 0.042, 0.039, 0xa3a49c, 3);
  for (const [radius, depth, color] of [[0.30, 0.027, 0xa6aaa3], [0.30, -0.027, 0xaa4243], [0.244, -0.031, 0xf1eee5]]) {
    const rim = (i: number) => sign(radius * Math.cos(i * Math.PI / 5), 1.88 + radius * Math.sin(i * Math.PI / 5), depth);
    for (let i = 1; i < 9; i++) {
      if (depth < 0) mesh.triangle(rim(0), rim(i + 1), rim(i), color);
      else mesh.triangle(rim(0), rim(i), rim(i + 1), color);
    }
  }
}

export function drawPaulNorthEastLandscape(mesh: WorldMesh) {
  drawTrees(mesh);
  mesh.batch("solid", shrubs[0]);
  for (const { x, z, width, height } of shrubs) {
    const at = frame(x, z);
    crown(mesh, at, 0, height * 0.32, 0, width, width * 0.82, height * 0.68, height * 0.30, 0x607b46, x, 4);
  }
  for (const { x, z, size } of stones) {
    crown(mesh, frame(x, z), 0, 0.035, 0, size, size * 0.67, size * 0.37, 0, 0x98988c, x);
  }
  // The low north-wall groundcover ends before the court and ramp opening.
  const bed = (u: number, y: number, v: number) => paulNorthFrame(u, 0.132 + y, v);
  for (const [a, b] of [[-24.2, -17.2], [-17.2, -10.3], [-10.3, -4.5]]) {
    mesh.quad(bed(a, 0.03, -8.04), bed(a + 0.2, 0.14, -6.66), bed(b - 0.1, 0.15, -6.60), bed(b, 0.04, -8.02), 0x789350);
  }
  for (const { x, z, yaw } of benches) {
    const at = frame(x, z, yaw);
    mesh.batch("solid", { x, z });
    const seat = 0x916d4c, frameColor = 0x4f5049;
    mesh.quad(at(-0.91, 0.43, -0.26), at(-0.91, 0.43, 0.23), at(0.91, 0.43, 0.23), at(0.91, 0.43, -0.26), seat);
    mesh.quad(at(-0.91, 0.38, -0.26), at(-0.91, 0.43, -0.26), at(0.91, 0.43, -0.26), at(0.91, 0.38, -0.26), seat);
    mesh.quad(at(-0.91, 0.52, 0.22), at(-0.91, 0.85, 0.29), at(0.91, 0.85, 0.29), at(0.91, 0.52, 0.22), seat);
    for (const u of [-0.67, 0.67]) {
      mesh.quad(at(u, 0.02, -0.19), at(u, 0.43, -0.24), at(u, 0.43, 0.24), at(u, 0.02, 0.19), frameColor);
    }
  }
  drawRopes(mesh);
  drawLimitSign(mesh);
}
