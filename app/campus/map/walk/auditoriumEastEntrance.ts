import { pavingAlong } from "./pavementFinish";
import { auditoriumEave, auditoriumWingTop } from "./auditoriumBuilding";
import { drawAuditoriumEastLandscape } from "./auditoriumLandscape";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { frame, type WorldMesh } from "./worldMesh";

// June 2026 Kakao 1212021177, 1212021252 and 1212021256 see this door from
// opposite ends of the parking aisle. The public approach is at ground level.
// The spiral stair in the next bay ends at a separate upper door.
const origin = { x: -141.1, z: 602.32 }, yaw = -2.012;
const at = frame(origin.x, origin.z, yaw);
const cs = Math.cos(yaw), sn = Math.sin(yaw);
const roadY = 0.026, sillY = 0.067, toe = -3.28, seam = -2.94;
function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}
const southBed = [point(-9.60, -1.05), point(-9.4, -2.58), point(-6.8, -3.32),
  point(-2.25, -3.24), point(-0.98, -2.77), point(-0.98, -0.12)];
const northBed = [point(1.91, 0.28), point(1.91, -2.35), point(2.36, -2.85),
  point(3.35, -3.25), point(9.2, -3.30), point(10.25, -2.94), point(10.25, 0.72)];
const apronSections = [[toe, -1.55, 2.52], [seam, -1.15, 2.42], [-2.77, -0.98, 2.30],
  [-2.35, -0.98, 1.91], [0.10, -0.98, 1.91]] as const;
const passage = [...apronSections.map(([v, left]) => point(left, v)),
  ...apronSections.map(([v, , right]) => point(right, v)).reverse()];
// Frame the frontage in the same asphalt aisle as the three surveyed camera
// positions. Its south end rejoins the campus road at OSM node 8958925393.
const aisle = [point(-21, -5.25), point(-15, -3.48), point(-9.4, -1.08), point(9.2, -0.96),
  point(10.25, -2.84), point(20, -3.55), point(26.5, -5.55), point(26.5, -12.10),
  point(-9.5, -14.15), point(-20.1, -9.05)];
const gardenBeds = [southBed, northBed];

const start = { x: -132.35, z: 604.14, yaw: Math.atan2(origin.x + 132.35, origin.z - 604.14), pitch: -0.075 };
const door = point(-0.02, -0.43);
export const auditoriumEastEntrance = {
  start, door, doorYaw: yaw, approach: [start, point(0, -4.8), point(0, toe), point(0, seam), door],
};
export const auditoriumEastFootprints = [
  { points: [point(-10.7, 4.58), point(-9.76, -0.27), point(-0.98, -0.27),
    point(-0.98, 0), point(1.91, 0), point(1.91, 0.68),
    // Return to the mapped wall before the neighboring Practice Hall ramp.
    point(30.10, 0.68), point(32.0, 3.35)] },
  ...gardenBeds.map(points => ({ points })),
];

function approachHeight(v: number) {
  return roadY + (sillY - roadY) * Math.min(1, Math.max(0, (v - toe) / (0 - toe)));
}
export function auditoriumEastEntranceHeight(x: number, z: number) {
  if (x < -163 || x > -117 || z < 577 || z > 633) return;
  if (insideRing(x, z, passage)) {
    return approachHeight((x - origin.x) * sn + (z - origin.z) * cs);
  }
  if (insideRing(x, z, aisle)) return roadY;
}

function drawApproach(mesh: WorldMesh) {
  mesh.batch("ground", start);
  const asphalt = pavingAlong("asphalt", origin);
  const aggregate = pavingAlong("concrete", point(0, seam), point(0, 0));
  mesh.withPaving(asphalt, () => mesh.floor(aisle, roadY, 0x81827d));
  // The dark asphalt joint feathers into the buff exposed-aggregate apron. No
  // stair nosing or projecting kerb is visible between the two planting beds.
  for (let i = 1; i < apronSections.length; i++) {
    const [a, leftA, rightA] = apronSections[i - 1], [b, leftB, rightB] = apronSections[i];
    mesh.withPaving(i === 1 ? asphalt : aggregate, () => {
      mesh.quad(at(leftA, approachHeight(a) + 0.002, a), at(leftB, approachHeight(b) + 0.002, b),
        at(rightB, approachHeight(b) + 0.002, b), at(rightA, approachHeight(a) + 0.002, a),
        i === 1 ? 0x66645b : 0xb4aa92);
    });
  }
  mesh.batch("solid", origin);
  for (const bed of gardenBeds) {
    mesh.floor(bed, 0.225, 0x778751);
    for (let i = 0; i < bed.length; i++) {
      const a = bed[i], b = bed[(i + 1) % bed.length];
      const mx = a.z - b.z, mz = b.x - a.x, length = Math.hypot(mx, mz);
      const cap = [a, b, { x: b.x + mx * 0.13 / length, z: b.z + mz * 0.13 / length },
        { x: a.x + mx * 0.13 / length, z: a.z + mz * 0.13 / length }];
      mesh.withPaving(pavingAlong("concrete", a, b), () => mesh.floor(cap, 0.226, 0xc3c2b4));
      mesh.quad([a.x, roadY, a.z], [a.x, 0.225, a.z], [b.x, 0.225, b.z], [b.x, roadY, b.z], 0xb7b6a6);
    }
  }
  drawAuditoriumEastLandscape(mesh, at, 0.225);
  const lamp = 3.67;
  // The twin arms sit above the topiary in the reverse view from the north.
  mesh.column(at(lamp, 0.225, -2.15), at(lamp, 3.72, -2.15), 0.055, 0.039, 0x444a44, 5);
  for (const side of [-1, 1]) {
    mesh.column(at(lamp, 3.54, -2.15), at(lamp + side * 0.43, 3.75, -2.15), 0.037, 0.033, 0x444a44, 4);
    mesh.column(at(lamp + side * 0.43, 3.54, -2.15), at(lamp + side * 0.43, 3.69, -2.15),
      0.11, 0.19, 0xe1dfce, 6);
  }
}

function drawSpiral(mesh: WorldMesh) {
  const cx = 5.92, cv = -0.81, count = 19, height = 3.67;
  const rim = (angle: number, h: number, radius: number) =>
    at(cx + Math.cos(angle) * radius, h, cv + Math.sin(angle) * radius);
  mesh.column(at(cx, 0.18, cv), at(cx, height, cv), 0.065, 0.065, 0x929993, 5);
  for (let i = 0; i < count; i++) {
    const a = -0.78 + i * 0.39, b = a + 0.39, h = 0.18 + height * (i + 1) / count;
    mesh.triangle(at(cx, h, cv), rim(b, h, 0.87), rim(a, h, 0.87), 0xb4b9b5);
    mesh.column(rim(a, h + 0.86, 0.87), rim(b, h + height / count + 0.86, 0.87),
      0.023, 0.023, 0xb7bfba, 4, false);
    if (i % 3 === 0) mesh.column(rim(a, h, 0.87), rim(a, h + 0.87, 0.87), 0.018, 0.018, 0xa0aaa5, 4, false);
  }
  mesh.box(at, 6.89, height, -0.05, 1.86, 0.17, 1.46, 0xcad0c6);
  frontFace(at, mesh, 6.40, 7.35, height + 0.17, height + 2.03, 0.65, 0x8e9b9e);
  for (const u of [6.04, 6.63, 7.22, 7.76]) {
    mesh.column(at(u, height + 0.17, -0.77), at(u, height + 1.06, -0.77), 0.018, 0.018, 0xa8b2ad, 4, false);
  }
  mesh.column(at(6.04, height + 1.06, -0.77), at(7.76, height + 1.06, -0.77), 0.023, 0.023, 0xb7bfba, 4, false);
}

export function drawAuditoriumEastEntrance(mesh: WorldMesh) {
  drawApproach(mesh);
  const white = 0xe2e4db, stone = 0xc7cac1;
  // The stone forewing meets the lower eave of the barrel-roofed main hall.
  const wing = auditoriumEastFootprints[0].points;
  mesh.floor(wing.slice(0, 4), auditoriumWingTop, 0xc6c9be);
  for (let i = 0; i < wing.length - 1; i++) {
    const a = wing[i], b = wing[i + 1];
    const top = i < 3 ? auditoriumWingTop : auditoriumEave;
    const face = () => mesh.quad([a.x, 0, a.z], [a.x, top, a.z], [b.x, top, b.z], [b.x, 0, b.z],
      i < 3 ? stone : white);
    if (i < 3) mesh.withFinish("splitStone", face);
    else face();
  }
  for (let i = 1; i < 30; i++) {
    const y = i * 0.50;
    frontFace(at, mesh, -9.73, -1.01, y, y + 0.022, -0.276, 0x9ea39d);
  }
  // Looking north from 1212021177, windows by the glass door sit
  // below the windows toward the front steps. A drain divides the stacks.
  mesh.column(at(-5.04, 0.23, -0.36), at(-5.04, auditoriumWingTop, -0.36),
    0.072, 0.072, 0xbbc4c3, 5, false);
  for (const [u, panes, sill] of [[-7.42, 4, 2.31], [-3.15, 3, 0.87]]) {
    const half = panes * 0.475;
    for (const h of [sill, sill + 2.63, sill + 6.66, sill + 10.41]) {
      frontFace(at, mesh, u - half - 0.045, u + half + 0.045, h, h + 1.06, -0.287, 0x343f41);
      for (let j = 0; j < panes; j++) {
        const left = u - half + 0.04 + j * 0.95;
        frontFace(at, mesh, left, left + 0.87, h + 0.07, h + 0.98, -0.294, 0x527681);
      }
    }
  }
  for (const u of [3.40, 8.55, 13.7, 18.85, 24, 29.15]) {
    mesh.box(at, u, 0, 0.29, 0.20, auditoriumEave, 0.80, white);
    for (const h of [2.97, 8.82]) frontFace(at, mesh, u - 1.22, u - 0.38, h, h + 1.04, 0.65, 0x51646a);
  }
  const metal = 0x9da5a2;
  frontFace(at, mesh, -0.96, 1.91, sillY, 2.76, -0.009, metal);
  frontFace(at, mesh, -0.86, 0.84, sillY + 0.03, 2.10, -0.022, 0x293436);
  // One leaf stands ajar in the June pictures; preserve the visibly darker opening.
  frontFace(at, mesh, -0.83, -0.70, sillY + 0.09, 2.04, -0.037, 0x687577);
  frontFace(at, mesh, -0.01, 0.82, sillY + 0.03, 2.10, -0.039, 0xb6bcb6);
  frontFace(at, mesh, 0.07, 0.74, sillY + 0.15, 2.00, -0.050, 0x526365);
  frontFace(at, mesh, 0.97, 1.72, 1.34, 2.02, -0.022, 0x455356);
  mesh.box(at, 0.12, 0.93, -0.083, 0.027, 0.50, 0.05, 0xc0c6bd);
  mesh.box(at, 0.37, 2.64, -0.41, 3.15, 0.16, 1.08, 0xbfc4bf);
  drawSpiral(mesh);
}
