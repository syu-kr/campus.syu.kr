import { paulBuilding } from "./centralBuildingGeometry";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { paulBrickTile } from "./paulSouthFacade";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

const { points, height } = paulBuilding;
const [, { x: northX, z: northZ }, { x: southX, z: southZ }] = points;
const width = Math.hypot(northX - southX, northZ - southZ);
const yaw = Math.atan2(southZ - northZ, northX - southX);
const at = frame(southX, southZ, yaw);
const anchor = { x: southX, z: southZ };
const right: [number, number] = [Math.cos(yaw), -Math.sin(yaw)];

// The 2021 plan locates the door. February and October 2026 views show the
// glazed bay above it and the low treads in front, partly hidden by shrubs.
const landing = { center: 9.54, width: 2.92, projection: 1.02, height: 0.29 };
const [doorX, , doorZ] = at(landing.center, 0, 0);
export const paulEastDoor = { x: doorX, z: doorZ, yaw: yaw + Math.PI };
const landingLeft = landing.center - landing.width / 2, landingRight = landing.center + landing.width / 2;
const lowerStep = { projection: 1.33, height: 0.17 };
const glassBay = { left: landing.center - 0.91, right: landing.center + 0.91, top: 12.85 };
const windowX = 13.04;
const windowSills = [4.29, 7.6, 10.91];

export function isPaulEastEdge(a: WorldPoint, b: WorldPoint) {
  return a.x === southX && a.z === southZ && b.x === northX && b.z === northZ;
}

export function paulEastDoorHeight(x: number, z: number) {
  const dx = x - southX, dz = z - southZ;
  if (dx < -6 || dx > 2 || dz < 6 || dz > 12) return;
  const u = dx * right[0] + dz * right[1], v = dx * -right[1] + dz * right[0];
  if (u < landingLeft || u > landingRight || v < -lowerStep.projection || v > 0) return;
  return v >= -landing.projection ? landing.height : lowerStep.height;
}

export const paulEastLabels: WorldLabel[] = [];
const { width: tileWidth, height: tileHeight } = paulBrickTile;
const tiles = Math.floor(width / tileWidth);
const margin = (width - tiles * tileWidth) / 2;
for (let row = 0; row < 5; row++) {
  for (let col = 0; col < tiles; col++) {
    paulEastLabels.push({
      text: "", surface: "brickwork", color: "#896b5f", right, groundAnchor: anchor,
      center: at(margin + (col + 0.5) * tileWidth, (row + 0.5) * tileHeight, -0.008),
      width: tileWidth, height: tileHeight,
    });
  }
}
paulEastLabels.push({
  text: "", surface: "brickDiamond", color: "#826352", right, groundAnchor: anchor,
  center: at(15.62, 13.52, -0.022), width: 2.58, height: 1.58,
});

export function drawPaulEastFacade(mesh: WorldMesh) {
  const face = (left: number, right: number, bottom: number, top: number, v: number, color: number) =>
    frontFace(at, mesh, left, right, bottom, top, v, color);

  face(0, width, 0, height, 0, 0x9c6f60);
  face(0, width, height - 0.15, height + 0.02, -0.045, 0xb49a89);
  face(width - 0.28, width, 0, height, -0.048, 0x936d5d);

  const { left, right, top } = glassBay;
  face(left, right, 2.88, top, -0.035, 0x464840);
  const panes = [2.99, 4.38, 5.93, 7.44, 9.14, 10.83, top];
  for (const [index, sill] of panes.slice(0, -1).entries()) {
    face(left + 0.055, right - 0.055, sill, panes[index + 1] - 0.075, -0.058, index % 2 === 0 ? 0x4a756e : 0x30615e);
  }

  // These are separate punched windows, with brick between floor levels.
  for (const sill of windowSills) {
    face(windowX - 0.52, windowX + 0.52, sill - 0.055, sill + 1.47, -0.034, 0x343932);
    face(windowX - 0.43, windowX + 0.43, sill + 0.08, sill + 1.35, -0.05, 0x3d6861);
    face(windowX - 0.43, windowX + 0.43, sill + 0.39, sill + 0.46, -0.066, 0x74877e);
  }

  // Raised vertical courses flank the wall's masonry panel.
  for (const edge of [12.15, 17.42]) {
    face(edge - 0.065, edge + 0.065, 2.2, 12.1, -0.037, 0x977160);
  }

  const { center, projection, height: step } = landing;
  for (const [front, back, y, base] of [
    [-lowerStep.projection, -projection, lowerStep.height, 0.055], [-projection, 0, step, lowerStep.height],
  ]) {
    mesh.quad(at(landingLeft, y, front), at(landingLeft, y, back), at(landingRight, y, back), at(landingRight, y, front), 0xc2c3b8);
    face(landingLeft, landingRight, base, y, front, 0xa8aa9e);
  }
  face(center - 1.03, center + 1.03, step, 2.57, -0.035, 0x363e3b);
  for (const offset of [-0.48, 0.48]) {
    face(center + offset - 0.43, center + offset + 0.43, step + 0.10, 2.42, -0.054, 0x456861);
  }
  mesh.box(at, center, 2.62, -0.39, 3.13, 0.34, 0.82, 0xa8aaa2);
}
