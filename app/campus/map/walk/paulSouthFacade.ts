import { paulBuilding } from "./centralBuildingGeometry";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

const { points, height } = paulBuilding;
const [, , { x: eastX, z: eastZ }, { x: westX, z: westZ }] = points;
const width = Math.hypot(eastX - westX, eastZ - westZ);
const yaw = Math.atan2(westZ - eastZ, eastX - westX);
const cos = Math.cos(yaw), sin = Math.sin(yaw);
const at = frame(westX, westZ, yaw);
const brick = 0xa57263;

// May 2026 drone photography shows five brick bays on each side of the main
// glazing. The west piers also divide the four new basement door openings.
const westBays = [1.65, 5.65, 10.00, 14.35, 18.70, 23.05];
const eastBays = [34.00, 37.63, 41.26, 44.89, 48.52, 52.15];
const sillLevels = [0.98, 4.29, 7.60, 10.91];
const central = { left: 24.27, right: 33.71, projection: 2.42, back: 4.42, foot: 3.51, bottom: 3.56, top: height + 1.91, facets: 9 };
const corner = { left: 52.12, right: width + 0.17, projection: 1.36, back: 7.35, foot: 0, bottom: 0.22, top: height + 1.36, facets: 6 };
const tiers = { left: 25.20, right: 32.88, front: -4.18, run: 0.35, count: 4, rise: 0.14, base: 0.055 };
const porchLanding = tiers.base + tiers.count * tiers.rise;

function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

function bow(tower: typeof central) {
  return Array.from({ length: tower.facets + 1 }, (_, index) => {
    const t = index / tower.facets;
    return { u: tower.left + (tower.right - tower.left) * t, v: -0.16 - tower.projection * Math.sqrt(4 * t * (1 - t)) };
  });
}

const towers = [central, corner].map(tower => ({ ...tower, arc: bow(tower) }));
const rectangle = (left: number, right: number, front: number, back: number) =>
  [point(left, front), point(left, back), point(right, back), point(right, front)];

export const paulSouthFootprints = [
  { points: [...towers[1].arc.map(({ u, v }) => point(u, v)), point(corner.right, corner.back), point(corner.left, corner.back)] },
  ...[central.left + 0.30, central.right - 0.30].map(u => ({ points: rectangle(u - 0.20, u + 0.20, -2.17, -1.77) })),
];

export function isPaulSouthEdge(a: WorldPoint, b: WorldPoint) {
  return a.x === westX && a.z === westZ && b.x === eastX && b.z === eastZ;
}

export function paulSouthPorchHeight(x: number, z: number) {
  const dx = x - westX, dz = z - westZ;
  if (dx < 20 || dx > 40 || dz < 2 || dz > 13) return;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  if (u < tiers.left || u > tiers.right || v < tiers.front || v > 0) return;
  const count = Math.min(tiers.count, Math.floor((v - tiers.front) / tiers.run) + 1);
  return tiers.base + count * tiers.rise;
}

function panel(u: number, y: number, v: number, width: number, height: number, surface: WorldLabel["surface"], color: string): WorldLabel {
  return { text: "", center: at(u, y, v), groundAnchor: { x: westX, z: westZ },
    right: [cos, -sin], width, height, color, surface };
}

export const paulSouthLabels: WorldLabel[] = [];
export const paulBrickTile = { width: width / 14, height: height / 5 };
for (let course = 0; course < 5; course++) {
  for (let column = 0; column < 14; column++) {
    paulSouthLabels.push(panel((column + 0.5) * paulBrickTile.width, (course + 0.5) * paulBrickTile.height, -0.008,
      paulBrickTile.width, paulBrickTile.height, "brickwork", "#896b5f"));
  }
}
for (const edges of [westBays, eastBays]) {
  for (const [i, left] of edges.slice(0, -1).entries()) {
    const bay = edges[i + 1] - left, u = left + bay / 2;
    sillLevels.forEach((sill, level) => {
      paulSouthLabels.push(panel(u, sill + 0.57, -0.034, bay * 0.66, 1.14,
        level === 0 && edges === westBays ? "barredWindow" : "window", "#252523"));
    });
    paulSouthLabels.push(panel(u, 13.63, -0.020, bay * 0.69, 1.16, "brickDiamond", "#826352"));
  }
}
for (const { arc, left, bottom, top } of towers) {
  // On the southeast tower the curved glass meets a rounded brick pier.
  const glazedFacets = arc.length - (left === corner.left ? 2 : 1);
  for (const [i, a] of arc.slice(0, glazedFacets).entries()) {
    const b = arc[i + 1], p = point(a.u, a.v), q = point(b.u, b.v);
    const length = Math.hypot(q.x - p.x, q.z - p.z);
    const right: [number, number] = [(q.x - p.x) / length, (q.z - p.z) / length];
    paulSouthLabels.push({ text: "", surface: "glassStrip", right, groundAnchor: { x: westX, z: westZ },
      center: [(p.x + q.x) / 2 + right[1] * 0.018, (bottom + top) / 2, (p.z + q.z) / 2 - right[0] * 0.018],
      width: length + 0.005, height: top - bottom, color: i % 3 === 0 ? "#477b73" : "#396b63" });
  }
}

for (const [column, v] of [1.88, corner.back - paulBrickTile.width / 2].entries()) {
  const rows = [1.5, 4.5, 7.5, 10.5, 13.5, corner.top - paulBrickTile.height / 2];
  for (const [row, y] of rows.entries()) {
    const p = point(corner.right + 0.010 + column * 0.002 + (row === rows.length - 1 ? 0.004 : 0), v);
    paulSouthLabels.push({
      text: "", surface: "brickwork", color: "#896b5f", right: [sin, cos],
      center: [p.x, y, p.z], groundAnchor: { x: westX, z: westZ },
      ...paulBrickTile,
    });
  }
}
const returnPoint = point(corner.right + 0.021, 5.42);
paulSouthLabels.push({
  text: "", surface: "glassStrip", color: "#396b63", right: [sin, cos],
  center: [returnPoint.x, (corner.top + 0.1) / 2, returnPoint.z],
  groundAnchor: { x: westX, z: westZ }, width: 1.44, height: corner.top - 2.94,
});

export function drawPaulSouthFacade(mesh: WorldMesh) {
  const face = (left: number, right: number, bottom: number, top: number, v: number, color: number) =>
    frontFace(at, mesh, left, right, bottom, top, v, color);
  face(0, width, 0, height, 0, brick);
  face(0, width, height - 0.13, height + 0.018, -0.038, 0x987366);
  for (const u of [...westBays, ...eastBays]) {
    const left = u - 0.13, right = u + 0.13;
    face(left, right, 0, height + 0.12, -0.28, 0xa27768);
    mesh.quad(at(left, 0, 0), at(left, height + 0.12, 0),
      at(left, height + 0.12, -0.28), at(left, 0, -0.28), 0x835c51);
    mesh.quad(at(right, 0, -0.28), at(right, height + 0.12, -0.28),
      at(right, height + 0.12, 0), at(right, 0, 0), 0x987064);
  }
  for (const tower of towers) {
    const { arc, left, right, foot, bottom, top, back } = tower;
    const outline = [...arc, { u: right, v: back }, { u: left, v: back }];
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i], b = outline[(i + 1) % outline.length];
      const y = i === arc.length ? height : foot;
      // The glass tiles cover the facade up to the bottom of the brick coping.
      mesh.quad(at(a.u, y, a.v), at(a.u, top + 0.19, a.v),
        at(b.u, top + 0.19, b.v), at(b.u, y, b.v), brick);
    }
    mesh.floor(outline.map(({ u, v }) => point(u, v)), top + 0.19, 0x689d87);
    for (const u of [left + 0.08, right - 0.08]) face(u - 0.068, u + 0.068, bottom, top - 0.06, -0.19, 0xb4afa1);
  }

  const u = (central.left + central.right) / 2;
  mesh.box(at, u, 3.18, -1.48, 9.11, 0.42, 2.59, 0x557069);
  face(u - 4.53, u + 4.53, 3.17, 3.47, -2.79, 0x404845);
  face(tiers.left + 0.40, tiers.right - 0.40, porchLanding, 3.05, -0.057, 0x4b6a64);
  face(tiers.left + 0.40, tiers.right - 0.40, 2.76, 2.83, -0.071, 0xa5aaa0);
  for (const pane of [-2.50, -1.25, 0, 1.25, 2.50]) face(u + pane - 0.035, u + pane + 0.035, porchLanding, 3.05, -0.072, 0xa6ada2);
  for (const x of [central.left + 0.30, central.right - 0.30]) mesh.box(at, x, 0.07, -1.97, 0.26, 3.12, 0.25, 0x454e4a);
  for (let i = 0; i < tiers.count; i++) {
    const front = tiers.front + i * tiers.run, back = i < tiers.count - 1 ? front + tiers.run : 0;
    const y = tiers.base + (i + 1) * tiers.rise;
    mesh.quad(at(tiers.left, y, front), at(tiers.left, y, back), at(tiers.right, y, back), at(tiers.right, y, front), 0xc1bdaf);
    face(tiers.left, tiers.right, i === 0 ? 0.026 : y - tiers.rise, y, front, 0xa6a193);
  }
  for (const x of [tiers.left, tiers.right]) {
    mesh.quad(at(x, 0.06, tiers.front), at(x, 0.06, 0), at(x, porchLanding, 0),
      at(x, porchLanding, tiers.front + tiers.run * 3), 0xa7a395);
    mesh.quad(at(x, 1.03, tiers.front), at(x, 1.09, tiers.front), at(x, 1.51, -2.78), at(x, 1.45, -2.78), 0xa6ac9f);
  }
}
