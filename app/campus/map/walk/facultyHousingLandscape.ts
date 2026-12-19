import type { WorldPoint } from "./campusWorld";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

const point = (x: number, z: number): WorldPoint => ({ x, z });

// Kakao June 2026 (1212020455 / 1212020464) and the 2025 orthophoto show
// the gray branch wrapping a rounded planted island at the brick forecourt.
const island = [point(-494.85, 420.75), point(-493.20, 419.55), point(-490.55, 418.85),
  point(-487.60, 418.66), point(-485.37, 419.00), point(-484.00, 419.78),
  point(-483.76, 421.00), point(-484.60, 422.25), point(-487.90, 423.05),
  point(-491.90, 423.00), point(-494.30, 422.20)];
const islandCenter = point(-489.35, 421.0);
const pine = point(-485.85, 420.94);
const broadleaf = [
  { x: -490.7, z: 423.04, height: 10.9, spread: 3.94, radius: 0.27, lean: -0.66 },
  { x: -466.7, z: 412.12, height: 12.0, spread: 4.28, radius: 0.34, lean: 0.58 },
  { x: -458.7, z: 413.23, height: 10.8, spread: 3.76, radius: 0.26, lean: -0.46 },
];

// Only the green welded-wire verge boundary that appears in both views.
const verge = [point(-470.74, 414.12), point(-468.15, 413.78), point(-465.53, 413.50),
  point(-462.90, 413.61), point(-460.32, 413.99), point(-457.82, 414.66), point(-456.04, 415.45)];
const vergeSegments = verge.slice(1).map((end, i) => {
  const start = verge[i];
  const direction = Math.atan2(end.x - start.x, end.z - start.z);
  return { at: frame(start.x, start.z, direction), length: Math.hypot(end.x - start.x, end.z - start.z) };
});

export const facultyHousingLandscapeFootprints = [{ points: island }, ...vergeSegments.map(({ at, length }) => ({
  points: [[-0.037, 0], [0.037, 0], [0.037, length], [-0.037, length]].map(([u, v]) => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  }),
}))];
export const facultyHousingLandscapeTrunks = broadleaf.map(({ x, z, radius }) => ({ x, z, radius }));

function crown(mesh: WorldMesh, center: Vertex, spread: number, depth: number, rise: number,
  drop: number, phase: number, color: number) {
  const [x, y, z] = center;
  const edge = (i: number): Vertex => {
    const angle = phase + i * Math.PI * 0.4, scale = i % 3 === 1 ? 0.85 : 1;
    return [x + Math.cos(angle) * spread * scale, y + rise * Math.sin(i * 2.1) * 0.10,
      z + Math.sin(angle) * depth * scale];
  };
  const peak: Vertex = [x - spread * 0.16, y + rise, z + depth * 0.11];
  const low: Vertex = [x + spread * 0.13, y - drop, z - depth * 0.08];
  for (let i = 0; i < 5; i++) {
    const a = edge(i), b = edge((i + 1) % 5);
    mesh.triangle(a, peak, b, color);
    if (drop > 0) mesh.triangle(b, low, a, color, 0.83);
  }
}

function drawIsland(mesh: WorldMesh) {
  const inner = island.map(({ x, z }) => point(x + (islandCenter.x - x) * 0.052, z + (islandCenter.z - z) * 0.083));
  const curb = (p: WorldPoint, y: number): Vertex => [p.x, y, p.z];
  mesh.batch("solid", islandCenter);
  mesh.floor(inner, 0.142, 0x78874c);
  for (const [i, a] of island.entries()) {
    const j = (i + 1) % island.length, b = island[j];
    mesh.quad(curb(a, 0.05), curb(b, 0.05), curb(b, 0.168), curb(a, 0.168), 0xa19f8c);
    mesh.quad(curb(a, 0.168), curb(b, 0.168), curb(inner[j], 0.151), curb(inner[i], 0.151), 0xb7b4a5);
  }
  const trunk: Vertex = [pine.x + 0.18, 1.63, pine.z + 0.10];
  mesh.column([pine.x, 0.14, pine.z], trunk, 0.145, 0.085, 0x725d47, 4, false);
  mesh.column(trunk, [pine.x - 0.51, 2.43, pine.z + 0.21], 0.085, 0.029, 0x695843, 3, false);
  crown(mesh, [pine.x - 0.70, 1.87, pine.z - 0.09], 1.62, 1.09, 0.48, 0.32, 0.13, 0x5a823c);
  crown(mesh, [pine.x + 0.22, 2.35, pine.z + 0.16], 1.75, 1.19, 0.46, 0.27, 0.42, 0x71944b);

  for (const [x, z, width, height, color] of [
    [-493.5, 421.07, 0.99, 0.66, 0x647f41], [-491.81, 420.49, 1.19, 0.87, 0x50753c],
    [-489.73, 419.85, 1.18, 0.54, 0x638644], [-487.38, 419.65, 1.23, 0.52, 0x598346],
    [-485.05, 420.13, 0.78, 0.43, 0x5d8642], [-484.88, 421.17, 0.83, 0.55, 0x688849],
    [-487.98, 422.20, 1.08, 0.68, 0x556d3e],
    // The taller hedge behind the low border is visible from both branches.
    [-492.7,421.7,1.37,1.38,0x43643a], [-490.6,421.2,1.42,1.18,0x527238],
    [-488.6,421.1,1.25,1.37,0x507037], [-486.44,420.38,1.15,0.77,0x618440],
  ]) crown(mesh, [x, 0.29, z], width, width * 0.65, height - 0.19, 0, x, color);
}

function drawBroadleaf(mesh: WorldMesh) {
  for (const [i, tree] of broadleaf.entries()) {
    const { x, z, height, spread, radius, lean } = tree;
    const fork: Vertex = [x + lean * 0.36, height * 0.38, z - 0.22];
    const upper: Vertex = [x + lean, height * 0.79, z + 0.40];
    const bough: Vertex = [x - spread * 0.40, height * 0.69, z - 0.48];
    mesh.batch("shadow", tree);
    mesh.floor(Array.from({ length: 6 }, (_, j) => {
      const angle = j * Math.PI / 3;
      return point(x + height * 0.16 + spread * Math.cos(angle), z + height * 0.12 + spread * 0.75 * Math.sin(angle));
    }), 0.072, 0x374d35);
    mesh.batch("solid", tree);
    mesh.column([x, 0, z], fork, radius, radius * 0.72, 0x675947, 4, false);
    mesh.column(fork, upper, radius * 0.65, 0.055, 0x675947, 3, false);
    mesh.column(fork, bough, radius * 0.44, 0.045, 0x71614d, 3, false);
    crown(mesh, bough, spread * 0.88, spread * 0.75, height * 0.19, height * 0.12, i * 0.48, 0x536c41);
    crown(mesh, [upper[0] + spread * 0.45, upper[1], upper[2]], spread * 0.82, spread * 0.74,
      height * 0.21, height * 0.10, i * 0.48 + 0.53, 0x62824b);
  }
}

function drawVerge(mesh: WorldMesh) {
  const green = 0x4b7850, wire = 0x709476;
  mesh.batch("solid", verge[0]);
  for (const { x, z } of verge) mesh.column([x, 0.025, z], [x, 0.69, z], 0.036, 0.029, green, 3, false);
  for (const { at, length } of vergeSegments) {
    for (const y of [0.16, 0.41, 0.66]) {
      mesh.quad(at(0, y, 0), at(0, y + 0.019, 0), at(0, y + 0.019, length), at(0, y, length), wire);
    }
    for (const offset of [0.25, 0.5, 0.75]) {
      const v = offset * length;
      mesh.quad(at(0, 0.16, v), at(0, 0.66, v), at(0, 0.66, v + 0.020), at(0, 0.16, v + 0.020), wire);
    }
  }
  for (const [x, z, width, height, color] of [
    [-471.25, 413.20, 0.98, 0.52, 0x648644], [-468.9, 412.90, 1.51, 0.78, 0x557938],
    [-464.95, 412.30, 1.36, 0.59, 0x60894b], [-461.7, 412.89, 1.37, 0.69, 0x628245],
    [-458.55, 413.54, 1.23, 0.55, 0x587c42], [-455.71, 414.06, 1.09, 0.61, 0x669044],
  ]) crown(mesh, [x, 0.17, z], width, width * 0.71, height - 0.17, 0, x, color);
}

export function drawFacultyHousingLandscape(mesh: WorldMesh) {
  drawIsland(mesh);
  drawBroadleaf(mesh);
  drawVerge(mesh);
}
