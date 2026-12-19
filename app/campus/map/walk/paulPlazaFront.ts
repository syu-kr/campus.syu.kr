import { paulBuilding } from "./centralBuildingGeometry";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

export const paulHallId = paulBuilding.id;
const { points, height } = paulBuilding;
const [{ x: westX, z: westZ }, north, , { x: southX, z: southZ }] = points;
const yaw = Math.atan2(westZ - southZ, southX - westX);
const width = Math.hypot(southX - westX, southZ - westZ);
export const paulPlazaFrame = frame(westX, westZ, yaw);
const at = paulPlazaFrame;
const brick = 0xa57263, relief = 0x79534a;
const stepLeft = 8.54, stepRight = 11.77, stepToe = -2.34, stepRun = 0.32;
const risers = 4, riser = 0.136, stepLanding = risers * riser;
const tallGlass = { left: 12.05, right: 16.14, depth: -0.71, top: height + 1.46 };
const brickFields = [
  { left: 0, right: 9.00, bottom: 0, top: height },
  { left: 11.13, right: tallGlass.left, bottom: 0, top: height },
  { left: tallGlass.right, right: width, bottom: 0, top: height + 1.07 },
  { left: 9.00, right: 11.13, bottom: 12.77, top: height },
];

function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

const cornerCenter = { u: width - 0.76, v: 1.14 };
const corner = Array.from({ length: 7 }, (_, i) => {
  const angle = Math.PI * (-0.20 + i * 0.20);
  return { u: cornerCenter.u + 1.55 * Math.sin(angle), v: cornerCenter.v - 1.55 * Math.cos(angle) };
});

export const paulPlazaGlassFootprints = [
  { points: [point(tallGlass.left, tallGlass.depth), point(tallGlass.left, 0),
    point(tallGlass.right, 0), point(tallGlass.right, tallGlass.depth)] },
  { points: corner.map(({ u, v }) => point(u, v)) },
];

export function isPaulPlazaEdge(a: WorldPoint, b: WorldPoint) {
  return a.x === westX && a.z === westZ && b.x === southX && b.z === southZ;
}

// The existing north-entrance model supplies the visible wall on this edge.
export function isPaulNorthEdge(a: WorldPoint, b: WorldPoint) {
  return a.x === north.x && a.z === north.z && b.x === westX && b.z === westZ;
}

export function paulPlazaStepHeight(x: number, z: number) {
  if (Math.abs(x - westX) > 13 || Math.abs(z - westZ) > 14) return;
  const dx = x - westX, dz = z - westZ;
  const u = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const v = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  if (u < stepLeft || u > stepRight || v < stepToe || v > 0) return;
  return Math.min(risers, Math.floor((v - stepToe) / stepRun) + 1) * riser;
}

function sign(text: string, u: number, y: number, v: number, width: number, height: number, color: string): WorldLabel {
  return { text, center: at(u, y, v), groundAnchor: { x: westX, z: westZ },
    right: [Math.cos(yaw), -Math.sin(yaw)], width, height, color };
}

export const paulPlazaLabels = [
  ...brickFields.flatMap(({ left, right, bottom, top }) => {
    const patches: WorldLabel[] = [];
    for (let y = bottom; y < top; y += 3) {
      const tile = Math.min(3, top - y);
      patches.push({ ...sign("", (left + right) / 2, y + tile / 2, -0.008, right - left, tile, "#896b5f"), surface: "brickwork" });
    }
    return patches;
  }),
  sign("36", 0.98, height - 0.78, -0.056, 0.87, 0.52, "#e9b753"),
  sign("바울관", 2.13, height - 0.64, -0.056, 1.19, 0.32, "#efede2"),
  sign("Paul Hall", 2.13, height - 1.00, -0.056, 1.14, 0.19, "#eeebe1"),
  sign("바 울 관", 10.03, 3.65, -0.789, 1.64, 0.32, "#e3c995"),
];

// School panorama F and Kakao 1212021722 show a broad patterned wall, a
// recessed single bay over the door and a higher two-column glass tower.
export function drawPaulPlazaFront(mesh: WorldMesh) {
  const face = (left: number, right: number, bottom: number, top: number, depth: number, color: number) =>
    frontFace(at, mesh, left, right, bottom, top, depth, color);

  for (const { left, right, bottom, top } of brickFields) {
    face(left, right, bottom, top, 0, brick);
    face(left, right, top - 0.10, top + 0.035, -0.045, 0x9b7868);
  }

  for (const u of [1.34, 6.14, 16.59, 18.63]) {
    for (const x of [u, u + 0.24]) face(x, x + 0.048, 0.61, height - 0.25, -0.031, relief);
    for (let y = 0.83; y < height - 0.40; y += 2.12)
      face(u - 0.023, u + 0.315, y, y + 0.055, -0.037, relief);
  }
  for (const y of [2.08, 4.88, 7.68, 10.48]) {
    for (const x of [2.73, 5.12]) face(x, x + 0.085, y, y + 1.90, -0.023, relief);
    for (const level of [y, y + 1.87]) face(2.73, 5.205, level, level + 0.065, -0.027, relief);
  }
  const rhombus = [[2.80, 13.63], [3.98, 14.30], [5.16, 13.63], [3.98, 12.96]];
  for (const [i, [x, y]] of rhombus.entries()) {
    const [nextX, nextY] = rhombus[(i + 1) % rhombus.length];
    mesh.quad(at(x, y, -0.028), at(x, y + 0.073, -0.028),
      at(nextX, nextY + 0.073, -0.028), at(nextX, nextY, -0.028), relief);
  }
  face(8.16, 8.44, 0, height + 0.10, -0.057, 0xab7a6a);

  const recess = 0.14;
  for (const [u, inner] of [[9.00, 9.11], [11.13, 11.02]]) {
    mesh.quad(at(u, 0, 0), at(u, 12.77, 0), at(inner, 12.77, recess), at(inner, 0, recess), 0x674d43);
  }
  face(9.00, 11.13, 0, 12.77, recess, 0x463e36);
  face(9.12, 11.00, stepLanding, 2.68, recess - 0.02, 0x324c4b);
  face(9.12, 11.00, 2.19, 2.26, recess - 0.035, 0xb5b4a1);
  face(9.12, 11.00, 2.71, 3.40, recess - 0.02, 0x989482);
  for (const u of [9.12, 10.02, 10.98]) face(u, u + 0.046, stepLanding, 2.68, recess - 0.039, 0xabae9f);
  const narrowLevels = [3.78, 4.42, 5.26, 6.24, 7.58, 8.44, 9.36, 10.48, 11.38, 12.71];
  for (let row = 0; row < narrowLevels.length - 1; row++) {
    const y = narrowLevels[row];
    const color = [0x517e78, 0x6a9690, 0x75a7a3][row % 3];
    face(9.14, 10.98, y + 0.047, narrowLevels[row + 1] - 0.028, recess - 0.018, color);
    if (row % 3 === 1) face(10.05, 10.089, y + 0.047, narrowLevels[row + 1] - 0.028, recess - 0.023, 0x676b5c);
  }

  mesh.box(at, 10.03, 3.34, -0.32, 2.71, 0.57, 0.90, 0x665044);
  face(8.76, 11.30, 3.43, 3.83, -0.78, 0x775d4c);
  for (let i = 0; i < risers; i++) {
    const front = stepToe + i * stepRun, back = i === risers - 1 ? 0.016 : front + stepRun;
    const y = (i + 1) * riser;
    const a = at(stepLeft, y, front), b = at(stepLeft, y, back);
    const c = at(stepRight, y, back), d = at(stepRight, y, front);
    mesh.quad(a, b, c, d, 0xbab4a6);
    mesh.quad(at(stepLeft, 0, back), b, a, at(stepLeft, 0, front), 0xb1aa9a);
    mesh.quad(at(stepRight, 0, front), d, c, at(stepRight, 0, back), 0xb1aa9a);
    face(stepLeft, stepRight, y - riser, y, front, 0x9e998e);
    face(stepLeft, stepRight, y - 0.034, y, front - 0.007, 0xd4ccba);
  }

  const { left, right, depth, top } = tallGlass;
  const glass = [0x466f66, 0x527e74, 0x648f86, 0x79a6a1, 0x70a5a3, 0x629690, 0x84afac, 0x6ca29c];
  const rows = [0.16, 1.77, 3.60, 5.53, 7.58, 9.62, 11.68, 13.71, top - 0.27];
  face(left - 0.05, right + 0.05, 0, top, depth, 0x4b6058);
  for (const [i, bottom] of rows.slice(0, -1).entries()) {
    const upper = rows[i + 1], middle = left + (right - left) * 0.49;
    face(left + 0.055, middle - 0.043, bottom + 0.057, upper - 0.044, depth - 0.025, glass[i]);
    face(middle + 0.043, right - 0.055, bottom + 0.057, upper - 0.044, depth - 0.025, glass[Math.max(0, i - 1)]);
    mesh.quad(at(right, bottom, depth), at(right, upper, depth), at(right, upper, 0.20), at(right, bottom, 0.20), glass[i]);
  }
  mesh.quad(at(left, 0, 0.20), at(left, top, 0.20), at(left, top, depth), at(left, 0, depth), 0x53726c);
  mesh.box(at, (left + right) / 2, top - 0.25, -0.25, right - left + 0.24, 0.25, 1.12, 0xacab9f);

  // The May 2026 aerial shows a second, narrow rounded return at the south corner.
  const cap = height + 1.07;
  for (const [i, { u, v }] of corner.slice(0, -1).entries()) {
    const next = corner[i + 1];
    const [a, b, c, d] = [at(u, 0.03, v), at(u, cap, v), at(next.u, cap, next.v), at(next.u, 0.03, next.v)];
    mesh.painted(a, b, c, [0x3e685b, 0x729b94, 0x64938a]);
    mesh.painted(a, c, d, [0x3e685b, 0x64938a, 0x375e54]);
    const rail = (u: number, y: number, v: number) =>
      at(u + (u - cornerCenter.u) * 0.008, y, v + (v - cornerCenter.v) * 0.008);
    for (let row = 1; row <= 6; row++) {
      const head = 0.16 + row * (cap - 0.20) / 6;
      mesh.quad(rail(u, head - 0.061, v), rail(u, head, v), rail(next.u, head, next.v),
        rail(next.u, head - 0.061, next.v), 0xa6b5ab);
    }
  }
  mesh.floor(corner.map(({ u, v }) => point(u, v)), cap, 0x6d9380);
}
