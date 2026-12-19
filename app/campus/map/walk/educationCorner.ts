import { drawShadeTree, roundedCrown } from "./eastPlanting";
import { frame, type WorldMesh } from "./worldMesh";

// 1212020880 at 316°, 337° and 340°: two separate signs on the planted
// edge, in front of the pale fence. The smaller lettering is illegible.
const yaw = Math.atan2(-0.6, 0.8);
const edge = frame(54.1, 479.12, yaw);
const point = (u: number, v: number) => {
  const [x, , z] = edge(u, 0, v);
  return { x, z };
};
const signs = point(1.09, 4.35);
const at = frame(signs.x, signs.z, -0.31);
const fence = 4.9;
const bed = [point(0.12, 0.27), point(0.12, 14.58), point(fence, 14.58), point(fence, 0.27)];
export const educationCornerBed = { points: bed };

export function drawEducationCorner(mesh: WorldMesh) {
  mesh.batch("solid", signs);
  mesh.floor(bed, 0.22, 0x847a4d);
  mesh.box(edge, 2.52, 0, 0.29, 4.8, 0.34, 0.16, 0xccc4b2);
  for (let i = 0; i < 16; i++) {
    const v = 0.7 + i * 0.89;
    mesh.column(edge(0.57, 0, v), edge(0.51, 0.42 + 0.13 * Math.sin(i * 3.4), v),
      0.53, 0.38, i % 3 ? 0x9e9d8b : 0x84847b, 5);
    roundedCrown(mesh, edge, [1.91, 0.55, v], 0.83, 0.54, 0.65, v, true);
  }
  for (const [v, h, lean] of [[4.46, 8.4, 0.35], [9.23, 9.2, -0.62], [13.44, 8.1, -0.43]]) {
    const { x, z } = point(3.48, v);
    drawShadeTree(mesh, frame(x, z, yaw), h, 3.66, lean);
  }
  mesh.box(edge, 2.5, 0, 14.58, 4.76, 0.26, 0.08, 0xa5a596);
  mesh.box(edge, fence, 0, 7.43, 0.08, 0.26, 14.31, 0xa5a596);
  for (const y of [0.46, 1.39]) mesh.box(edge, fence, y, 7.43, 0.08, 0.07, 14.31, 0xe8e9e1);
  for (let v = 0.27; v <= 14.58; v += 0.19) {
    mesh.quad(edge(fence - 0.05, 0.26, v), edge(fence - 0.05, 1.57, v),
      edge(fence - 0.05, 1.57, v + 0.093), edge(fence - 0.05, 0.26, v + 0.093), 0xf6f5e9);
  }
  const white = 0xfafaf5;
  for (const u of [0, -0.69]) mesh.column(at(u, 0, 0), at(u, u ? 2.81 : 2.41, 0), 0.047, 0.04, 0xa3aaa8, 6);
  mesh.box(at, -0.69, 2.63, -0.07, 1.18, 0.43, 0.065, 0x212b35);
  mesh.quad(at(-1.04, 2.815, -0.11), at(-1.04, 2.875, -0.11), at(-0.41, 2.875, -0.11), at(-0.41, 2.815, -0.11), white);
  mesh.triangle(at(-0.32, 2.845, -0.11), at(-0.46, 2.98, -0.11), at(-0.46, 2.71, -0.11), white);
  for (const [r, depth, color] of [[0.36, -0.053, white], [0.329, -0.063, 0x1966cf]]) {
    const rim = (i: number) => at(r * Math.cos(i * Math.PI / 9), 2.15 + r * Math.sin(i * Math.PI / 9), depth);
    for (let i = 0; i < 18; i++) mesh.triangle(at(0, 2.15, depth), rim(i + 1), rim(i), color);
  }
  const arrow = (u: number, y: number) => at(u, y, -0.078);
  mesh.quad(arrow(-0.133, 1.96), arrow(-0.133, 2.251), arrow(-0.067, 2.251), arrow(-0.067, 1.96), white);
  mesh.quad(arrow(-0.13, 2.185), arrow(-0.13, 2.251), arrow(0.10, 2.251), arrow(0.10, 2.185), white);
  mesh.triangle(arrow(0.221, 2.218), arrow(0.067, 2.09), arrow(0.067, 2.346), white);
}
