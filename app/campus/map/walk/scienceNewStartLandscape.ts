import type { WorldPoint } from "./campusWorld";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// June 2026 Kakao 1212020859/0864 show clipped planting on either side of
// the exterior driveway. Its raised north bed follows the existing stone wall.
// The October 2025 Vantor orthophoto resolves the two edges against the pavement.
const drivewayStart = { x: 79.9, z: 432.7 };
const driveway = frame(drivewayStart.x, drivewayStart.z, Math.atan2(31.3, 22.6));
const point = ([x, , z]: Vertex): WorldPoint => ({ x, z });
const scienceLamps = [
  { x: 80.60, z: 438.25, base: 0.145, height: 3.66, yaw: 0.32 },
  { ...point(driveway(-4.12, 0, 27.4)), base: 0.68, height: 3.22, yaw: 0.33 },
];

// The two June views show thick forked stems behind the path verge and
// daylight between the older conifers. Sampled crowns and trunk positions
// follow the photographed road edge and the aerial canopy shadows.
const broadleaf = [
  { x: 110.8, z: 367.7, height: 10.2, spread: 3.65, radius: 0.33, dx: -0.53, dz: 0.71 },
  { x: 113.0, z: 359.6, height: 10.8, spread: 3.75, radius: 0.37, dx: 0.30, dz: -0.57 },
  { x: 125.5, z: 365.7, height: 11.7, spread: 4.35, radius: 0.34, dx: -0.70, dz: -0.27 },
  { x: 134.6, z: 352.1, height: 9.2, spread: 3.35, radius: 0.29, dx: 0.72, dz: -0.31 },
  { x: 141.9, z: 369.6, height: 11.1, spread: 3.95, radius: 0.35, dx: -0.38, dz: 0.58 },
  // Layer the treeline beyond the parking lane in 1212020859/0864.
  { x: 122.4, z: 454.1, height: 10.4, spread: 5.6, radius: 0.35, dx: -0.84, dz: 0.32 },
  { x: 128.2, z: 461.6, height: 12.6, spread: 5.4, radius: 0.38, dx: -0.41, dz: 0.21 },
  { x: 133.3, z: 469.1, height: 10.5, spread: 5.7, radius: 0.34, dx: 0.25, dz: -0.53 },
  { x: 138.1, z: 479.5, height: 13.1, spread: 6.3, radius: 0.37, dx: -0.22, dz: 0.5 },
  { x: 143.2, z: 455.8, height: 14.3, spread: 6.2, radius: 0.35, dx: -0.6, dz: 0.31 },
  { x: 135.1, z: 449.5, height: 12.8, spread: 5.5, radius: 0.34, dx: 0.42, dz: 0.15 },
];
const understory = [
  [113.8, 354.0, 0.65, 0.99], [116.6, 356.3, 1.31, 0.79],
  [118.0, 359.8, 0.92, 1.22], [121.5, 362.9, 1.08, 1.45],
  [125.3, 361.0, 0.48, 1.03], [129.0, 364.5, 0.81, 1.31],
  [133.1, 366.7, 1.25, 1.52], [135.5, 365.0, 0.64, 0.93],
  [138.1, 369.1, 0.87, 1.36], [144.5, 370.0, 1.22, 1.58],
  [116.2, 345.0, 0.58, 0.88], [120.7, 347.2, 0.89, 1.25],
  [124.7, 347.1, 0.65, 1.08], [128.0, 350.1, 0.58, 1.15],
  [132.0, 347.2, 0.91, 1.29], [137.4, 353.0, 0.67, 1.26],
  [140.4, 354.2, 0.83, 1.13], [143.0, 357.0, 0.96, 1.27],
] as const;
const groundStones = [
  [114.2, 354.1, 0.42, 0.27], [117.8, 355.4, 0.59, 0.38],
  [122.1, 358.5, 0.46, 0.29], [123.9, 360.0, 0.53, 0.31],
  [124.7, 348.9, 0.57, 0.25], [129.2, 352.0, 0.51, 0.30],
] as const;

export const scienceNewStartLandscapeFixtures = [
  ...scienceLamps.map(({ x, z }) => ({ x, z, radius: 0.16 })),
  ...broadleaf.map(({ x, z, radius }) => ({ x, z, radius })),
];

function leafMass(mesh: WorldMesh, [x, y, z]: Vertex, width: number, depth: number,
  rise: number, color: number, phase: number, fall = 0) {
  const edges: Vertex[] = Array.from({ length: 6 }, (_, i) => {
    const a = phase + i * Math.PI / 3, scale = i % 2 ? 0.96 : 0.83;
    return [x + width * scale * Math.cos(a), y + (i % 3) * rise * 0.12, z + depth * scale * Math.sin(a)];
  });
  const top: Vertex = [x - width * 0.16, y + rise, z + depth * 0.09];
  const bottom: Vertex = [x + width * 0.12, y - fall, z - depth * 0.07];
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i], b = edges[(i + 1) % edges.length];
    mesh.triangle(a, top, b, color);
    if (fall) mesh.triangle(b, bottom, a, color, 0.84);
  }
}

function stone(mesh: WorldMesh, at: Vertex, width: number, height: number, i: number) {
  const color = [0x8f9083, 0x7d8078, 0xa49f90][i % 3];
  const [x, y, z] = at;
  leafMass(mesh, [x, y, z], width, width * 0.61, height, color, i * 0.87);
}

function globeLamp(mesh: WorldMesh, lamp: typeof scienceLamps[number]) {
  const { x, z, base, height, yaw } = lamp, at = frame(x, z, yaw);
  mesh.batch("solid", lamp);
  mesh.column(at(0, base, 0), at(0, base + 0.12, 0), 0.19, 0.14, 0x464946, 7);
  mesh.column(at(0, base + 0.12, 0), at(0, base + height, 0), 0.088, 0.054, 0x393d3b, 6, false);
  for (const direction of [-1, 1]) {
    const x = direction * 0.49;
    mesh.box(at, x * 0.5, base + height - 0.17, 0, 0.52, 0.052, 0.058, 0x3d423e);
    mesh.box(at, x, base + height - 0.25, 0, 0.050, 0.14, 0.057, 0x3d423e);
    mesh.column(at(x, base + height - 0.57, 0), at(x, base + height - 0.45, 0), 0.11, 0.19, 0xdfded0, 7, false);
    mesh.column(at(x, base + height - 0.45, 0), at(x, base + height - 0.25, 0), 0.19, 0.10, 0xe5e3d4, 7);
  }
}

function sciencePlanting(mesh: WorldMesh) {
  mesh.batch("solid", drivewayStart);
  mesh.quad(driveway(-3.16, 0.68, 4.0), driveway(-3.16, 0.68, 34.5),
    driveway(-5.60, 0.70, 34.5), driveway(-5.50, 0.68, 5.0), 0x7f8b55);
  mesh.quad(driveway(3.19, 0.12, 6.8), driveway(5.8, 0.19, 5.6),
    driveway(6.2, 0.32, 35.6), driveway(3.18, 0.22, 35.6), 0x86a35d);
  for (const [i, v] of [5.8, 8.2, 10.7, 13.2, 15.7, 18.1, 20.5, 23, 25.7, 28.3, 30.9, 33.2].entries()) {
    const x = i % 3 === 1 ? -4.13 : -4.65;
    leafMass(mesh, driveway(x, 0.79, v), 0.86, 1.38, i % 3 === 1 ? 0.47 : 0.36, i % 2 ? 0x648041 : 0x779750, 0.36 * i);
    leafMass(mesh, driveway(3.93, 0.26, v + 0.25), i % 4 === 0 ? 1.15 : 0.66, 1.32,
      i % 4 === 0 ? 0.82 : 0.38, i % 2 ? 0x5c793f : 0x6b8c49, 0.51 * i);
  }
  for (const [i, v] of [7.0, 11.7, 17.5, 22.7, 29.5].entries()) {
    const u = i % 2 ? -4.75 : -4.38, trunk = driveway(u, 0.72, v);
    mesh.column(trunk, driveway(u + 0.09, 2.05, v - 0.18), 0.075, 0.032, 0x665744, 5, false);
    leafMass(mesh, driveway(u + 0.16, 1.82, v), 1.03, 1.30, 0.60, 0x4f6d44, i * 0.57, 0.38);
    leafMass(mesh, driveway(u - 0.20, 1.65, v + 0.43), 0.78, 0.93, 0.44, 0x687f47, i * 0.71, 0.29);
  }
  for (const lamp of scienceLamps) globeLamp(mesh, lamp);
}

function newStartPlanting(mesh: WorldMesh) {
  for (const [i, [x, z, height, width]] of understory.entries()) {
    mesh.batch("solid", { x, z });
    leafMass(mesh, [x, 0.13, z], width, width * 0.83, height, [0x587446, 0x6f8a4c, 0x4c6941][i % 3], i * 0.53);
    if (i % 3 === 1) leafMass(mesh, [x + 0.44, 0.28, z + 0.37], width * 0.59, width * 0.61,
      height * 0.57, 0x66824b, i * 0.91);
  }
  for (const [i, [x, z, width, height]] of groundStones.entries()) {
    mesh.batch("solid", { x, z });
    stone(mesh, [x, 0.04, z], width, height, i);
  }
  for (const [i, tree] of broadleaf.entries()) {
    const { x, z, height, spread, radius, dx, dz } = tree;
    mesh.batch("solid", tree);
    const fork: Vertex = [x + dx * 0.37, height * 0.48, z + dz * 0.38];
    const tip: Vertex = [x + dx, height * 0.83, z + dz];
    mesh.column([x, 0, z], fork, radius, radius * 0.65, 0x746651, 6, false);
    mesh.column(fork, tip, radius * 0.65, radius * 0.22, 0x6c604d, 5, false);
    for (const [j, side] of [-1, 1].entries()) {
      const crown: Vertex = [x + dx + side * spread * 0.63, height * (0.66 + j * 0.052), z + dz - side * 0.72];
      mesh.column(fork, crown, radius * 0.50, radius * 0.18, 0x6f6551, 4, false);
      leafMass(mesh, crown, spread * 0.74, spread * 0.70, height * 0.18,
        [0x567247, 0x6a864e, 0x577b52][(i + j) % 3], i + j * 0.70, height * 0.065);
    }
    leafMass(mesh, tip, spread * 0.85, spread * 0.77, height * 0.17, i % 2 ? 0x637e4d : 0x55774d, i * 0.83, height * 0.07);
  }
}

export function drawScienceNewStartLandscape(mesh: WorldMesh) {
  sciencePlanting(mesh);
  newStartPlanting(mesh);
}
