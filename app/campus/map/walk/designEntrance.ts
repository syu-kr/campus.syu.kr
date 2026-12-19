import { artDesignBuilding, artDesignEastWall } from "./artDesignGeometry";
import geometry from "./campus-geometry.json";
import type { WorldPoint } from "./campusWorld";
import { greenhouseAsphalt } from "./eastParking";
import { roundedCrown } from "./eastPlanting";
import { insideRing } from "./groundMovement";
import { pavedWalk } from "./pavedWalk";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// Kakao 1212021272/1212021276 (June 2026) show the east glass door and raised
// apron below the violet stair enclosure. VR 19 identifies the neighbouring
// green shelters as roadside accessible bays. Dimensions are photo fits.
const designId = 382309967;
const mappedOutline = geometry.buildings.find(({ id }) => id === designId)!.nodes;
// The registered east corners align with the road and roof edge. Keep the
// mapped west recess visible in the school plan and the aerial photograph.
const [nx, nz] = [-94.51, 684.59], [sx, sz] = [-90.54, 657.20];
const [, , , [, westX, westZ]] = mappedOutline;
export const designBuilding = {
  id: designId,
  height: 10.75,
  points: [
    { x: nx, z: nz }, { x: sx, z: sz },
    ...mappedOutline.slice(3).map(([, x, z]) => ({ x, z })),
  ],
};
export const designRoofEaveHeight = 8.5;
const doorZ = 667.2;
const eastWallX = (z: number) => sx + (nx - sx) * ((z - sz) / (nz - sz));
const origin = { x: eastWallX(doorZ), z: doorZ };
const yaw = Math.atan2(-(nz - sz), nx - sx);
const at = frame(origin.x, origin.z, yaw);
const asPoint = ([x, , z]: Vertex): WorldPoint => ({ x, z });
const local = (u: number, v: number) => asPoint(at(u, 0, v));
const rectangle = (f: Frame, left: number, right: number, back: number, front: number) =>
  [f(left, 0, back), f(left, 0, front), f(right, 0, front), f(right, 0, back)].map(asPoint);

const landing = 0.36, roadHeight = 0.035, apronStart = -5.85, landingStart = -0.9;
const left = -3.4, right = 2.2;
const roadWalk = [
  { x: -89.6, z: 629.2 }, { x: -83.1, z: 631.8 }, { x: -81.2, z: 642.25 },
  { x: -86.8, z: 652.4 }, { x: -88.8, z: 670.3 }, { x: -89.2, z: 677.4 },
  { x: eastWallX(676.2), z: 676.2 }, { x: eastWallX(667.8), z: 667.8 }, { x: -92.1, z: 651.6 }, { x: -91.0, z: 640.2 },
];
const apron = rectangle(at, left, right, apronStart, 0);
const startPoint = { x: -89.2, z: 651.8 };
const door = local(0, -0.52);
export const designEntrance = {
  start: {
    ...startPoint, yaw: Math.atan2(door.x - startPoint.x, door.z - startPoint.z), pitch: -0.045,
  },
  door,
  approach: [startPoint, { x: -90.1, z: 658 }, local(-1, apronStart - 0.35),
    local(-0.5, -3.75), local(0, -1.1), door],
};

// VR 19 and the June 2026 Kakao 1212021268 view show this separate lower
// door behind the green bays. The 109 classroom plan does not dimension it.
const southYaw = -Math.atan2(sz - westZ, sx - westX);
const southX = -107.35;
const southZ = westZ + (sz - westZ) * (southX - westX) / (sx - westX);
const southAt = frame(southX, southZ, southYaw);
export const designSouthLabel: WorldLabel = {
  text: "Design Hall  디자인관", center: southAt(7.62, 5.25, -0.225),
  right: [Math.cos(southYaw), -Math.sin(southYaw)], width: 4.68, height: 0.34, color: "#faf8e9",
};
const southPoint = (u: number, v: number) => asPoint(southAt(u, 0, v));
const southApproach = [{ x: -90.8, z: 647.15 }, { x: -96.1, z: 648.13 },
  southPoint(3.75, -4.2), southPoint(0, -3.2), southPoint(0, -0.49)];
const [southStart, southAhead] = southApproach;
export const designSouthEntrance = {
  start: { ...southStart, yaw: Math.atan2(southAhead.x - southStart.x, southAhead.z - southStart.z), pitch: -0.045 },
  door: southApproach[southApproach.length - 1], approach: southApproach,
};
// S9 skirts the north-west corner of the round bed. The western reach
// retains its original alignment under the canopy.
export const designSidePath = {
  points: [[-135, 648], [-130, 646], [-101, 651], [-98.45, 654.16], [-96, 655]] as const,
  width: 2.3, color: 0xc4bcae,
};
const [west, bend, aisle] = designSidePath.points.map(([x, z]) => ({ x, z }));
const seamX = -116.2;
const designWestWalk = pavedWalk([west, bend, {
  x: seamX, z: bend.z + (seamX - bend.x) * (aisle.z - bend.z) / (aisle.x - bend.x),
}], designSidePath.width, 0.05);

// Kakao 1268 and VR 19 show continuous asphalt from the sheltered
// bays to the lower arches. The pale square blocks are on the terrace.
const courtHeight = roadHeight + 0.004;
const southPaving = [
  { x: -90.2, z: 646.2 }, { x: -89.7, z: 649.7 }, { x: sx, z: sz },
  southPoint(-9.26, 0), ...artDesignBuilding.points.slice(1, 7), { x: -97.3, z: 640.4 },
];
const southApron = rectangle(southAt, -2.16, 2.16, -2.34, 0);
const southLanding = 0.13;

function southGrade(v: number) {
  return courtHeight + (southLanding - courtHeight) * Math.max(0, Math.min(1, (v + 2.34) / 1.60));
}

function grade(v: number) {
  return roadHeight + (landing - roadHeight) * Math.max(0, Math.min(1, (v - apronStart) / (landingStart - apronStart)));
}

// Kakao 1212021284 (191°, -22°) and 1212021276 (314°, -18°), June 2026.
// Two adjacent flights meet on a rounded landing. Heights, tread counts
// and the widths of the flights are photo fits, not surveyed dimensions.
const deckY = 4.12, deckLeft = 0.85, upperDoorU = 1.52;
const stairFront = -4.08, stairBack = -0.16, divider = (stairFront + stairBack) / 2;
// Fit the return inside the apron, clear of the animal lab approach to the north.
const turnU = 5.44, turnRadius = (stairBack - stairFront) / 2;
const outerLane = (stairFront + divider) / 2, innerLane = (divider + stairBack) / 2;
const turnY = 2.15, stepCount = 12, run = (turnU - right) / stepCount;
const flights = [
  { start: right, end: turnU, low: grade(outerLane), high: turnY, front: stairFront, back: divider },
  { start: turnU, end: right, low: turnY, high: deckY, front: divider, back: stairBack },
];
const turnArc = Array.from({ length: 11 }, (_, i) => {
  const angle = i * Math.PI / 10;
  return { u: turnU + turnRadius * Math.sin(angle), v: divider - turnRadius * Math.cos(angle) };
});
const turnLanding = turnArc.map(({ u, v }) => local(u, v));
const treads = flights.flatMap(({ start, end, low, high, front, back }) =>
  Array.from({ length: stepCount }, (_, i) => {
    const du = Math.sign(end - start) * run;
    const rise = (high - low) / stepCount;
    const a = start + i * du, b = a + du;
    return { a, b, front, back, y: low + (i + 1) * rise, rise };
  }));

// The west part of the upper deck projects above the original ground entrance.
// Keep the upper walking strip on the door side of that entrance, with no overlap.
export const designUpperEntrance = {
  approach: [...designEntrance.approach.slice(0, 3), local(0, outerLane),
    local(right - 0.4, outerLane), local(turnU + 0.78, outerLane),
    local(turnU + 0.78, innerLane), local(upperDoorU, innerLane), local(upperDoorU, -0.58)],
};

export function designEntranceHeight(x: number, z: number) {
  if (x < -136 || x > -80 || z < 629 || z > 678) return undefined;
  if (x < -116) {
    // The court is drawn last at the material joint.
    if (x > -117 && insideRing(x, z, southPaving)) return courtHeight;
    return designWestWalk.contains(x, z) ? designWestWalk.height : undefined;
  }
  const u = (x - origin.x) * Math.cos(yaw) - (z - origin.z) * Math.sin(yaw);
  const v = (x - origin.x) * Math.sin(yaw) + (z - origin.z) * Math.cos(yaw);
  if (u >= deckLeft && u < right && v >= divider && v <= 0) return deckY;
  if (u >= turnU && insideRing(x, z, turnLanding)) return turnY;
  if (u >= right && u <= turnU && v >= stairFront && v <= stairBack) {
    const step = treads.find(t => v >= t.front && v <= t.back && u >= Math.min(t.a,t.b) && u <= Math.max(t.a,t.b));
    if (step) return step.y;
  }
  if (insideRing(x, z, apron)) return grade(v);
  if (insideRing(x, z, southApron)) return southGrade((x - southX) * Math.sin(southYaw) + (z - southZ) * Math.cos(southYaw));
  if (insideRing(x, z, southPaving)) return courtHeight;
  if (insideRing(x, z, roadWalk)) return roadHeight;
}

// VR 19 (-70°) and Kakao 1268 (300°/309°): two shelters in front of
// the narrow stair windows, not embedded in the adjacent north wall.
// Keep the east door steps clear of the returning brick planter.
const [gableStart, gableEnd] = artDesignEastWall;
const gable = frame(gableStart.x, gableStart.z,
  -Math.atan2(gableEnd.z - gableStart.z, gableEnd.x - gableStart.x));
const shelterFrames = [1.25, 7.78].map((u): Frame => (x, y, z) => gable(u - z, y, x - 3.15));
const shelterPosts = [-2.27, 2.27];
const bayBed = [
  [3.1, -0.03], [3.1, -1.45], [6.7, -1.45], [7.38, -1.29], [7.92, -0.84],
  [8.23, -0.16], [8.29, 0.4], [8.29, 3.27], [6.7, 3.27], [6.7, -0.03],
].map(([u, v]) => asPoint(gable(u, 0, v)));
// 1212021268: the rounded planter between the green bays and the incline
// is distinct from the triangular lawn across the greenhouse turn.
const fork = frame(-95.6, 652.35);
const forkBed = Array.from({ length: 14 }, (_, i) => asPoint(fork(
  2.28 * Math.cos(i * Math.PI / 7), 0, 1.93 * Math.sin(i * Math.PI / 7))));
export const designEntranceFootprints = [
  { points: forkBed },
  { points: rectangle(at, right, right + 0.09, apronStart, stairFront) },
  { points: rectangle(at, right, turnU, stairFront - 0.04, stairFront + 0.04) },
  { points: rectangle(at, right, turnU, divider - 0.04, divider + 0.04) },
  ...shelterFrames.flatMap(f => shelterPosts.map(v => ({ points: rectangle(f, 0.95, 1.17, v - 0.12, v + 0.12) }))),
  { points: bayBed },
];

function face(mesh: WorldMesh, l: number, r: number, base: number, top: number, outset: number, color: number) {
  mesh.quad(at(l, base, outset), at(l, top, outset), at(r, top, outset), at(r, base, outset), color);
}

function thinPost(mesh: WorldMesh, f: Frame, u: number, v: number, y: number, height: number, half: number, color: number) {
  mesh.quad(f(u - half, y, v), f(u - half, y + height, v), f(u + half, y + height, v), f(u + half, y, v), color);
  mesh.quad(f(u, y, v - half), f(u, y + height, v - half), f(u, y + height, v + half), f(u, y, v + half), color);
}

function shadeBays(mesh: WorldMesh) {
  const bed = (i: number, h: number): Vertex => [bayBed[i].x, h, bayBed[i].z];
  for (let i = 0; i < bayBed.length - 1; i++)
    mesh.quad(bed(i, 0.03), bed(i, 0.36), bed(i + 1, 0.36), bed(i + 1, 0.03), 0x905f4e);
  mesh.withFinish("greenery", () => {
    mesh.floor(bayBed, 0.81, 0x82a74f);
    for (let i = 0; i < bayBed.length - 1; i++)
      mesh.quad(bed(i, 0.36), bed(i, 0.81), bed(i + 1, 0.81), bed(i + 1, 0.36), 0x628442);
  });
  for (const f of shelterFrames) {
    mesh.floor(rectangle(f, -1.31, 1.31, -2.5, 2.5), 0.047, 0x678881);
    for (const u of [-1.34, 1.34]) mesh.floor(rectangle(f, u - 0.042, u + 0.042, -2.5, 2.5), 0.054, 0xe4dfc9);
    for (const v of shelterPosts) thinPost(mesh, f, 1.06, v, 0.047, 2.56, 0.045, 0xbcbdb0);
    const roof = [[-1.46, 2.57], [-0.7, 2.75], [0.1, 2.81], [0.84, 2.74], [1.44, 2.56]];
    for (let i = 1; i < roof.length; i++) {
      const [lu, ly] = roof[i - 1], [ru, ry] = roof[i];
      mesh.quad(f(lu, ly, -2.58), f(lu, ly, 2.58), f(ru, ry, 2.58), f(ru, ry, -2.58), 0x79a69a);
    }
    for (const [u, inside] of [[-1.462, -1.398], [1.452, 1.388]]) {
      mesh.quad(f(u, 2.55, -2.6), f(u, 2.637, -2.6), f(u, 2.637, 2.6), f(u, 2.55, 2.6), 0xc8c9b2);
      mesh.quad(f(u, 2.637, -2.6), f(u, 2.637, 2.6), f(inside, 2.637, 2.6), f(inside, 2.637, -2.6), 0xc8c9b2);
    }
  }
}

// Kakao 1276, looking west, and 1268, looking up from the lower court.
// This terrace is over the archways. It shares a plan projection with the
// lower door and S9, so it must not override their walking height.
function southTerrace(mesh: WorldMesh, west: number, east: number) {
  const f = southAt, edge = -3.12, top = 3.04;
  mesh.box(f, (west + east) / 2, top - 0.16, edge / 2, east - west, 0.16, -edge, 0xe4e5dc);
  mesh.quad(f(west, 2.88, edge), f(east, 2.88, edge), f(east, 2.88, 0), f(west, 2.88, 0), 0xb7b6ae);
  mesh.withPaving(pavingAlong("squareBlock", southPoint(west, edge), southPoint(east, edge)), () =>
    mesh.quad(f(west, top + 0.01, edge), f(west, top + 0.01, 0),
      f(east, top + 0.01, 0), f(east, top + 0.01, edge), 0xd3c6ac));
  const rail = (l: number, r: number, y: number, h: number) =>
    mesh.quad(f(l, y, edge), f(l, y + h, edge), f(r, y + h, edge), f(r, y, edge), 0x909e68);
  const railEnd = east - 4.2;
  for (const y of [3.37, 3.66, 3.95]) rail(west, railEnd, y, 0.044);
  for (let u = west + 0.12; u < railEnd; u += 1.76) rail(u, u + 0.046, top, 0.95);
  rail(railEnd - 0.05, railEnd, top, 0.95);
  // At the east mouth the pale side wall rises to meet the rail. A
  // dark post stands on the terrace, not on the driveway below.
  mesh.quad(f(railEnd, top, edge), f(railEnd, 3.24, edge),
    f(east, 3.91, edge), f(east, top, edge), 0xe1e1d7);
  const post = (y: number) => f(east - 0.23, y, -1.96);
  mesh.column(post(top), post(3.58), 0.07, 0.07, 0x383b34, 5, false);
  mesh.column(post(3.58), post(3.72), 0.07, 0.07, 0xbec5b5, 5, false);
  mesh.column(post(3.72), post(3.86), 0.07, 0.07, 0x383b34, 5);
  // Keep the centre aisle open. Only the visible run of tables is modelled.
  for (const u of [8.5, 5.4, 2.3, -0.8]) {
    mesh.quad(f(u - 1.38, 3.79, -2.99), f(u - 1.38, 3.79, -2.23),
      f(u + 1.38, 3.79, -2.23), f(u + 1.38, 3.79, -2.99), 0xe4e6d8);
    for (const x of [u - 1, u + 1])
      mesh.quad(f(x, top, -2.91), f(x, 3.79, -2.91), f(x, 3.79, -2.31), f(x, top, -2.31), 0x485457);
  }
}

function southDoor(mesh: WorldMesh) {
  const f = southAt;
  // The lower arches sit in front of the generic wall's glass and sill bands.
  const facade: Frame = (u, y, v) => f(u, y, v - 0.12);
  const face = (left: number, right: number, bottom: number, top: number, v: number, color: number) => {
    mesh.quad(facade(left, bottom, v), facade(left, top, v), facade(right, top, v), facade(right, bottom, v), color);
  };
  for (const [a, b] of [[-2.34, -0.74], [-0.74, -0.014]]) {
    mesh.quad(f(-2.16, southGrade(a), a), f(-2.16, southGrade(b), b), f(2.16, southGrade(b), b), f(2.16, southGrade(a), a), 0xbeb7aa);
  }
  // 1212021268, 325°. The arched basement has two storeys of metal
  // cladding above it. Both glazing rows sit behind the same green ribs.
  const west = (westX - southX) / Math.cos(southYaw), east = (sx - southX) / Math.cos(southYaw);
  face(west, east, 0, 3.04, -0.028, 0xe4e5dc);
  face(west, east, 3.04, designRoofEaveHeight, -0.028, 0xb5c1c2);
  for (const y of [5.44, 8.32]) face(west, east, y, y + 0.18, -0.07, 0x9fae71);
  face(west, east, 4.96, 5.44, -0.066, 0x9fae71);
  for (const y of [3.48, 6.63]) {
    face(west + 0.22, east - 0.22, y, y + 1.22, -0.046, 0x6b888e);
    for (const h of [0, 0.38, 0.77, 1.21])
      face(west + 0.22, east - 0.22, y + h, y + h + 0.056, -0.061, 0xd4ded8);
    for (let u = -11.1; u < east - 0.2; u += 0.68)
      face(u, u + 0.058, y, y + 1.22, -0.063, 0xd4ded8);
  }
  for (const u of [-11.1, -6.6, -2.1, 2.12, 10.96, east - 0.16])
    mesh.box(facade, u, 3.02, -0.18, 0.22, 5.71, 0.36, 0xa5b875);
  face(-2.02, 2.04, 3.04, 4.98, -0.096, 0x34494a);
  face(-0.035, 0.035, 3.04, 4.98, -0.11, 0xa2ada4);
  mesh.box(facade, 0, 5.02, -0.8, 4.32, 0.13, 1.6, 0x718d76);
  southTerrace(mesh, west, east);
  for (const [u, width] of [[-8.8, 3.69], [-4.35, 3.65], [0, 3.36], [4.24, 3.84], [8.73, 4.0], [13.21, 3.98]]) {
    const left = u - width / 2, right = u + width / 2;
    const sill = u === 0 ? southLanding : 0.74;
    face(left, right, sill, 2.35, -0.048, 0x52645e);
    mesh.quad(facade(left, 2.35, -0.048), facade(left + 0.34, 2.74, -0.048),
      facade(right - 0.34, 2.74, -0.048), facade(right, 2.35, -0.048), 0x52645e);
    face(left, right, 2, 2.06, -0.062, 0xb1b8ac);
    if (u !== 0) {
      face(left, right, 1.39, 1.46, -0.062, 0xc7d0c8);
      for (const x of [u - width / 4, u + width / 4])
        face(x - 0.035, x + 0.035, 1.39, 2.7, -0.068, 0xc7d0c8);
    }
    face(u - 0.034, u + 0.034, sill, 2.72, -0.068, 0xb1b8ac);
  }
  for (const u of [-0.13, 0.13]) face(u - 0.023, u + 0.023, 0.94, 1.37, -0.088, 0xbcc1b4);
}

function eastStairEnclosure(mesh: WorldMesh) {
  const violet = 0x92779d, silver = 0xcdd4ce;
  const rail = (u: number, v: number, y: number, x: number, z: number, top: number) => {
    thinPost(mesh, at, u, v, y, 0.96, 0.033, violet);
    for (const h of [0.12, 0.4, 0.67, 0.96]) {
      mesh.quad(at(u, y + h, v), at(x, top + h, z), at(x, top + h - 0.042, z), at(u, y + h - 0.042, v), violet);
    }
  };
  // The pale frames at the south end are glazing. On the north side
  // the canopy continues over open rails, with the door on the metal wall.
  mesh.box(at, (right - 0.55) / 2, deckY - 0.29, divider, right + 0.55, 0.29, turnRadius * 2, violet);
  mesh.box(at, -0.49, 0.15, -4.01, 0.15, deckY - 0.15, 0.15, violet);
  mesh.box(at, 2.14, 0.09, -4.01, 0.13, deckY - 0.09, 0.13, violet);
  const roofY = deckY + 2.56;
  mesh.box(at, 3.2, roofY, divider, 8.02, 0.08, 4.24, 0xdfe2d9);
  for (const u of [-0.61, 1.26, 3.13, 5, 6.87]) {
    mesh.box(at, u, roofY - 0.09, divider, 0.063, 0.09, 4.23, 0x778484);
  }
  for (const v of [-4.23, divider, -0.16]) {
    mesh.box(at, 3.2, roofY - 0.07, v, 8.02, 0.07, 0.06, 0x778484);
  }
  for (const u of [-0.55, 1.99, turnU]) {
    thinPost(mesh, at, u, stairFront, u < turnU ? deckY : turnY, roofY - (u < turnU ? deckY : turnY), 0.038, silver);
  }
  const end = -0.55;
  mesh.quad(at(end, deckY, stairFront), at(end, roofY, stairFront),
    at(end, roofY, stairBack), at(end, deckY, stairBack), 0x72949a);
  for (let i = 0; i <= 4; i++) {
    const v = stairFront + i * (stairBack - stairFront) / 4;
    thinPost(mesh, at, end - 0.035, v, deckY, roofY - deckY, 0.036, silver);
    if (i < 4) rail(end - 0.06, v, deckY, end - 0.06, v + turnRadius / 2, deckY);
  }
  rail(end, stairFront, deckY, right, stairFront, deckY);
  rail(right, stairFront, deckY, right, divider, deckY);
  face(mesh, upperDoorU - 0.73, upperDoorU + 0.73, deckY, deckY + 2.36, -0.206, silver);
  face(mesh, upperDoorU - 0.66, upperDoorU + 0.66, deckY, deckY + 2.29, -0.225, 0x225355);
  face(mesh, upperDoorU - 0.64, upperDoorU + 0.64, deckY + 2.02, deckY + 2.07, -0.24, silver);
  mesh.box(at, upperDoorU + 0.44, deckY + 0.78, -0.29, 0.044, 0.5, 0.072, 0xd2d6ca);

  for (const { a, b, y, front, back, rise } of treads) {
    mesh.quad(at(a, y, front), at(a, y, back), at(b, y, back), at(b, y, front), 0xb89eaf);
    mesh.quad(at(a, y - rise, front), at(a, y, front), at(a, y, back), at(a, y - rise, back), violet);
  }
  for (const { start, end, low, high, front, back } of flights) {
    mesh.quad(at(start, low - 0.06, front), at(end, high - 0.06, front),
      at(end, high - 0.06, back), at(start, low - 0.06, back), 0x675878);
    for (const v of [front, back]) {
      mesh.quad(at(start, low - 0.09, v), at(end, high - 0.09, v),
        at(end, high + 0.17, v), at(start, low + 0.17, v), violet);
      rail(start, v, low, end, v, high);
      for (let i = 1; i <= 4; i++) {
        thinPost(mesh, at, start + (end - start) * i / 4, v, low + (high - low) * i / 4, 0.96, 0.03, violet);
      }
    }
  }
  mesh.floor(turnLanding, turnY, 0xd8c795);
  mesh.column(at(turnU + 0.49, 0.03, divider), at(turnU + 0.49, turnY, divider), 0.2, 0.2, violet, 8, false);
  for (let i = 1; i < turnArc.length; i++) {
    const a = turnArc[i - 1], b = turnArc[i];
    rail(a.u, a.v, turnY, b.u, b.v, turnY);
    mesh.quad(at(a.u, turnY - 0.23, a.v), at(b.u, turnY - 0.23, b.v),
      at(b.u, turnY, b.v), at(a.u, turnY, a.v), violet);
  }
  rail(right, apronStart + 0.04, grade(apronStart), right, stairFront, grade(stairFront));
}

export function drawDesignRoof(mesh: WorldMesh) {
  const [northEast, southEast, southWest, notchIn, notchOut, northWest] = designBuilding.points;
  const notchSlope = (notchIn.z - notchOut.z) / (notchIn.x - notchOut.x);
  // The roof panels meet over the photographed change in the west outline.
  const split = (notchIn.z - southEast.z + notchSlope * (southEast.x - notchIn.x)) /
    (northEast.z - southEast.z - notchSlope * (northEast.x - southEast.x));
  const eave = designRoofEaveHeight, rise = designBuilding.height - eave;
  const heightAt = (t: number) => eave + Math.sin(t * Math.PI) * rise;
  const along = (a: WorldPoint, b: WorldPoint, t: number, y: number): Vertex =>
    [a.x + (b.x - a.x) * t, y, a.z + (b.z - a.z) * t];
  const sections = [...Array.from({ length: 17 }, (_, i) => i / 16), split].sort((a, b) => a - b);
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1], b = sections[i];
    const north = a >= split;
    const westStart = north ? notchOut : southWest, westEnd = north ? northWest : notchIn;
    const x = north ? (a - split) / (1 - split) : a / split;
    const y = north ? (b - split) / (1 - split) : b / split;
    const eastA = along(southEast, northEast, a, heightAt(a)), eastB = along(southEast, northEast, b, heightAt(b));
    const westA = along(westStart, westEnd, x, heightAt(a)), westB = along(westStart, westEnd, y, heightAt(b));
    mesh.quad(eastA, westA, westB, eastB, 0xc4ccc7);
    mesh.quad(along(southEast, northEast, a, eave), eastA, eastB, along(southEast, northEast, b, eave), 0x9fa8a7);
    mesh.quad(along(westStart, westEnd, y, eave), westB, westA, along(westStart, westEnd, x, eave), 0x8f9a98);
  }
  mesh.quad(along(notchOut, notchIn, 0, eave), along(notchOut, notchIn, 0, heightAt(split)),
    along(notchOut, notchIn, 1, heightAt(split)), along(notchOut, notchIn, 1, eave), 0x8f9a98);
}

// VR 20 shows the two window bands behind the ribs. Use the June 2026
// colour visible from the opposite lab planter (Kakao 1212021288).
function northRibs(mesh: WorldMesh) {
  const nw = designBuilding.points.at(-1)!;
  const f = frame(nx, nz, Math.atan2(nz - nw.z, nw.x - nx));
  const span = Math.hypot(nx - nw.x, nz - nw.z);
  const panel = (l: number, r: number, low: number, high: number, d: number, color: number) =>
    mesh.quad(f(l, low, d), f(l, high, d), f(r, high, d), f(r, low, d), color);
  panel(0, span, 0, designRoofEaveHeight, -0.12, 0xaebbb8);
  for (const y of [1.06, 5.08]) {
    panel(0, span, y, y + 1.91, -0.14, 0x4d6061);
    for (const h of [0.67, 1.28]) panel(0, span, y + h, y + h + 0.055, -0.15, 0x98aba4);
  }
  panel(0, span, 3.58, 4.03, -0.16, 0x7f9759);
  for (let i = 0; i < 10; i++) {
    const u = span * i / 10;
    for (let j = 1; j < 3; j++) {
      const x = u + span * j / 30;
      panel(x, x + 0.06, 1.06, 2.97, -0.16, 0x98aba4);
      panel(x, x + 0.06, 5.08, 6.99, -0.16, 0x98aba4);
    }
    panel(u, u + 0.22, 0, designRoofEaveHeight, -0.55, 0x97ab6a);
    mesh.quad(f(u, 0, -0.55), f(u, designRoofEaveHeight, -0.55),
      f(u, designRoofEaveHeight, -0.12), f(u, 0, -0.12), 0x778c55);
    mesh.quad(f(u + 0.22, 0, -0.55), f(u + 0.22, designRoofEaveHeight, -0.55),
      f(u + 0.22, designRoofEaveHeight, -0.12), f(u + 0.22, 0, -0.12), 0x778c55);
  }
}

export function drawDesignEntrance(mesh: WorldMesh) {
  designWestWalk.draw(mesh, "slab", designSidePath.color);
  const { paving, color } = greenhouseAsphalt;
  mesh.withPaving(paving, () => {
    mesh.floor(roadWalk, roadHeight, color);
    mesh.floor(southPaving, courtHeight, color);
    mesh.floor([{ x: -92.2, z: 651.0 }, { x: eastWallX(sz), z: sz }, { x: eastWallX(667.75), z: 667.75 },
      { x: -86.0, z: 667.78 }, { x: -90.1, z: 653.7 }], 0.027, color);
  });
  mesh.batch("solid", origin);
  mesh.floor(forkBed, 0.55, 0x838649);
  for (const [i, a] of forkBed.entries()) {
    const b = forkBed[(i + 1) % forkBed.length];
    mesh.quad([a.x, 0, a.z], [a.x, 0.56, a.z], [b.x, 0.56, b.z], [b.x, 0, b.z], 0x945f48);
    mesh.quad([a.x, 0.56, a.z], [a.x, 0.64, a.z], [b.x, 0.64, b.z], [b.x, 0.56, b.z], 0xb27b61);
  }
  mesh.column(fork(0, 0.55, 0), fork(0.32, 4.3, 0), 0.22, 0.14, 0x75604e, 6, false);
  mesh.withFinish("greenery", () => {
    roundedCrown(mesh, fork, [0, 0.69, 0], 2.28, 0.43, 1.90, 0.12);
    roundedCrown(mesh, fork, [-0.67, 4.08, -0.94], 2.45, 1.96, 1.55, 0.42);
    roundedCrown(mesh, fork, [1.02, 4.58, -0.76], 2.26, 2.18, 1.52, 0.19);
  });
  shadeBays(mesh);
  southDoor(mesh);
  northRibs(mesh);
  for (const [a, b] of [[apronStart, landingStart], [landingStart, -0.01]]) {
    mesh.quad(at(left, grade(a), a), at(left, grade(b), b), at(right, grade(b), b), at(right, grade(a), a), 0xd3c8ab);
    mesh.quad(at(right, roadHeight, a), at(right, grade(a) + 0.02, a), at(right, grade(b) + 0.02, b), at(right, roadHeight, b), 0xbab7ab);
  }
  for (let v = apronStart + 0.35; v < -0.11; v += 0.42) {
    mesh.quad(at(left, grade(v) + 0.007, v), at(left, grade(v + 0.016) + 0.007, v + 0.016),
      at(right, grade(v + 0.016) + 0.007, v + 0.016), at(right, grade(v) + 0.007, v), 0xb9b49c);
  }
  const length = Math.hypot(nx - sx, nz - sz), first = -length * (doorZ - sz) / (nz - sz), last = first + length;
  face(mesh, first, last, 0, designRoofEaveHeight, -0.144, 0xb8c5c8);
  face(mesh, first, last, 0, 0.83, -0.162, 0xb7b9af);
  for (let y = 0.86; y < designRoofEaveHeight - 0.05; y += 0.32) face(mesh, first, last, y, y + 0.036, -0.171, 0x768688);
  face(mesh, first, first + 0.25, 0, designRoofEaveHeight, -0.185, 0x96a27c);
  face(mesh, -1.13, 1.13, landing, 2.96, -0.205, 0xcad1c9);
  face(mesh, -1.05, 1.05, landing + 0.08, 2.88, -0.225, 0x3f5d5b);
  face(mesh, -1.05, 1.05, 2.35, 2.42, -0.241, 0xb0bdb2);
  face(mesh, -0.035, 0.035, landing + 0.08, 2.36, -0.241, 0xa6b1a9);
  for (const u of [-0.14, 0.14]) face(mesh, u - 0.02, u + 0.02, 1.14, 1.64, -0.258, 0xd1d5cb);
  eastStairEnclosure(mesh);
}
