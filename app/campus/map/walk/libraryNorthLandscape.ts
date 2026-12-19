import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// June 2026 Kakao views 1212021240, 1212021310 and 1212021306, and the
// 2025-10-28 Vantor image. The garden curb and memorial stone are already modeled.
// Align the new planting inside the existing curb without changing the road or bays.
const gardenYaw = -Math.atan2(18.7, 51.7);
const garden = frame(-122.5, 569.7, gardenYaw);
const gardenAnchor = { x: -97, z: 566 };

const spreadingTrees = [
  { x: -112.5, z: 563.0, trunk: 0.24, crown: 3.48, height: 5.65, lean: -0.52, open: false },
  { x: -103.6, z: 566.1, trunk: 0.24, crown: 3.59, height: 5.77, lean: 0.46, open: false },
  { x: -118.8, z: 583.2, trunk: 0.24, crown: 3.11, height: 6.72, lean: 0.25, open: true },
];

// The blue panels are on the grass beyond the accessible bays, facing the aisle.
const parkingSignYaw = Math.atan2(1, 0.36);
const signs = [{ x: -120.75, z: 578.12 }, { x: -115.91, z: 563.78 }];
const signRight: [number, number] = [Math.cos(parkingSignYaw), -Math.sin(parkingSignYaw)];
export const libraryNorthLandscapeLabels: WorldLabel[] = signs.map(anchor => {
  const at = frame(anchor.x, anchor.z, parkingSignYaw);
  return {
    text: "P", center: at(-0.155, 1.143, -0.035), groundAnchor: anchor, right: signRight,
    width: 0.198, height: 0.245, color: "#fffdf5",
  };
});

export const libraryNorthLandscapeFootprints = [
  ...spreadingTrees.map(({ x, z, trunk }) => ({ x, z, radius: trunk })),
  ...signs.map(({ x, z }) => ({ x, z, radius: 0.037 })),
].map(({ x, z, radius }) => ({ points: [
  { x: x - radius, z: z - radius }, { x: x + radius, z: z - radius },
  { x: x + radius, z: z + radius }, { x: x - radius, z: z + radius },
] }));

function foliage(mesh: WorldMesh, [x, y, z]: Vertex, width: number, depth: number, rise: number, color: number, phase: number, grounded = false) {
  const rim = (i: number): Vertex => {
    const angle = i * Math.PI / 3 + phase;
    const uneven = i % 3 === 1 ? 0.88 : 1;
    return [x + width * uneven * Math.cos(angle), y + (i % 2 ? -0.04 : 0.07) * rise,
      z + depth * uneven * Math.sin(angle)];
  };
  const top: Vertex = [x - 0.13 * width, y + rise, z + 0.12 * depth];
  const bottom: Vertex = [x, y - rise * 0.53, z];
  for (let i = 0; i < 6; i++) {
    const a = rim(i), b = rim(i + 1);
    mesh.triangle(a, top, b, color);
    if (!grounded) mesh.triangle(bottom, a, b, color, 0.82);
  }
}

function drawTrees(mesh: WorldMesh) {
  for (const tree of spreadingTrees) {
    const { x, z, trunk, crown, height, lean, open } = tree;
    const bark = open ? 0x7a7464 : 0x6b5844;
    const joint: Vertex = [x + lean * 0.46, 1.36, z - 0.14];
    mesh.batch("solid", tree);
    mesh.column([x, 0.026, z], joint, trunk, trunk * 0.83, bark, 4, false);
    mesh.column(joint, [x + lean - crown * 0.52, height * 0.66, z + crown * 0.22],
      trunk * 0.67, trunk * 0.17, bark, 3, false);
    mesh.column(joint, [x + lean + crown * 0.57, height * 0.72, z - crown * 0.37],
      trunk * 0.60, trunk * 0.15, bark, 3, false);
    const spread = open ? 0.7 : 0.92;
    const rise = open ? 1.87 : 1.03;
    foliage(mesh, [x + lean - crown * 0.54, height - rise - 0.17, z + 0.57],
      crown * spread, crown * 0.82, rise, open ? 0x688052 : 0x587b47, 0.38);
    foliage(mesh, [x + lean + crown * 0.59, height - rise, z - 0.58],
      crown * spread, crown * 0.81, rise, open ? 0x758a58 : 0x648548, 0.13);
  }
}

function drawHedge(mesh: WorldMesh) {
  // A clipped belt sits behind the lower row of mounds and the existing stone.
  const sections = [
    [15.1, -14.6, 1.04, 0.79], [20.7, -15.0, 1.21, 0.85], [27.2, -15.84, 1.32, 1.03],
    [34.8, -15.19, 1.22, 0.90], [40.8, -13.85, 1.16, 0.82],
  ].map(([u, v, h, w]) => [garden(u, 0.28, v - w * 0.67), garden(u, h, v - w),
    garden(u, h + 0.09, v + w), garden(u, 0.28, v + w * 0.68)]);
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1], b = sections[i];
    mesh.quad(a[1], a[0], b[0], b[1], 0x4e713b);
    mesh.quad(a[2], a[1], b[1], b[2], 0x738f48);
    mesh.quad(a[3], a[2], b[2], b[3], 0x547b3f);
  }
  const [first, last] = [sections[0], sections[sections.length - 1]];
  mesh.quad(first[0], first[1], first[2], first[3], 0x526f3e);
  mesh.quad(last[3], last[2], last[1], last[0], 0x526f3e);
}

function drawWheelchair(mesh: WorldMesh, at: Frame) {
  const ink = 0xf8fbf5;
  const mark = (x: number, y: number) => at(x, y, -0.038);
  const stroke = (x: number, y: number, endX: number, endY: number) => {
    const scale = 0.008 / Math.hypot(endX - x, endY - y);
    const dx = (endY - y) * scale, dy = (x - endX) * scale;
    mesh.quad(mark(x + dx, y + dy), mark(x - dx, y - dy),
      mark(endX - dx, endY - dy), mark(endX + dx, endY + dy), ink, 1.15);
  };
  const wheel = (angle: number) => [0.092 + 0.071 * Math.cos(angle), 1.114 + 0.071 * Math.sin(angle)] as const;
  for (let i = 0; i < 8; i++) {
    const angle = (0.63 + i * 0.151) * Math.PI;
    stroke(...wheel(angle), ...wheel(angle + 0.151 * Math.PI));
  }
  const head = (i: number) => mark(0.104 + 0.017 * Math.cos(i * Math.PI / 3), 1.256 + 0.017 * Math.sin(i * Math.PI / 3));
  for (let i = 1; i < 5; i++) mesh.triangle(head(0), head(i + 1), head(i), ink, 1.15);
  stroke(0.108, 1.228, 0.122, 1.145);
  stroke(0.117, 1.179, 0.175, 1.179);
  stroke(0.122, 1.145, 0.189, 1.145);
  stroke(0.189, 1.145, 0.223, 1.096);
  stroke(0.223, 1.096, 0.246, 1.108);
}

export function drawLibraryNorthLandscape(mesh: WorldMesh) {
  drawTrees(mesh);
  mesh.batch("solid", gardenAnchor);
  drawHedge(mesh);
  for (const [u, v, width, depth, height, color] of [
    [16.8, -8.08, 1.08, 1.32, 0.51, 0x4f7939], [22.1, -8.28, 1.46, 1.12, 0.63, 0x568242],
    [29.6, -10.76, 1.62, 0.96, 0.57, 0x5f8542], [34.5, -8.05, 1.68, 1.03, 0.66, 0x4a7439],
    [37.7, -9.18, 1.17, 1.27, 0.53, 0x527c39], [43.5, -9.12, 1.41, 1.42, 1.08, 0x5d8642],
  ]) foliage(mesh, garden(u, 0.18 * height, v), width, depth, height, color, u * 0.071, true);

  for (const { x, z } of signs) {
    mesh.batch("solid", { x, z });
    const at = frame(x, z, parkingSignYaw);
    mesh.column(at(0, 0.02, 0), at(0, 1.07, 0), 0.034, 0.026, 0x7e8476, 4, false);
    mesh.quad(at(-0.31, 0.92, -0.031), at(-0.31, 1.39, -0.031),
      at(0.31, 1.39, -0.031), at(0.31, 0.92, -0.031), 0xe3e9db);
    mesh.quad(at(-0.30, 0.982, -0.033), at(-0.30, 1.38, -0.033),
      at(0.30, 1.38, -0.033), at(0.30, 0.982, -0.033), 0x3284aa);
    drawWheelchair(mesh, at);
  }
}
