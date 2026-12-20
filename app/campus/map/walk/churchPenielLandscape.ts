import type { WorldPoint } from "./campusWorld";
import type { WorldLabel } from "./worldLabels";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

type Xz = readonly [number, number];

const point = (x: number, z: number): WorldPoint => ({ x, z });
const ring = (points: readonly Xz[]) => points.map(([x, z]) => point(x, z));
const vertex = (p: WorldPoint, y: number): Vertex => [p.x, y, p.z];

// Kakao 1212020533 and 1212020538 show the open grass between the blue bay
// and dining footway. The October 2025 image fixes its relation to the circle.
const churchLawn = ring([
  [-370.38, 589.45], [-368.72, 588.28], [-366.75, 587.98], [-364.42, 588.39],
  [-361.83, 589.82], [-358.66, 591.30], [-357.82, 592.53], [-358.44, 593.49],
  [-360.33, 594.67], [-363.24, 595.95], [-364.92, 595.37], [-366.77, 593.45],
  [-369.07, 591.59], [-370.76, 590.36],
]);
const lawnCenter = point(-364.18, 591.96);
export const gardenCenter = point(-370.5, 599.7);
const emergency = point(-358.71, 592.20);
const emergencyYaw = 0.24;
const emergencyAt = frame(emergency.x, emergency.z, emergencyYaw);

// Use the actual brick edges, not the whole circle, as barriers. The four
// paved gaps and the centre stay open to pedestrians (Kakao 1212020538).
const approachAngle = -0.23;
export const gardenBedFootprints = Array.from({ length: 4 }, (_, quarter) => {
  const angle = quarter * Math.PI / 2 + approachAngle;
  const radial = (radius: number, offset: number) =>
    point(gardenCenter.x + radius * Math.cos(angle + offset), gardenCenter.z + radius * Math.sin(angle + offset));
  const arc = Array.from({ length: 6 }, (_, i) => radial(3.73, 0.174 + i * (Math.PI / 2 - 0.348) / 5));
  return { points: [radial(0.91, Math.PI / 4), ...arc] };
});

// Waypoints on the paved apron just outside the 3.73 m planting radius.
export function gardenApproach(quarter: number): Xz {
  const angle = quarter * Math.PI / 2 + approachAngle;
  return [gardenCenter.x + 4.6 * Math.cos(angle), gardenCenter.z + 4.6 * Math.sin(angle)];
}

export const gardenPaving = { points: ellipse(gardenCenter, 4.16, 4.16, 24), height: 0.077 };
export const gardenBand = {
  outer: ellipse(gardenCenter, 5.4, 5.4, 42),
  inner: ellipse(gardenCenter, 5.07, 5.07, 42),
  height: 0.067,
};

// The Peniel lane has a continuous low planting edge, interrupted by the
// large trunks. Its northern pine stands in a small rock ring in the paving.
const penielBed = ring([
  [-436.93, 559.25], [-437.40, 560.94], [-438.00, 562.16], [-437.45, 563.06],
  [-436.83, 565.11], [-436.27, 567.20], [-435.71, 568.66], [-434.19, 569.92],
  [-432.73, 569.49], [-432.63, 566.40], [-433.22, 562.54], [-434.56, 558.99],
]);
const penielBedCenter = point(-435.7, 564.17);
const pointedPine = point(-435.9, 573.4);
const mirror = point(-436.31, 559.83);
const marker = point(-435.21, 567.65);
const laneLamp = point(-435.32, 559.42);
const matureTrees = [
  { x: -437.12, z: 562.45, h: 12.8, spread: 4.1, trunk: 0.38, bend: -0.35 },
  { x: -435.16, z: 560.64, h: 11.3, spread: 3.6, trunk: 0.30, bend: 0.66 },
  { x: -433.90, z: 568.90, h: 9.4, spread: 3.35, trunk: 0.26, bend: 0.25 },
  { x: -384.5, z: 607.8, h: 10.5, spread: 3.5, trunk: 0.28, bend: 0.72 },
  { x: -374.25, z: 610.42, h: 9.7, spread: 3.20, trunk: 0.22, bend: 0.19 },
];
const hedgeClusters = [
  // Behind the central beds, two clipped rows leave gaps at the paved entry.
  [-381.95, 605.90, 1.36, 0.78], [-379.45, 606.87, 1.38, 0.82], [-376.9, 607.54, 1.24, 0.73],
  [-372.32, 608.15, 1.25, 0.82], [-370.12, 608.48, 1.24, 0.99], [-368.24, 608.57, 1.18, 0.83],
  // Church lower brick wall and Peniel's planting strips on either side.
  [-390.08, 596.31, 1.32, 0.60], [-387.52, 595.33, 1.28, 0.56],
  [-385.31, 594.06, 1.18, 0.54], [-383.13, 592.49, 1.16, 0.58],
  [-435.47, 562.69, 1.25, 0.77], [-434.91, 564.20, 1.04, 0.71], [-434.26, 565.58, 1.09, 0.69],
  [-433.88, 567.38, 1.25, 0.93], [-433.11, 569.05, 1.02, 0.77],
  [-446.46, 575.43, 0.98, 0.83], [-447.30, 577.11, 1.18, 0.94], [-445.80, 577.55, 0.77, 1.14],
] as const;

export const churchPenielLandscapeTrunks = [
  ...matureTrees.map(({ x, z, trunk: radius }) => ({ x, z, radius })),
  { ...pointedPine, radius: 0.30 },
  { ...emergency, radius: 0.14 }, { ...mirror, radius: 0.07 },
  { ...marker, radius: 0.08 }, { ...laneLamp, radius: 0.08 },
];
export const churchPenielLandscapeLabels: WorldLabel[] = [..."EMERGENCY"].map((text, i) => ({
  text, center: emergencyAt(0, 1.56 - i * 0.123, -0.087), groundAnchor: emergency,
  right: [Math.cos(emergencyYaw), -Math.sin(emergencyYaw)], width: 0.109, height: 0.107, color: "#b8d5e8",
}));

function ellipse(center: WorldPoint, radiusX: number, radiusZ: number, sides: number, phase = 0) {
  return Array.from({ length: sides }, (_, i) => {
    const angle = phase + i * 2 * Math.PI / sides;
    return point(center.x + radiusX * Math.cos(angle), center.z + radiusZ * Math.sin(angle));
  });
}

function rim(mesh: WorldMesh, outer: WorldPoint[], center: WorldPoint, scale: number,
  curbTop: number, soil: number, stone: number, stoneTop: number, ground: number) {
  const inset = outer.map(({ x, z }) => point(center.x + (x - center.x) * scale, center.z + (z - center.z) * scale));
  mesh.floor(inset, curbTop - 0.019, soil);
  for (const [i, a] of outer.entries()) {
    const j = (i + 1) % outer.length, b = outer[j];
    mesh.quad(vertex(a, ground), vertex(b, ground), vertex(b, curbTop), vertex(a, curbTop), stone);
    mesh.quad(vertex(a, curbTop), vertex(b, curbTop), vertex(inset[j], curbTop), vertex(inset[i], curbTop), stoneTop);
  }
}

function foliage(mesh: WorldMesh, center: Vertex, width: number, depth: number, rise: number, fall: number,
  color: number, rotation: number, sides = 6) {
  const [x, y, z] = center;
  const edge = ellipse(point(x, z), width, depth, sides, rotation);
  const top: Vertex = [x + width * 0.09, y + rise, z - depth * 0.11];
  const bottom: Vertex = [x - width * 0.06, y - fall, z + depth * 0.08];
  for (const [i, a] of edge.entries()) {
    const b = edge[(i + 1) % edge.length];
    const q = vertex(a, y + 0.18 * rise * Math.sin(i * 2.1)), r = vertex(b, y + 0.18 * rise * Math.sin((i + 1) % sides * 2.1));
    mesh.triangle(q, top, r, color);
    if (fall > 0) mesh.triangle(r, bottom, q, color, 0.91);
  }
}

function drawChurchGarden(mesh: WorldMesh) {
  mesh.batch("solid", lawnCenter);
  rim(mesh, churchLawn, lawnCenter, 0.955, 0.166, 0x91aa52, 0x9f9f94, 0xc3c0ac, 0.045);

  mesh.batch("solid", gardenCenter);
  mesh.floor(gardenPaving.points, gardenPaving.height, 0xc39678);
  for (const [i, { points: wedge }] of gardenBedFootprints.entries()) {
    const center = point(wedge.reduce((sum, p) => sum + p.x, 0) / wedge.length,
      wedge.reduce((sum, p) => sum + p.z, 0) / wedge.length);
    rim(mesh, wedge, center, 0.90, 0.231, i % 2 ? 0x98aa6a : 0x8da559, 0x9f8163, 0xc2a681, 0.078);
    for (const [j, edge] of wedge.slice(2, 5).entries()) {
      const x = (center.x + edge.x) / 2, z = (center.z + edge.z) / 2;
      foliage(mesh, [x, 0.238, z], 0.54, 0.45, 0.14 + j * 0.016, 0, 0xa6b970, i + j, 5);
    }
  }

  mesh.batch("solid", emergency);
  mesh.box(emergencyAt, 0, 0.16, 0, 0.235, 1.94, 0.16, 0x26558c);
  mesh.box(emergencyAt, 0, 1.69, -0.014, 0.15, 0.23, 0.166, 0x304f74);
  mesh.box(emergencyAt, 0, 1.98, 0, 0.252, 0.125, 0.17, 0x2e639c);
}

function drawBroadleaf(mesh: WorldMesh) {
  for (const [i, { x, z, h, spread, trunk, bend }] of matureTrees.entries()) {
    mesh.batch("solid", point(x, z));
    const fork: Vertex = [x + bend * 0.32, h * 0.34, z + 0.18];
    const main: Vertex = [x + bend, h * 0.82, z - 0.02];
    const left: Vertex = [x - spread * 0.44, h * 0.65, z + spread * 0.14];
    const right: Vertex = [x + spread * 0.46, h * 0.70, z - spread * 0.12];
    mesh.column([x, 0.018, z], fork, trunk, trunk * 0.75, 0x705b45, 5, false);
    mesh.column(fork, main, trunk * 0.67, 0.061, 0x6d5943, 3, false);
    mesh.column(fork, left, trunk * 0.41, 0.051, 0x695641, 3, false);
    mesh.column(fork, right, trunk * 0.54, 0.053, 0x756049, 3, false);
    foliage(mesh, left, spread * 0.73, spread * 0.69, h * 0.17, h * 0.09, 0x536c3d, 0.47 + i, 5);
    foliage(mesh, right, spread * 0.79, spread * 0.74, h * 0.19, h * 0.10, 0x5c7943, i, 5);
    foliage(mesh, main, spread * 0.85, spread * 0.74, h * 0.18, h * 0.11, 0x69834a, i * 0.7, 5);
  }
}

function drawPenielPine(mesh: WorldMesh) {
  const { x, z } = pointedPine;
  mesh.batch("solid", pointedPine);
  for (const [i, stone] of ellipse(pointedPine, 0.73, 0.58, 7, 0.21).entries()) {
    foliage(mesh, vertex(stone, 0.055), 0.22, 0.165, 0.082 + 0.025 * (i % 3),
      0, i % 2 ? 0x8f8a7a : 0xaeaa99, i * 0.44, 5);
  }
  const trunkBase: Vertex = [x, 0.09, z], fork: Vertex = [x - 0.58, 5.17, z + 0.26];
  const upper: Vertex = [x - 1.79, 9.98, z + 0.61];
  mesh.column(trunkBase, fork, 0.28, 0.185, 0x886f4f, 6, false);
  mesh.column(fork, upper, 0.175, 0.038, 0x8b6346, 5, false);
  const crowns: Vertex[] = [[x - 1.95, 7.16, z + 0.54], [x + 0.62, 8.47, z - 0.84],
    [x - 2.3, 9.39, z + 0.74], [x - 1.64, 10.11, z + 0.14]];
  for (const [i, crown] of crowns.entries()) {
    mesh.column(i < 2 ? fork : upper, crown, 0.066, 0.022, 0x705940, 3, false);
    foliage(mesh, crown, 1.35 + (i % 2) * 0.31, 1.14, 0.57, 0.23, i % 2 ? 0x4d6a3e : 0x3d5943, i);
  }
}

function drawPenielFixtures(mesh: WorldMesh) {
  mesh.batch("solid", penielBedCenter);
  rim(mesh, penielBed, penielBedCenter, 0.937, 0.132, 0x9d916f, 0x949188, 0xb1ae9c, 0.039);

  mesh.batch("solid", mirror);
  const support = frame(mirror.x, mirror.z, -0.58);
  mesh.column(support(0, 0.09, 0), support(0, 1.81, 0), 0.039, 0.036, 0xb64036, 5, false);
  const disk = (r: number, angle: number, d: number) => support(r * Math.cos(angle), 1.71 + r * Math.sin(angle), d);
  for (let i = 0; i < 12; i++) {
    const a = 2 * Math.PI * i / 12, b = 2 * Math.PI * (i + 1) / 12;
    mesh.triangle(disk(0, a, -0.075), disk(0.385, b, -0.027), disk(0.385, a, -0.027),
      i % 3 === 0 ? 0x9faaa0 : 0xb6bdb0);
    mesh.triangle(disk(0, a, 0.044), disk(0.415, a, 0.014), disk(0.415, b, 0.014), 0x969a92);
    mesh.quad(disk(0.385, b, -0.028), disk(0.415, b, -0.034), disk(0.415, a, -0.034), disk(0.385, a, -0.028),
      i >= 1 && i <= 5 ? 0xbb4436 : 0x8c8779);
  }
  mesh.batch("solid", laneLamp);
  const light = frame(laneLamp.x, laneLamp.z);
  mesh.column(light(0, 0.08, 0), light(0, 2.04, 0), 0.074, 0.043, 0x696c65, 6, false);
  mesh.column(light(0, 2.04, 0), light(0, 2.37, 0), 0.056, 0.215, 0xa8b5ad, 6, false);
  mesh.column(light(0, 2.37, 0), light(0, 2.41, 0), 0.245, 0.237, 0x636861, 6);

  // The public angle resolves the slanted tree information panel and post.
  // The text is too small for a reliable transcription.
  mesh.batch("solid", marker);
  const board = frame(marker.x, marker.z, -Math.PI / 2);
  mesh.box(board, 0, 0.10, 0, 0.085, 0.76, 0.085, 0x8d806d);
  mesh.quad(board(-0.43, 0.80, -0.096), board(0.43, 0.80, -0.096),
    board(0.43, 1.23, 0.135), board(-0.43, 1.23, 0.135), 0x5e503c);
  mesh.quad(board(-0.38, 0.838, -0.083), board(0.38, 0.838, -0.083),
    board(0.38, 1.197, 0.111), board(-0.38, 1.197, 0.111), 0x38352c);
}

export function drawChurchPenielLandscape(mesh: WorldMesh) {
  drawChurchGarden(mesh);
  drawPenielFixtures(mesh);
  mesh.withFinish("greenery", () => drawTreesAndHedges(mesh));
}

function drawTreesAndHedges(mesh: WorldMesh) {
  drawBroadleaf(mesh);
  drawPenielPine(mesh);
  const palette = [0x6c893b, 0x83a449, 0x638446];
  for (const [i, [x, z, width, h]] of hedgeClusters.entries()) {
    mesh.batch("solid", point(x, z));
    foliage(mesh, [x, 0.11, z], width, width * 0.76, h - 0.11, 0, palette[i % palette.length], i, 6);
  }
}
