import type { WorldPoint } from "./campusWorld";
import { drawHall, frontFace } from "./campusLandmarks";
import {
  centennialBuildingHeight, centennialBuildingOutline, centennialEastAxis, centennialEastColumns,
  centennialHeadhouseHeight, centennialMainRoof, centennialSouthAxis, centennialWestRoof, centennialWestWingHeight,
} from "./centennialGeometry";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

const height = centennialBuildingHeight;
const south = centennialSouthAxis, southFrame = frame(south.x, south.z, south.yaw);
const limestone = 0xdedbd1, upperStone = 0xe5e2d8, greenRoof = 0x629782;
const [westRecess, eastRecess, courtyardTip, rearEast] = centennialBuildingOutline;
export const centennialComplexLabels: WorldLabel[] = [{
  text: "백주년기념관 Centennial Memorial Hall",
  center: southFrame(0, height * 0.55 + 0.44, south.canopyFront - 0.032),
  right: [Math.cos(south.yaw), -Math.sin(south.yaw)], width: 14.5, height: 0.51, color: "#44474a",
}];

function wallFrame(a: WorldPoint, b: WorldPoint) {
  return frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
}

function wall(mesh: WorldMesh, a: WorldPoint, b: WorldPoint, top: number, floors: number) {
  const length = Math.hypot(b.x - a.x, b.z - a.z), at = wallFrame(a, b);
  frontFace(at, mesh, 0, length, 0, top, 0, limestone);
  frontFace(at, mesh, 0, length, 0, 0.52, -0.018, 0xbab9ae);
  const panels = Math.max(1, Math.round((length - 3.2) / 3.2)), bay = (length - 3.2) / panels;
  for (let n = 0; n < panels; n++) {
    const left = 1.6 + n * bay + 0.30;
    for (let level = 0; level < floors; level++) {
      const bottom = (top - 1.1) * level / floors + 0.94;
      frontFace(at, mesh, left, left + bay - 0.62, bottom, bottom + 1.68, -0.021, 0x597e7a);
      frontFace(at, mesh, left, left + bay - 0.62, bottom + 1.26, bottom + 1.68, -0.034, 0x83a39d);
    }
  }
}

// Kakao 1212021806 and 1212021810, June 2026. Looking south from the shuttle
// turn, only the left recess shows a railed landing. The back of the right
// opening is in shadow. Keep the public boundary at the face of both bays.
function internationalNorthWall(mesh: WorldMesh) {
  const at = wallFrame(rearEast, courtyardTip);
  const width = Math.hypot(courtyardTip.x - rearEast.x, courtyardTip.z - rearEast.z);
  const head = 4.16;
  frontFace(at, mesh, 0, width, head, height - 0.62, 0, limestone);
  frontFace(at, mesh, 0, width, height - 1.77, height - 1.63, -0.042, 0xbbb9b1);
  for (const [l, r] of [[0, 3.5], [5.1, 19.7], [21.1, width]]) {
    frontFace(at, mesh, l, r, 0, head, 0, limestone);
    for (const y of [0.46, 1.0, 1.54, 2.08]) frontFace(at, mesh, l, r, y, y + 0.036, -0.021, 0xb5b3aa);
  }
  for (const [l, r, depth] of [[3.5, 5.1, 1.14], [19.7, 21.1, 0.68]]) {
    for (const u of [l, r]) {
      mesh.quad(at(u, 0, 0), at(u, head, 0), at(u, head, depth), at(u, 0, depth), 0xa3a399);
    }
    mesh.quad(at(l, head, 0), at(r, head, 0), at(r, head, depth), at(l, head, depth), 0x88877e);
    mesh.quad(at(l, 0.04, 0), at(r, 0.04, 0), at(r, 0.04, depth), at(l, 0.04, depth), 0x80817a);
    frontFace(at, mesh, l, r, 0, head, depth, 0x363d3d);
  }
  frontFace(at, mesh, 3.5, 5.1, 1.69, head, 1.12, 0xaaa99f);
  mesh.box(at, 4.3, 0.035, 0.46, 1.58, 0.14, 1.08, 0x999991);
  mesh.box(at, 4.3, 1.57, 0.73, 1.6, 0.14, 0.78, 0xacaea9);
  for (const y of [1.88, 2.07, 2.26, 2.45, 2.64]) {
    frontFace(at, mesh, 3.5, 5.1, y, y + 0.048, 0.36, 0x3e4948);
  }
  for (const [u, y] of [[4.3, 6.15], [10.9, 6.15], [13.45, 6.15], [15.6, 6.15], [13.45, 2.24], [15.6, 2.24]]) {
    frontFace(at, mesh, u - 0.43, u + 0.43, y, y + 2.08, -0.024, 0xb7b7ae);
    frontFace(at, mesh, u - 0.35, u + 0.35, y + 0.075, y + 2.0, -0.041, 0x394746);
    frontFace(at, mesh, u - 0.29, u + 0.29, y + 0.15, y + 0.60, -0.055, 0x53716c);
    frontFace(at, mesh, u - 0.29, u + 0.29, y + 0.68, y + 1.94, -0.055, 0x5b827c);
  }
}

function roof(mesh: WorldMesh, ring: WorldPoint[], top: number) {
  mesh.floor(ring, top - 0.62, greenRoof);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], width = Math.hypot(b.x - a.x, b.z - a.z);
    mesh.box(wallFrame(a, b), width / 2, top - 0.75, 0.035, width + 0.025, 0.75, 0.36, upperStone);
  }
}

function eastFacade(mesh: WorldMesh) {
  const { x, z, yaw, doorStation, wallInset, eaveWidth, linkFrom, linkTo, linkClearance } = centennialEastAxis;
  const facade = frame(x, z, yaw);
  const at: Frame = (u, y, depth) => facade(u - doorStation, y, depth);
  const outside = -wallInset;
  const stoneBase = 3.89, windowTop = height - 1.65;
  const sill = 0x95ada3;
  function glazedWall(left: number, right: number, levels: number) {
    frontFace(at, mesh, left, right, 0, stoneBase, 0, limestone);
    frontFace(at, mesh, left, right, stoneBase, windowTop, -0.018, 0x608884);
    for (let row = 1; row <= levels * 2; row++) {
      const y = stoneBase + row * (windowTop - stoneBase) / (levels * 2 + 1);
      frontFace(at, mesh, left, right, y, y + 0.06, -0.037, sill);
      frontFace(at, mesh, left, right, y + 0.06, y + 0.25, -0.023, 0x82a8a0);
    }
    for (let u = left + 1.15; u < right - 0.1; u += 1.42) {
      frontFace(at, mesh, u, u + 0.055, stoneBase, windowTop, -0.049, sill);
    }
    for (let u = left + 1.70; u < right - 1; u += 4.35) {
      if (Math.abs(u - doorStation) < 2.1) continue;
      frontFace(at, mesh, u - 0.57, u + 0.57, 1.07, 2.91, -0.026, 0x587e79);
      frontFace(at, mesh, u - 0.57, u + 0.57, 1.48, 1.56, -0.051, sill);
    }
  }
  glazedWall(1.83, linkFrom, 4);
  glazedWall(linkTo, eaveWidth - 2.05, 3);

  // The 3F link sits above the deep break between the two facades.
  mesh.box(at, (linkFrom + linkTo) / 2, linkClearance, 0.29, linkTo - linkFrom, 0.56, 0.94, 0xb7b9b1);
  frontFace(at, mesh, linkFrom, linkTo, linkClearance + 0.53, linkClearance + 3.26, -0.188, 0x71948e);
  for (let u = linkFrom; u < linkTo; u += 0.61) {
    frontFace(at, mesh, u, u + 0.072, linkClearance + 0.53, linkClearance + 3.26, -0.216, 0xabbcb3);
  }
  frontFace(at, mesh, linkFrom, linkTo, 0, linkClearance, 2.6, 0x4e5854);
  for (const u of [linkFrom, linkTo]) {
    mesh.quad(at(u, 0, 0), at(u, linkClearance, 0), at(u, linkClearance, 2.6), at(u, 0, 2.6), 0xbebcb2);
  }
  mesh.box(at, (linkFrom + linkTo) / 2, windowTop, 0.16, linkTo - linkFrom, height - windowTop - 0.62, 0.38, 0xd2d0c6);
  for (const u of [0.94, eaveWidth - 1.10]) {
    mesh.box(at, u, 0, outside + 0.54, 2.19, height - 0.68, 2.78, limestone);
  }
  for (const center of centennialEastColumns) {
    mesh.box(at, center, 0, outside + 0.59, 2.06, 0.58, 1.02, limestone);
    for (const pair of [-0.51, 0.51]) {
      const u = center + pair, v = outside + 0.59;
      mesh.column(at(u, 0.56, v), at(u, windowTop + 0.24, v), 0.37, 0.30, upperStone, 9, false);
      mesh.box(at, u, windowTop + 0.135, v, 0.82, 0.19, 0.85, limestone);
    }
  }
  mesh.box(at, eaveWidth / 2, windowTop + 0.23, outside + 0.84, eaveWidth, 0.98, 1.68, limestone);
  mesh.box(at, eaveWidth / 2, windowTop + 1.21, outside + 0.79, eaveWidth + 0.22, 0.21, 1.75, upperStone);
}

export function drawCentennialComplex(mesh: WorldMesh) {
  mesh.batch("solid", south);
  roof(mesh, centennialMainRoof, height);
  roof(mesh, centennialWestRoof, centennialWestWingHeight);
  drawHall(mesh, southFrame, south.width, height);
  eastFacade(mesh);
  wall(mesh, westRecess, eastRecess, height - 0.62, 4);
  wall(mesh, eastRecess, courtyardTip, height - 0.62, 3);
  internationalNorthWall(mesh);
  for (let i = 0; i < centennialWestRoof.length; i++) {
    const a = centennialWestRoof[i], b = centennialWestRoof[(i + 1) % centennialWestRoof.length];
    if (i === centennialWestRoof.length - 1) continue;
    wall(mesh, a, b, centennialWestWingHeight - 0.62, 3);
  }
  // Roof levels and the central raised headhouse come from LoD4. The green
  // finish and skylight rows are visible in the university's overhead photo.
  mesh.box(southFrame, 4.96, height - 0.62, 19.48, 7.75, centennialHeadhouseHeight - height + 0.62, 7.94, limestone);
  mesh.box(southFrame, 4.96, centennialHeadhouseHeight - 0.15, 19.48, 7.07, 0.15, 7.26, greenRoof);
  for (let x = -24.7; x < south.width / 2 - 3.8; x += 6.06) {
    mesh.box(southFrame, x, height - 0.60, 4.45, 3.45, 0.52, 2.14, 0x9cad9f);
  }
}
