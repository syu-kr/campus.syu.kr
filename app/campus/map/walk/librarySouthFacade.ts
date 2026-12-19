import { libraryBuilding, libraryClerestoryHeight } from "./centralBuildingGeometry";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { paulBrickTile } from "./paulSouthFacade";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

export const libraryBuildingId = libraryBuilding.id;
const { points, height } = libraryBuilding;
const [, , , , , east, wingCorner, , returnEnd, returnCorner, corner] = points;
const { x: cornerX, z: cornerZ } = corner, { x: returnX, z: returnZ } = returnCorner;
const { x: wingX, z: wingZ } = wingCorner, { x: eastX, z: eastZ } = east;
export const librarySouthYaw = Math.atan2(cornerZ - returnZ, returnX - cornerX);
export const librarySouthFrame = frame(cornerX, cornerZ, librarySouthYaw);
const at = librarySouthFrame;
const wingYaw = Math.atan2(wingZ - eastZ, eastX - wingX);
const wing = frame(wingX, wingZ, wingYaw);
const returnYaw = Math.atan2(returnZ - returnEnd.z, returnEnd.x - returnX);
const wallReturn = frame(returnX, returnZ, returnYaw);
const entranceWidth = Math.hypot(returnX - cornerX, returnZ - cornerZ);
const wingWidth = Math.hypot(eastX - wingX, eastZ - wingZ);
const returnWidth = Math.hypot(returnEnd.x - returnX, returnEnd.z - returnZ);
const detailedEdges = [[corner, returnCorner], [returnCorner, returnEnd], [wingCorner, east]];

export const librarySouthStairs = {
  base: { left: 8.44, right: 19.60, v: -3.83, height: 0.058 },
  landing: { left: 10.47, right: 18.95, v: -1.12, height: 1.20 },
  count: 8,
  door: { u: 16.45, v: -0.59 },
};

const tile = paulBrickTile;
const brick = 0x9c725f, trim = 0xc3c6bd, bronze = 0x746351;
const windowBays = [[1.76, 9.16], [9.92, 17.34], [18.11, 25.44], [26.21, 34.23]]
  .map(([left, right]) => [left * wingWidth / 34.63, right * wingWidth / 34.63]);

export function isLibrarySouthFacadeEdge(a: WorldPoint, b: WorldPoint) {
  return detailedEdges.some(([from, to]) => a === from && b === to);
}

export const librarySouthFacadeLabels: WorldLabel[] = [];
function brickTiles(onWall: Frame, yaw: number, left: number, right: number, rows: number[], depth: number) {
  const columns = Math.floor((right - left) / tile.width);
  const start = (left + right - columns * tile.width) / 2;
  for (const y of rows) {
    for (let col = 0; col < columns; col++) {
      librarySouthFacadeLabels.push({
        text: "", surface: "brickwork", color: "#896b5f", ...tile, groundAnchor: corner,
        right: [Math.cos(yaw), -Math.sin(yaw)], center: onWall(start + (col + 0.5) * tile.width, y, depth),
      });
    }
  }
}
brickTiles(at, librarySouthYaw, 0, entranceWidth, [1.5, 4.5, 7.5], -0.009);
brickTiles(wing, wingYaw, 0, wingWidth, [1.5, 4.5, 7.5, height - 1.5], -0.009);
brickTiles(at, librarySouthYaw, 0.10, 6.68, [1.54, 3.3], -2.251);

function indexedGlass(mesh: WorldMesh, onWall: Frame, left: number, right: number, levels: number[], panes: number, depth: number,
  colors = [0x52736b, 0x456c6a, 0x6a9390]) {
  const floor = levels[0], head = levels[levels.length - 1];
  for (const [i, sill] of levels.slice(0, -1).entries()) {
    frontFace(onWall, mesh, left, right, sill, levels[i + 1], depth, colors[i % colors.length]);
  }
  for (const sill of levels) frontFace(onWall, mesh, left, right, sill - 0.031, sill + 0.031, depth - 0.015, bronze);
  for (let i = 0; i <= panes; i++) {
    const u = left + (right - left) * i / panes;
    frontFace(onWall, mesh, u - 0.036, u + 0.036, floor, head, depth - 0.019, bronze);
  }
}

function drawReadingWing(mesh: WorldMesh) {
  const face = (left: number, right: number, bottom: number, top: number, depth: number, color: number) =>
    frontFace(wing, mesh, left, right, bottom, top, depth, color);
  face(0, wingWidth, 0, height, 0, brick);
  face(0, wingWidth, height - 0.18, height, -0.026, 0xa0a9a1);
  indexedGlass(mesh, wing, 0.16, 1.18, [1.52, 4.2, 6.65, 9.03, 11.24], 1, -0.033);

  for (const [left, right] of windowBays) {
    // June roadview and the school's photograph show six paired panels below each pale lintel.
    for (const sill of [2.48, 5.54, 8.64]) {
      const top = sill + 1.48;
      face(left, right, sill, top, -0.032, 0x544c42);
      face(left, right, sill + 0.59, sill + 0.87, -0.051, 0x668886);
      const width = (right - left) / 6;
      for (let pane = 0; pane < 6; pane++) {
        const a = left + pane * width + 0.045, b = a + width - 0.09;
        face(a, b, sill + 0.067, sill + 0.54, -0.055, pane % 3 === 1 ? 0x535d5b : 0x74918a);
        face(a, b, sill + 0.89, top - 0.044, -0.055, pane % 3 === 2 ? 0x92ada7 : 0xa5b5ae);
      }
      face(left - 0.055, right + 0.055, top - 0.02, top + 0.10, -0.088, trim);
    }
    const third = (right - left) / 3;
    for (let pane = 0; pane < 3; pane++) {
      const a = left + pane * third + 0.19, b = a + third - 0.38;
      face(a, b, 0.13, 1.08, -0.032, 0x4f4b45);
      face(a + 0.05, b - 0.05, 0.15, 1.02, -0.046, 0x64817b);
    }
    face(left, right, 1.07, 1.19, -0.061, trim);
  }
  for (const fraction of [0.275, 0.511, 0.745]) mesh.box(wing, wingWidth * fraction, 0, -0.072, 0.075, height, 0.095, 0x72574a);

  const hood: Frame = (u, y, v) => wing(u, y + 0.23 * (v + 1.3), v);
  mesh.quad(hood(0, 2.6, -1.3), hood(0, 2.6, 0), hood(3.16, 2.6, 0), hood(3.16, 2.6, -1.3), 0x719791);
  frontFace(wing, mesh, -0.035, 3.2, 2.555, 2.626, -1.31, trim);
}

function drawAtriumSouth(mesh: WorldMesh) {
  const face = (left: number, right: number, bottom: number, top: number, depth: number, color: number) =>
    frontFace(at, mesh, left, right, bottom, top, depth, color);
  face(0, entranceWidth, 0, 9.11, 0, brick);
  frontFace(wallReturn, mesh, 0, returnWidth, 0, height, 0, brick);
  mesh.box(at, entranceWidth / 2, 7.62, -0.34, entranceWidth, 1.44, 0.68, 0xa27865);
  for (const y of [7.57, 9.01]) face(0, entranceWidth, y, y + 0.10, -0.712, trim);
  indexedGlass(mesh, at, 0.03, entranceWidth - 0.02, [9.12, 10.63, height], 15, -0.045, [0x40645e, 0x86aea4]);
  face(0, entranceWidth, height - 0.045, height + 0.07, -0.077, trim);

  const { landing } = librarySouthStairs;
  const glassLeft = 10.64, glassRight = 18.43;
  indexedGlass(mesh, at, glassLeft, glassRight, [landing.height, 3.45, 5.52, 7.58], 7, -0.091);
  mesh.quad(at(glassLeft, landing.height, -0.84), at(glassLeft, 3.45, -0.84),
    at(glassLeft, 3.45, -0.09), at(glassLeft, landing.height, -0.09), 0x64887c);
  for (const center of [11.79, librarySouthStairs.door.u]) {
    const a = center - 0.81, b = center + 0.81;
    face(a, b, landing.height, 3.31, -0.128, 0x365d54);
    for (const u of [a, center, b]) face(u - 0.032, u + 0.032, landing.height, 3.32, -0.148, bronze);
    face(center - 0.34, center + 0.34, 2.13, 2.169, -0.156, 0xb0baa9);
  }

  // The corner's lower brick block carries the display. The adjacent bank bay sits behind it.
  mesh.box(at, 3.39, 0, -0.91, 6.58, 4.82, 2.68, brick);
  mesh.quad(at(0.10, 4.82, -2.25), at(0.47, 5.27, -0.45), at(6.28, 5.27, -0.45), at(6.68, 4.82, -2.25), 0x9a8375);
  mesh.triangle(at(0.10, 4.82, -2.25), at(0.10, 4.82, 0.43), at(0.47, 5.27, -0.45), 0x92796c);
  mesh.triangle(at(6.68, 4.82, -2.25), at(6.28, 5.27, -0.45), at(6.68, 4.82, 0.43), 0x92796c);
  mesh.box(at, 7.95, 0, -0.68, 2.56, 2.87, 1.44, brick);
  indexedGlass(mesh, at, 6.62, 9.28, [2.88, 4.44, 6.02, 7.48], 3, -0.073);
  face(0.38, 6.45, 3.05, 4.04, -2.269, 0x343630);
  for (const u of [0.63, 6.18]) face(u - 0.23, u + 0.23, 3.15, 3.92, -2.285, 0xd9e0d4);
}

function drawAtriumRoof(mesh: WorldMesh) {
  // The south-facing hip of the glazed atrium is visible over its clerestory.
  const point = (u: number, v: number, offset = 0) =>
    at(u * entranceWidth + v * (5.6 - 10.4 * u), height + v * (libraryClerestoryHeight - height) + offset, 0.08 + v * 9.6);
  for (let row = 0; row < 5; row++) {
    const a = row / 5, b = (row + 1) / 5;
    for (let col = 0; col < 12; col++) {
      const l = col / 12, r = (col + 1) / 12;
      mesh.quad(point(l, a), point(l, b), point(r, b), point(r, a), (col + row) % 3 === 1 ? 0x628e82 : 0x6b9789);
      mesh.quad(point(l, a, 0.018), point(l, b, 0.018), point(l + 0.0027, b, 0.018), point(l + 0.0027, a, 0.018), 0x527970);
    }
    mesh.quad(point(0, a, 0.018), point(0, a + 0.007, 0.018), point(1, a + 0.007, 0.018), point(1, a, 0.018), 0x4f786e);
  }
  const rearLeft = at(0, height, 14.9), rearRight = at(entranceWidth, height, 14.9);
  mesh.triangle(point(0, 0), rearLeft, point(0, 1), 0x648e83);
  mesh.triangle(point(1, 0), point(1, 1), rearRight, 0x638c81);
  mesh.quad(rearLeft, rearRight, point(1, 1), point(0, 1), 0x739d8d);
}

export function drawLibrarySouthFacade(mesh: WorldMesh) {
  drawReadingWing(mesh);
  drawAtriumSouth(mesh);
  drawAtriumRoof(mesh);
}
