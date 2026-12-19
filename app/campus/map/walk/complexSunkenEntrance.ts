import type { WorldPoint } from "./campusWorld";
import { frontFace } from "./campusLandmarks";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// School VR 35 scene 3, the May 2026 university aerial and Kunwon's
// construction photos show the western stair and the revolving vestibule.
// The stair, landing and door levels are fitted to the photographs.
const plazaGrade = 0.042, courtGrade = -3.478, sillGrade = courtGrade + 0.13;
const stairOrigin = { x: 13.3, z: 429.2 };
const stairYaw = 1.52, climb = frame(stairOrigin.x, stairOrigin.z, stairYaw);
const stairLeft = -4.45, stairRight = 5.55, middle = 0.42;
const stepCount = 22, tread = 0.325, breakDepth = 0.94;
const stairFoot = stepCount * tread + breakDepth;
const riser = (plazaGrade - courtGrade) / stepCount;
const breakIndex = stepCount / 2;
const dividerWidth = 0.135;

function point([x, , z]: Vertex): WorldPoint {
  return { x, z };
}

const stairPoint = (u: number, v: number) => point(climb(u, 0, v));
const leftHead = stairPoint(stairLeft, 0), rightHead = stairPoint(stairRight, 0);
const leftFoot = stairPoint(stairLeft, stairFoot), rightFoot = stairPoint(stairRight, stairFoot);
const courtOutline = [rightFoot, { x: 33.15, z: 424.35 }, { x: 50.2, z: 435.21 },
  { x: 49.85, z: 438.15 }, { x: 35.6, z: 435.77 }, leftFoot];
export const complexSunkenOpening = [leftHead, rightHead, ...courtOutline];

const portal = { x: 44.16, z: 432.46 };
const doorYaw = Math.atan2(1.9, -4.1), doorFrame = frame(portal.x, portal.z, doorYaw);
const doorPoint = (u: number, v: number) => point(doorFrame(u, 0, v));
const sillFront = -2.43, sillHalf = 3.77, revolveCenter = -0.69, revolveRadius = 0.94;
const sill = [doorPoint(-sillHalf, sillFront), doorPoint(sillHalf, sillFront),
  doorPoint(sillHalf, 0.13), doorPoint(-sillHalf, 0.13)];

const start = { ...stairPoint(2.05, -4.6), yaw: stairYaw, pitch: -0.13 };
const door = doorPoint(0, -2.13);
export const complexSunkenEntrance = {
  start, door,
  approach: [start, stairPoint(2.05, -0.34), stairPoint(2.05, stairFoot + 0.49),
    { x: 26.3, z: 427.7 }, { x: 34.8, z: 431.05 }, { x: 42.3, z: 435.45 }, doorPoint(0, -2.92), door],
};

const stepProfile = Array.from({ length: stepCount }, (_, i) => {
  const top = i * tread + (i >= breakIndex ? breakDepth : 0);
  return { top, end: top + tread + (i === breakIndex - 1 ? breakDepth : 0), y: plazaGrade - (i + 1) * riser };
});

export function complexSunkenEntranceHeight(x: number, z: number) {
  if (x < 7.8 || x > 51.1 || z < 422.5 || z > 438.6) return undefined;
  const dx = x - stairOrigin.x, dz = z - stairOrigin.z;
  const u = dx * Math.cos(stairYaw) - dz * Math.sin(stairYaw);
  const v = dx * Math.sin(stairYaw) + dz * Math.cos(stairYaw);
  if (v >= -4.9 && v <= stairFoot && u >= stairLeft && u <= stairRight) {
    return v < 0 ? plazaGrade : stepProfile.find(step => v < step.end)?.y ?? courtGrade;
  }
  if (!insideRing(x, z, courtOutline)) return undefined;
  return insideRing(x, z, sill) ? sillGrade : courtGrade;
}

function edgeFootprint(a: WorldPoint, b: WorldPoint, half: number) {
  const dx = b.x - a.x, dz = b.z - a.z, inverse = half / Math.hypot(dx, dz);
  const x = dz * inverse, z = -dx * inverse;
  return { points: [{ x: a.x - x, z: a.z - z }, { x: b.x - x, z: b.z - z },
    { x: b.x + x, z: b.z + z }, { x: a.x + x, z: a.z + z }] };
}

const rails = [stairLeft, middle, stairRight];
const wallEdges = courtOutline.slice(1).map((b, i) => [courtOutline[i], b] as const);
const revolveRing = Array.from({ length: 8 }, (_, i) => {
  const theta = i * Math.PI / 4;
  return doorPoint(Math.cos(theta) * revolveRadius, revolveCenter + Math.sin(theta) * revolveRadius);
});
export const complexSunkenEntranceFootprints = [
  ...rails.map(u => edgeFootprint(stairPoint(u, 0), stairPoint(u, stairFoot + 0.08), dividerWidth)),
  ...wallEdges.map(([a, b]) => edgeFootprint(a, b, 0.12)),
  { points: revolveRing },
];

const railing = 0x68716f;
const stairsFinish = pavingAlong("slab", stairOrigin, stairPoint(0, 1));

function drawStair(mesh: WorldMesh) {
  for (const [i, { top, end, y }] of stepProfile.entries()) {
    mesh.withPaving(stairsFinish, () => mesh.quad(
      climb(stairLeft, y, top), climb(stairLeft, y, end), climb(stairRight, y, end), climb(stairRight, y, top),
      i % 2 ? 0xc9c6bb : 0xc3c0b6));
    frontFace(climb, mesh, stairLeft, stairRight, y, y + riser, top, 0xa39d91);
  }
  for (const u of [stairLeft, stairRight]) {
    mesh.quad(climb(u, plazaGrade, 0), climb(u, plazaGrade, stairFoot), climb(u, courtGrade, stairFoot),
      climb(u, courtGrade, 0), 0xb6b3a9);
  }
  const stations = [[0, plazaGrade], [breakIndex * tread, plazaGrade - breakIndex * riser],
    [breakIndex * tread + breakDepth, plazaGrade - breakIndex * riser], [stairFoot, courtGrade]];
  for (const u of rails) {
    for (const [i, [v, y]] of stations.entries()) {
      if (i > 0) {
        const [pv, py] = stations[i - 1];
        mesh.quad(climb(u, py + 0.89, pv), climb(u, py + 0.94, pv), climb(u, y + 0.94, v), climb(u, y + 0.89, v), railing);
      }
      frontFace(climb, mesh, u - 0.024, u + 0.024, y, y + 0.94, v, railing);
    }
  }
}

function drawPortal(mesh: WorldMesh) {
  mesh.withPaving(pavingAlong("slab", portal, doorPoint(0, 1)), () => mesh.floor(sill, sillGrade, 0xd1c6b7));
  frontFace(doorFrame, mesh, -sillHalf, sillHalf, courtGrade, sillGrade, sillFront, 0xa69e91);
  frontFace(doorFrame, mesh, -4.08, 4.08, sillGrade, -0.14, 0.025, 0x718480);
  for (const u of [-2.29, 2.29]) {
    frontFace(doorFrame, mesh, u - 0.89, u + 0.89, sillGrade, sillGrade + 2.35, -0.046, 0x404f4e);
    for (const x of [u - 0.88, u, u + 0.88]) {
      frontFace(doorFrame, mesh, x - 0.031, x + 0.031, sillGrade, sillGrade + 2.35, -0.061, 0xbac1b8);
    }
    frontFace(doorFrame, mesh, u - 0.91, u + 0.91, sillGrade + 2.32, sillGrade + 2.38, -0.061, 0xbac1b8);
  }
  const center = doorPoint(0, revolveCenter);
  for (const [i, a] of revolveRing.entries()) {
    const b = revolveRing[(i + 1) % revolveRing.length];
    const glassTop = sillGrade + 2.29, top = glassTop + 0.28;
    mesh.quad([a.x, sillGrade, a.z], [a.x, glassTop, a.z], [b.x, glassTop, b.z], [b.x, sillGrade, b.z],
      i % 2 ? 0x57706a : 0x4d665f);
    mesh.quad([a.x, glassTop, a.z], [a.x, top, a.z], [b.x, top, b.z], [b.x, glassTop, b.z], 0xa8adaa);
    const x = a.x + (a.x - center.x) * 0.014, z = a.z + (a.z - center.z) * 0.014;
    const dx = (b.x - a.x) * 0.061, dz = (b.z - a.z) * 0.061;
    mesh.quad([x, sillGrade, z], [x, glassTop, z], [x + dx, glassTop, z + dz],
      [x + dx, sillGrade, z + dz], 0xadb6ad);
  }
  mesh.floor(revolveRing, sillGrade + 2.57, 0xa8adaa);
  const canopyLow = sillGrade + 2.91, canopyHigh = canopyLow + 0.12;
  mesh.quad(doorFrame(-3.88, canopyLow, -2.06), doorFrame(-3.88, canopyHigh, -0.04),
    doorFrame(3.88, canopyHigh, -0.04), doorFrame(3.88, canopyLow, -2.06), 0x839994);
  for (const u of [-3.67, -2.15, -0.7, 0.7, 2.15, 3.67]) {
    mesh.quad(doorFrame(u - 0.026, canopyLow, -2.09), doorFrame(u - 0.026, canopyHigh, -0.03),
      doorFrame(u + 0.026, canopyHigh, -0.03), doorFrame(u + 0.026, canopyLow, -2.09), 0xc5c3b9);
  }
}

export function drawComplexSunkenEntrance(mesh: WorldMesh) {
  mesh.batch("complexSunken", stairOrigin);
  const floorFinish = pavingAlong("slab", rightFoot, portal);
  mesh.withPaving(floorFinish, () => mesh.floor(courtOutline, courtGrade, 0xd4cfc1));
  for (const [i, [a, b]] of wallEdges.entries()) {
    const glazing = i === 2 ? 0x728882 : i < 2 ? 0x526f68 : 0x5e7b73;
    mesh.quad([a.x, courtGrade, a.z], [a.x, -0.42, a.z], [b.x, -0.42, b.z], [b.x, courtGrade, b.z], glazing);
    mesh.quad([a.x, -0.42, a.z], [a.x, 0.045, a.z], [b.x, 0.045, b.z], [b.x, -0.42, b.z], 0xb4b1a6);
    // The thin horizontal frame is offset toward the paved court.
    const dx = b.x - a.x, dz = b.z - a.z, offset = 0.01 / Math.hypot(dx, dz);
    const ax = a.x - dz * offset, az = a.z + dx * offset;
    const bx = b.x - dz * offset, bz = b.z + dx * offset;
    mesh.quad([ax, -1.88, az], [ax, -1.81, az], [bx, -1.81, bz], [bx, -1.88, bz], 0x9aaca3);
    const bays = Math.ceil(Math.hypot(dx, dz) / 1.46);
    for (let k = 1; k < bays; k++) {
      const x = ax + dx * k / bays, z = az + dz * k / bays;
      const x1 = x + dx * offset * 6, z1 = z + dz * offset * 6;
      mesh.quad([x, courtGrade, z], [x, -0.42, z], [x1, -0.42, z1], [x1, courtGrade, z1], 0xb3b8b1);
    }
  }
  mesh.withPaving(floorFinish, () => {
    for (const offset of [-0.86, 0.62, 1.43]) {
      const grade = courtGrade + 0.004;
      mesh.quad([22.05, grade, 427.95 + offset], [22.05, grade, 428.24 + offset],
        [40.85, grade, 434.17 + offset * 0.72], [40.85, grade, 433.91 + offset * 0.72],
        offset === 0.62 ? 0xcaaa86 : 0x777d7a);
    }
  });
  drawStair(mesh);
  drawPortal(mesh);
}
