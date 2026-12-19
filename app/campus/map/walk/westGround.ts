import { roads, type WorldPoint } from "./campusWorld";
import { distanceToEdge } from "./groundMovement";
import { facultyWalk } from "./walkOutdoor";
import { pavedWalk } from "./pavedWalk";
import { pavingAlong } from "./pavementFinish";
import { facultyForecourtHeight } from "./westParking";
import { edenCurbX, edenGrade } from "./edenRoad";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

type XZ = readonly [number, number];
const points = (pairs: XZ[]) => pairs.map(([x, z]) => ({ x, z }));

// The new lane follows the *edge* of the light clearing (Kakao 1212020400,
// 0408, 0416, 0425, 0435, 0439, 0447, 0451 and 0455). Width, curve radii
// and stair dimensions are visual estimates, not additional OSM features.
export const facultyLane = pavedWalk(points([
  [-375.1, 428.3], [-380.6, 433.7], [-386.5, 437.7], [-391, 438.9],
  [-399.8, 438.2], [-407.8, 435.9], [-416, 431.6], [-428.2, 422.9],
  [-442.6, 412.1], [-450.6, 406.1], [-462.8, 397.2], [-466.4, 395.4],
  [-469.3, 395.5], [-472.8, 397.3], [-475.7, 402.4], [-477.6, 408.1], [-477.8, 412.5],
]), 4.5, 0.029);

// The paved approach ends at the gravel and rocks by the blue sign. The
// intervening trail up to VR A is hidden by tree cover.
const prayerApproach = pavedWalk(points([
  [-287, 387.8], [-287.8, 393.5], [-288.1, 397.9], [-289.2, 400.5],
]), 3.45, 0.037);
const gravel = pavedWalk(points([
  [-288.8, 399.3], [-289.4, 401.3], [-291, 403.3], [-294.6, 405.05], [-297.5, 406.47],
]), 2.52, 0.041);

// 1212020365 / 0369 / 0379 show just the paved fork, not its destination.
const forestMouth = pavedWalk(points([
  [-316.1, 383.6], [-322.5, 382.4], [-328.1, 381.4], [-334.7, 380.6],
]), 3.98, 0.03);

// Five planar faces, shared by the visible bank and walking surface. The
// unobserved backs taper into the local datum without a vertical drop.
function bank(center: WorldPoint, yaw: number, half: number, inset: number,
  run: number, crest: number, back: number, height: number) {
  const at = frame(center.x, center.z, yaw), sin = Math.sin(yaw), cos = Math.cos(yaw);
  const top = half - inset;
  function local(x: number, z: number) {
    const dx = x - center.x, dz = z - center.z;
    return { u: dx * cos - dz * sin, v: dx * sin + dz * cos };
  }
  function level(u: number, v: number) {
    return height * Math.max(0, Math.min(1, (half - Math.abs(u)) / inset, v / run, (back - v) / (back - crest)));
  }
  function draw(mesh: WorldMesh) {
    mesh.batch("solid", center);
    const a = at(-half, 0, 0), b = at(half, 0, 0), c = at(half, 0, back), d = at(-half, 0, back);
    const l = at(-top, height, run), r = at(top, height, run);
    const p = at(-top, height, crest), q = at(top, height, crest);
    mesh.quad(a, l, r, b, 0x7f8a50);
    mesh.quad(l, p, q, r, 0x939e65);
    mesh.quad(p, d, c, q, 0x758751);
    mesh.quad(a, d, p, l, 0x7b8b57);
    mesh.quad(r, q, c, b, 0x889662);
  }
  return { center, at, local, level, draw };
}

const tread = 0.34, rise = 0.155, count = 16, run = count * tread;
const halfWidth = 0.84;
// Keep the estimated back slope south of the S8 brick apron (1212020455/0464).
// The lane-facing stair and its crest remain in place.
const slope = bank({ x: -443.98, z: 413.94 }, -0.665, 12.2, 6.4, run, run + 0.96, 9.65, count * rise);
// The inland bank starts behind the rope. The lake, trail and deck retain
// their flat water-relative elevations. No extension to the north shore.
const lakeBank = bank({ x: -673.1, z: 321 }, 1.44, 17, 7, 7.5, 9.3, 17.3, 2.65);
const edenBank = bank({ x: -382.8, z: 446.9 }, -1.57, 5.3, 3.9, 3.2, 4.6, 8.4, 1.8);
// Naver Auvx_H0NLhmq3AJNSteOkg, Feb 2026: three rails on each side.
const bridgeRails = [frame(-451.98, 407.94, -2.203), frame(-449.22, 404.26, -2.203)];
const board = frame(-394.45, 441.64, -1.96);
const mirror = frame(-332.1, 384.35, -1.42);
const edenMirror = frame(-383.18, 452.35, -0.83);
const shelter = frame(-366.3, 531.1, -0.30);
const speedSigns = [
  { x: -333.6, z: 384.8, yaw: -1.4 },
  { x: edenCurbX(507.8) - 0.58, z: 507.8, yaw: 2.91, twoSided: true },
].map(site => ({ ...site, at: frame(site.x, site.z, site.yaw) }));
// 1212020496 / 0509. Align each legend to the viewer's right on that side.
export const westGroundLabels = speedSigns.flatMap(({ x, z, yaw, at, twoSided }) =>
  (twoSided ? [1, -1] : [1]).map((side): WorldLabel => ({
    text: "20", center: at(0, 1.85, -side * 0.085), groundAnchor: { x, z },
    right: [side * Math.cos(yaw), -side * Math.sin(yaw)], width: 0.34, height: 0.24, color: "#272721",
  })));
const forestLamp = frame(-363.03, 571.31, -0.78);
const parkingCorner = frame(-375.65, 521.75, -0.12);
const vergeTrees = [[-370.3, 492.9], [-370.8, 500.1], [-368.1, 507.8], [-366.83, 515.28]];

function rectangle(at: Frame, left: number, right: number, front: number, back: number) {
  return { points: [[left, front], [left, back], [right, back], [right, front]].map(([u, v]) => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  }) };
}
export const westGroundFootprints = [
  rectangle(forestLamp, -0.10, 0.10, -0.10, 0.10),
  rectangle(parkingCorner, -0.72, 0.72, -0.84, 0.84),
  ...vergeTrees.map(([x, z]) => rectangle(frame(x, z), -0.15, 0.15, -0.15, 0.15)),
  ...bridgeRails.map(rail => rectangle(rail, -0.07, 0.07, 0, 9.6)),
  rectangle(board, -0.67, 0.67, -0.05, 0.05),
  rectangle(mirror, -0.06, 0.06, -0.06, 0.06),
  rectangle(edenMirror, -0.06, 0.06, -0.06, 0.06),
  rectangle(shelter, -1.15, 1.15, -0.97, 0.97),
  ...speedSigns.map(({ at }) => rectangle(at, -0.05, 0.05, -0.05, 0.05)),
];

const edenTrail = roads.find(road => road.id === 1124331465)!;

export function westGroundHeight(x: number, z: number) {
  if (x < -652 && x > -678 && z > 300 && z < 343) {
    const { u, v } = lakeBank.local(x, z);
    return lakeBank.level(u, v) || undefined;
  }
  // R49 uses the existing trail ribbon, not the asphalt of the separate
  // access lane. Rodem's kerb and lane take priority where they cross.
  if (x >= -520 && x <= -378 && z >= 451 && z <= 483 &&
      edenTrail.points.some((p, i) => i > 0 && distanceToEdge({ x, z }, edenTrail.points[i - 1], p) <= edenTrail.width / 2)) {
    return 0.023;
  }
  if (z < 378 || z > 453 || x < -496 || x > -282) return undefined;
  const court = facultyForecourtHeight(x, z);
  if (facultyWalk.contains(x, z)) return Math.max(court ?? 0, facultyWalk.height);
  if (court) return court;
  if (z > 441 && x > -392 && x < -382) {
    const { u, v } = edenBank.local(x, z);
    return edenBank.level(u, v) || undefined;
  }
  if (x < -428 && x > -469) {
    const { u, v } = slope.local(x, z);
    if (Math.abs(u) <= halfWidth && v >= 0 && v < run) return rise * (1 + Math.floor(v / tread));
    const level = slope.level(u, v);
    if (level > 0) return level;
  }
  if (facultyLane.contains(x, z)) return facultyLane.height;
  if (gravel.contains(x, z)) return gravel.height;
  if (prayerApproach.contains(x, z)) return prayerApproach.height;
  if (forestMouth.contains(x, z)) return forestMouth.height;
}

function drawStairs(mesh: WorldMesh) {
  const { at } = slope, w = halfWidth;
  mesh.withFinish("lawn", () => slope.draw(mesh));
  // Stop on the bank. No presumed door, upper path or access designation.
  for (let i = 0; i < count; i++) {
    const v = i * tread, end = (i + 1) * tread, low = i * rise, y = (i + 1) * rise;
    mesh.quad(at(-w, low, v), at(-w, y, v), at(w, y, v), at(w, low, v), 0x6d5443);
    mesh.quad(at(-w, y, v), at(-w, y, end), at(w, y, end), at(w, y, v), i % 2 ? 0xa18568 : 0x92735b);
    for (const u of [-w, w]) mesh.triangle(at(u, low, v), at(u, y, v), at(u, y, end), 0x785e49);
  }
  for (const sign of [-1, 1]) {
    const u = sign * w, edge = u + sign * 0.11;
    mesh.quad(at(u, 0.185, 0), at(u, count * rise + 0.185, run),
      at(edge, count * rise + 0.185, run), at(edge, 0.185, 0), 0xab9278);
    for (const x of [u, edge]) mesh.quad(at(x, 0, 0), at(x, 0.185, 0),
      at(x, count * rise + 0.185, run), at(x, count * rise, run), 0x82634d);
  }
  // 0439 looking uphill, 0461 looking across the yard: broken rock band
  // and dense foliage on the shoulder, without changing the stair landing.
  for (const [u, v, r] of [[-10.3, 1.2, 0.65], [-9.12, 1.36, 0.69], [-8.16, 1.22, 0.46],
    [-7.42, 1.03, 0.52], [-6.5, 1.32, 0.48]]) {
    const y = slope.level(u, v);
    mesh.column(at(u, y - 0.28, v), at(u + 0.1, y + 0.38, v), r, r * 0.64, 0xa09780, 3);
  }
  for (const [u, v, r] of [[-1.65, 1.2, 0.56], [1.8, 3.4, 0.78], [-2.3, 4.7, 1.03], [3.4, 1.7, 1.26],
    [-9.56, 3.55, 1.36], [-7.82, 4.87, 1.42], [-6.12, 2.78, 1.24], [-5.95, 5.66, 1.54],
    [-4.07, 6.18, 1.42], [-2.33, 6.35, 1.16], [2.43, 6.52, 1.22]]) {
    const y = slope.level(u, v);
    mesh.column(at(u, y - 0.32, v), at(u, y + r * 1.8, v), r, 0, u < -3 ? 0x57743c : 0x4e6f38, 6);
  }
}

function drawHump(mesh: WorldMesh, at: Frame, width: number) {
  const pitch = width / 10;
  for (let i = 0; i < 10; i++) {
    const x = -width / 2 + i * pitch;
    mesh.quad(at(x, 0.039, 0), at(x + 0.25, 0.039, 1.35), at(x + 0.25 + pitch, 0.039, 1.35),
      at(x + pitch, 0.039, 0), i % 2 ? 0xefe5ce : 0xe6b54c);
  }
}

function drawLane(mesh: WorldMesh) {
  facultyLane.draw(mesh, "asphalt", 0x888681, 0.14);
  // Dry earth and a discontinuous row of stones beside the asphalt.
  mesh.withPaving(pavingAlong("gravel", { x: -395, z: 430 }), () => mesh.floor(points([
    [-409.2, 432.2], [-401.3, 435.3], [-392.3, 436.25], [-386.5, 434.7],
    [-381.5, 429.9], [-384.6, 416], [-393.8, 413.5], [-405.7, 420.7],
  ]), 0.019, 0xbca988));
  drawHump(mesh, frame(-461, 398.5, -2.203), 3.96);
  mesh.batch("solid", facultyLane.points[9]);
  for (const rail of bridgeRails) {
    for (let i = 0; i <= 4; i++) mesh.column(rail(0, 0, i * 2.4), rail(0, 0.86, i * 2.4), 0.054, 0.054, 0xb3b7ae, 4);
    for (const y of [0.22, 0.48, 0.78]) mesh.box(rail, 0, y, 4.8, 0.073, 0.07, 9.65, 0xbcc3ba);
  }
  mesh.batch("solid", facultyLane.points[3]);
  mesh.box(board, 0, 0.75, 0, 1.36, 0.55, 0.065, 0x39789a);
  for (const x of [-0.48, 0.48]) mesh.box(board, x, 0, 0, 0.052, 0.75, 0.052, 0x92968e);
  for (let i = 0; i < 14; i++) {
    const x = -402 + i * 1.06, z = 435.28 + 0.07 * i - Math.abs(i - 10) * 0.13;
    mesh.column([x, -0.02, z], [x, 0.21 + i % 3 * 0.036, z], 0.54, 0.36, 0xb2a997, 4);
  }
}

function drawForks(mesh: WorldMesh) {
  forestMouth.draw(mesh, "asphalt", 0x948e81, 0.13);
  drawHump(mesh, frame(-326.6, 386.8, -1.276), 4.85);
  // 1212020509 / 0516: both bands stop just short of the parallel bays.
  for (const z of [504, 524.5]) drawHump(mesh, frame(edenCurbX(z) + 1.61, z, -Math.atan(edenGrade)), 3.06);
  // Yellow/white runs in 1212021627 (west) and 1212021635 (east).
  drawHump(mesh, frame(-433.18, 471.73, 1.69), 4.42);
  drawHump(mesh, frame(-402.43, 468.29, 1.69), 4.34);
  // Do not extend or reclassify R49 where the actual transition is hidden.
  edenBank.draw(mesh);
  for (let i = 0; i < 8; i++) {
    const u = i - 3.6, v = 0.5 + 0.13 * (i % 3);
    mesh.column(edenBank.at(u, 0, v), edenBank.at(u, 0.61 + v * 0.4, v),
      0.67, 0.51, i % 2 ? 0x978d78 : 0x898376, 5);
  }
  for (const [at, center, height, radius, reflective] of [
    [mirror, forestMouth.points[2], 2.53, 0.44, true], [edenMirror, edenBank.center, 2.53, 0.44, true],
    ...speedSigns.map(s => [s.at, s, 1.85, 0.31, false] as const),
  ] as const) {
    mesh.batch("solid", center);
    mesh.column(at(0, 0, 0), at(0, height, 0), 0.05, 0.042, reflective ? 0xb95d32 : 0x878e87, 4, false);
    const rim = (i: number, r: number, v = -0.06) => at(Math.sin(i * Math.PI / 6) * r, height + Math.cos(i * Math.PI / 6) * r, v);
    const inset = radius - 0.05;
    for (let i = 0; i < 12; i++) {
      mesh.quad(rim(i, inset), rim(i + 1, inset), rim(i + 1, radius), rim(i, radius), reflective ? 0xc2794c : 0xb23c36);
      const color = reflective ? (i < 3 || i > 8 ? 0xbcc6c3 : 0x838f83) : 0xf0eee7;
      mesh.triangle(rim(i, inset), rim(i + 1, inset), at(0, height, reflective ? -0.18 : -0.06), color);
      if ("twoSided" in center && center.twoSided) {
        mesh.quad(rim(i, radius, 0.06), rim(i + 1, radius, 0.06), rim(i + 1, inset, 0.06), rim(i, inset, 0.06), 0xb23c36);
        mesh.triangle(rim(i + 1, inset, 0.06), rim(i, inset, 0.06), at(0, height, 0.06), color);
      }
    }
  }
  mesh.batch("solid", forestMouth.points[2]);
  for (let i = 0; i < 6; i++) {
    const x = -332.3 - i * 0.75, z = 383.35 - i * 0.09;
    mesh.column([x, 0, z], [x, 0.32 + i % 3 * 0.064, z], 0.49, 0.33, 0x9f9987, 4);
  }
  // Low green edge beneath the two rows of trees behind the east rope.
  mesh.batch("solid", lakeBank.center);
  for (let i = 0; i < 11; i++) {
    const u = i * 2.43 - 12, v = 2.1 + Math.sin(i), y = lakeBank.level(u, v);
    mesh.column(lakeBank.at(u, y - 0.34, v), lakeBank.at(u, y + 0.64, v), 1.45, 0.47,
      i % 2 ? 0x608044 : 0x76934b, 5);
  }
}

// One representative roofed table visible behind the parking row in
// 1212020513 / 0516. The seat count under the canopy is not surveyed.
function drawSamuelShelter(mesh: WorldMesh) {
  const at = shelter;
  mesh.batch("solid", { x: -366.3, z: 531.1 });
  mesh.box(at, 0, 0.72, 0, 2.29, 0.085, 0.79, 0x785a45);
  for (const side of [-1, 1]) {
    mesh.box(at, 0, 0.41, side * 0.78, 2.29, 0.078, 0.36, 0x866347);
    for (const x of [-1.05, 1.05]) {
      mesh.box(at, x, 0, side * 0.81, 0.081, 2.02, 0.081, 0x574f45);
    }
    mesh.box(at, side * 0.79, 0, 0, 0.14, 0.73, 0.44, 0x5b5045);
    mesh.quad(at(-1.46, 2, side * 1.25), at(-0.72, 2.47, 0),
      at(0.72, 2.47, 0), at(1.46, 2, side * 1.25), 0x536255);
    mesh.triangle(at(side * 1.46, 2, -1.25), at(side * 0.72, 2.47, 0), at(side * 1.46, 2, 1.25), 0x495346);
  }
}

function drawEdenVerge(mesh: WorldMesh) {
  // 1212020492 / 0496 / 0501. Leave the painted bay, crosswalk and forest
  // path clear. The observed overlapping crowns do not establish tree count.
  for (const [i, [x, z]] of vergeTrees.entries()) {
    const at = frame(x, z);
    mesh.batch("shadow", { x, z });
    mesh.quad(at(-5.4, 0.07, -2.1), at(-3.3, 0.07, 4.7), at(3.8, 0.07, 3.4), at(3.6, 0.07, -3.9), 0x293b29);
    mesh.batch("solid", { x, z });
    mesh.column(at(0, 0, 0), at(-0.33, 5.9, 0), 0.18, 0.09, 0x685947);
    for (const [u, v, y, r] of [[-0.6, 0.2, 5.8, 5.2], [-2.2, 1.1, 4.3, 2.55], [1.4, -1.7, 4.6, 3.2]]) {
      mesh.column(at(u, y - 1.43, v), at(u, y, v), 0.6, r, 0x365638, 7, false);
      mesh.column(at(u, y, v), at(u + 0.5, y + 2.14, v), r, r * 0.48, i % 2 ? 0x53723f : 0x476841, 7);
    }
    for (let j = -2; j <= 2; j++) mesh.column(at(0, 0, j * 1.35), at(0, 0.5 + 0.12 * Math.cos(i + j), j * 1.35),
      1.22, 0.71, j % 2 ? 0x567d3e : 0x648047, 6);
  }
  mesh.batch("solid", { x: -375.65, z: 521.75 });
  const at = parkingCorner;
  mesh.box(at, 0, 0, 0, 1.5, 0.2, 2.0, 0xb0ada2);
  mesh.column(at(0, 0.15, 0), at(0, 0.81, 0), 0.71, 1.01, 0x426535, 9, false);
  mesh.column(at(0, 0.81, 0), at(0, 1.78, 0), 1.01, 0.64, 0x59783d, 9, false);
  mesh.column(at(0, 1.78, 0), at(0, 2.09, 0), 0.64, 0.22, 0x779445, 9);

  // 1212020525 / 0529. A short kerb behind the first parallel bay and a
  // curved neck facing out from the forest edge.
  const lamp = forestLamp;
  mesh.batch("solid", { x: -363.03, z: 571.31 });
  mesh.box(lamp, 2.25, 0, 0.38, 4.8, 0.145, 0.17, 0xb6b6a8);
  mesh.box(lamp, 0, 0, 0, 0.24, 0.53, 0.24, 0x787f7f);
  mesh.column(lamp(0, 0.52, 0), lamp(0, 4.14, 0), 0.077, 0.055, 0xabb2b0);
  const neck = [[0, 4.14], [0.10, 4.38], [0.33, 4.53], [0.62, 4.47], [0.82, 4.25]];
  for (let i = 1; i < neck.length; i++) {
    const [a, y] = neck[i - 1], [b, h] = neck[i];
    mesh.column(lamp(0, y, a), lamp(0, h, b), 0.046, 0.046, 0xc1c7c3, 5, false);
  }
  mesh.column(lamp(0, 4.14, 0.82), lamp(0, 4.27, 0.82), 0.27, 0.1, 0x777e79, 9);
  mesh.column(lamp(0, 3.95, 0.82), lamp(0, 4.14, 0.82), 0.11, 0.23, 0xd2e3df, 9);
}

export function drawWestGround(mesh: WorldMesh) {
  drawEdenVerge(mesh);
  drawLane(mesh);
  drawStairs(mesh);
  prayerApproach.draw(mesh, "concrete", 0xc0b29e, 0.11);
  gravel.draw(mesh, "gravel", 0xc2b79e);
  lakeBank.draw(mesh);
  drawForks(mesh);
  drawSamuelShelter(mesh);
  const summit = { x: -341.6, z: 440.7 }, at = frame(summit.x, summit.z, 0.2);
  mesh.batch("solid", summit);
  mesh.box(at, 0, 0.63, 0.29, 0.82, 0.39, 0.33, 0x857869);
  mesh.box(at, 0, 1.02, 0.29, 0.062, 0.92, 0.062, 0x735339);
  mesh.box(at, 0, 1.58, 0.29, 0.68, 0.06, 0.07, 0x735339);
}
