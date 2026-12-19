import type { WorldPoint } from "./campusWorld";
import type { WorldLabel } from "./worldLabels";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// The October 2025 ortho registers the strips to the curb. June 2026 Kakao
// 1212020322/0334/0352 resolves the low beds, clipped crowns and leaning pines.
const medians = [
  [{ x: -239.15, z: 401.85 }, { x: -233.7, z: 404.36 }],
  [{ x: -231.7, z: 405.30 }, { x: -227.2, z: 407.38 }, { x: -223.5, z: 409.08 }],
];
const southwestEdge = [
  { x: -281.3, z: 383.65 }, { x: -275.2, z: 383.92 }, { x: -269.4, z: 385.64 },
  { x: -264.05, z: 387.50 }, { x: -259.3, z: 389.24 },
];
const pines = [
  { x: -255.45, z: 402.46, radius: 0.24, height: 9.5, leanX: -0.46, leanZ: 0.58, spread: 3.15, fork: true },
  { x: -261.14, z: 398.52, radius: 0.22, height: 10.2, leanX: 0.40, leanZ: 0.28, spread: 2.64, fork: false },
  { x: -270.4, z: 383.8, radius: 0.32, height: 10.65, leanX: 3.05, leanZ: 2.12, spread: 3.5, fork: false },
];
const marker = { x: -259.55, z: 403.3, radius: 0.25 };
const lamp = { x: -258.48, z: 400.14, radius: 0.072 };
const lawnLamp = { x: -227.25, z: 412.2, radius: 0.069 };
const markerYaw = -0.93;
const markerFrame = frame(marker.x, marker.z, markerYaw);
const titleAxis: [number, number] = [Math.cos(markerYaw), -Math.sin(markerYaw)];

export const theologyLandscapeFixtures = [...pines, marker, lamp, lawnLamp];

// The university's 2022 unveiling photograph resolves both titles.
export const theologyLandscapeLabels: WorldLabel[] = [
  { text: "구 도서관 터", center: markerFrame(0, 1.46, -0.081), groundAnchor: marker,
    right: titleAxis, width: 0.39, height: 0.075, color: "#f7f4eb" },
  { text: "The Site of Former Library", center: markerFrame(0, 1.38, -0.081), groundAnchor: marker,
    right: titleAxis, width: 0.41, height: 0.035, color: "#edeae5" },
];

function stoneEdgedBed(mesh: WorldMesh, points: readonly WorldPoint[], halfWidth: number, centered: boolean) {
  const curb = [0xa49e84, 0xb3aa91, 0x938e7b, 0xa6a18d];
  mesh.batch("solid", points[0]);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const av = (p: WorldPoint, y: number, offset: number): Vertex => [p.x + 0.42 * offset, y, p.z - 0.91 * offset];
    const near = centered ? -halfWidth : 0;
    const far = halfWidth;
    const face = centered ? 0.12 : 0.24;
    const plantingStart = centered ? near : near + 0.12;
    mesh.quad(av(a, 0.016, near), av(a, face, near), av(b, face, near), av(b, 0.013, near), curb[(i - 1) % curb.length]);
    if (!centered) mesh.quad(av(a, face, near), av(a, face + 0.016, plantingStart),
      av(b, face + 0.016, plantingStart), av(b, face, near), 0xc2b8a0);
    mesh.quad(av(a, face + 0.015, plantingStart), av(a, face + 0.02, far),
      av(b, face + 0.02, far), av(b, face + 0.015, plantingStart), 0x667e45);
  }
}

function foliage(mesh: WorldMesh, x: number, y: number, z: number, radius: number, height: number,
  color: number, phase: number, underside = true) {
  const rim = (i: number): Vertex => {
    const angle = phase + i * Math.PI / 2;
    return [x + radius * Math.cos(angle), y + (i % 2) * height * 0.11, z + radius * 0.84 * Math.sin(angle)];
  };
  for (let i = 0; i < 4; i++) {
    const a = rim(i), b = rim((i + 1) % 4);
    mesh.triangle(a, [x - radius * 0.16, y + height, z + radius * 0.07], b, color);
    if (underside) mesh.triangle(b, [x + radius * 0.16, y - height * 0.32, z - radius * 0.11], a, color, 0.76);
  }
}

function drawPines(mesh: WorldMesh) {
  for (const [i, p] of pines.entries()) {
    mesh.batch("solid", p);
    const joint: Vertex = [p.x + p.leanX * 0.45, p.height * 0.46, p.z + p.leanZ * 0.44];
    mesh.column([p.x, 0, p.z], joint, p.radius, p.radius * 0.76, 0x75675a, 3, false);
    mesh.column(joint, [p.x + p.leanX, p.height, p.z + p.leanZ], p.radius * 0.76, 0.04, 0x795d4b, 3, false);
    if (p.fork) mesh.column(joint, [p.x + 1.68, p.height * 0.84, p.z - 0.67], 0.13, 0.039, 0x716357, 3, false);
    foliage(mesh, p.x + p.leanX * 0.92 - 0.88, p.height * 0.83, p.z + p.leanZ * 0.93,
      p.spread, p.height * 0.11, 0x4a663b, 0.32 + i * 0.65);
    foliage(mesh, p.x + p.leanX * 0.72 + 1.05, p.height * 0.64, p.z + p.leanZ * 0.7 - 0.46,
      p.spread * 0.78, p.height * 0.087, 0x526d3e, 0.83 + i * 0.45);
  }
}

// Kakao 1212020330 / 1664 show the planted separator, clipped shrubs
// and dark wheel stops between the uphill lane and the northern parking row.
// Keep the opening at its eastern tip clear of the lane and the R17 aisle.
function drawParkingVerge(mesh: WorldMesh) {
  const start = { x: -225.58, z: 399.28 };
  const at = frame(start.x, start.z, -Math.atan2(4, 16.1));
  mesh.batch("solid", start);
  mesh.box(at, 8.1, 0.008, 0.83, 16.9, 0.122, 1.86, 0xbabbb2);
  mesh.box(at, 8.1, 0.13, 0.83, 16.58, 0.012, 1.58, 0x779744);
  for (let j = 0; j < 6; j++) {
    const u = (j + 0.5) * Math.hypot(16.1, 4) / 6;
    const [x, , z] = at(u, 0, 0.8);
    foliage(mesh, x, 0.59, z, 0.78, 0.61, 0x466635, 0.62 * j);
    for (const side of [-1, 1])
      mesh.box(at, u + side * 0.69, 0.022, -0.87, 0.70, 0.083, 0.13, 0x373c35);
  }
}

function drawLowPlanting(mesh: WorldMesh) {
  drawParkingVerge(mesh);
  for (const line of medians) stoneEdgedBed(mesh, line, 0.48, true);
  stoneEdgedBed(mesh, southwestEdge, 1.02, false);
  for (const [x, z, width, height] of [
    [-238.04, 402.34, 0.63, 0.82], [-235.6, 403.52, 0.73, 0.76],
    [-230.7, 405.77, 0.62, 0.83], [-228.45, 406.81, 0.66, 0.72], [-225.65, 408.14, 0.67, 0.78],
  ]) {
    mesh.batch("solid", { x, z });
    mesh.triangle([x - 0.054, 0.12, z], [x - width * 0.47, height, z + 0.028], [x + 0.047, height * 0.67, z], 0x665e45);
    mesh.triangle([x + 0.046, 0.12, z], [x - 0.055, height * 0.73, z], [x + width * 0.48, height, z - 0.036], 0x685f46);
    foliage(mesh, x, height, z, width, 0.22, 0x69873b, 0.45, false);
  }
  mesh.batch("solid", southwestEdge[0]);
  for (let i = 1; i < southwestEdge.length; i++) {
    const a = southwestEdge[i - 1], b = southwestEdge[i];
    const along = (p: WorldPoint, offset: number, h: number): Vertex => [p.x, h, p.z - offset];
    mesh.quad(along(a, 0.31, 0.24), along(a, 0.48, 0.57), along(b, 0.48, 0.57), along(b, 0.31, 0.24), 0x4f6a36);
    mesh.quad(along(a, 0.48, 0.57), along(a, 1.48, 0.52), along(b, 1.48, 0.52), along(b, 0.48, 0.57), 0x6c863e);
  }
}

export function drawTheologyLandscape(mesh: WorldMesh) {
  drawLowPlanting(mesh);
  drawPines(mesh);
  // 1212020322 facing the portico. The low lawn light sits between
  // the brick path and the front steps, beside the white bollard.
  const lawn = frame(lawnLamp.x, lawnLamp.z, markerYaw);
  mesh.batch("solid", lawnLamp);
  mesh.column(lawn(0, 0, 0), lawn(0, 2.35, 0), 0.069, 0.053, 0x3e4540, 5, false);
  mesh.column(lawn(0, 2.35, 0), lawn(0, 2.56, 0), 0.09, 0.115, 0xdadfd4, 5, false);
  mesh.column(lawn(0, 2.56, 0), lawn(0, 2.62, 0), 0.14, 0.10, 0x444942, 6);
  mesh.batch("solid", marker);
  // The small slab below the marker ends on bare soil beside the brick walk.
  mesh.box(markerFrame, 0, -0.045, 0, 1.34, 0.092, 0.91, 0xb1ae9f);
  mesh.box(markerFrame, 0, 0.025, 0, 0.49, 1.58, 0.10, 0x744c42);
  const panel = (left: number, right: number, bottom: number, top: number, z: number, color: number) =>
    mesh.quad(markerFrame(left, bottom, z), markerFrame(left, top, z),
      markerFrame(right, top, z), markerFrame(right, bottom, z), color);
  panel(-0.225, 0.225, 0.33, 1.58, -0.059, 0x252726);
  panel(-0.19, 0.19, 1.0, 1.25, -0.064, 0x636c68);
  panel(-0.14, 0.10, 1.04, 1.23, -0.066, 0xa0a6a1);
  panel(-0.19, 0.19, 0.76, 0.96, -0.064, 0x454c47);
  panel(-0.19, 0.19, 0.51, 0.72, -0.064, 0x424943);

  mesh.batch("solid", lamp);
  const lampFrame = frame(lamp.x, lamp.z, markerYaw);
  mesh.column(lampFrame(0, 0, 0), lampFrame(0, 3.37, 0), lamp.radius, 0.056, 0x515853, 4, false);
  for (const side of [-0.09, 0.09]) {
    mesh.quad(lampFrame(-0.315, 3.33, side), lampFrame(-0.315, 3.43, side),
      lampFrame(0.315, 3.43, side), lampFrame(0.315, 3.33, side), 0x606963);
  }
  mesh.quad(lampFrame(-0.315, 3.33, -0.09), lampFrame(-0.315, 3.33, 0.09),
    lampFrame(0.315, 3.33, 0.09), lampFrame(0.315, 3.33, -0.09), 0x818777);
}
