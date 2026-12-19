import { auditoriumBuilding, westDoorBay, westJoin } from "./auditoriumBuilding";
import { roundedCrown } from "./eastPlanting";
import { frontFace } from "./campusLandmarks";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// 1212021351 / 1355. Looking east, the stone flank is on the right. The
// low door and the spiral stair occupy separate bays north of its corner.
const bend = auditoriumBuilding.points[5];
const yaw = Math.atan2(bend.z - westJoin.z, westJoin.x - bend.x);
const wall = frame(westJoin.x, westJoin.z, yaw);
const stairU = -westDoorBay - 2.05, stairV = -1.27;
const point = (u: number, v: number) => {
  const [x, , z] = wall(u, 0, v);
  return { x, z };
};
const apron = [point(-westDoorBay, 0), point(0, 0), point(0, -6.04), point(-westDoorBay, -5.42)];
const apronY = 0.042;
export function southwestApronHeight(x: number, z: number) {
  if (x > -185 && x < -177 && z > 585 && z < 592 && insideRing(x, z, apron)) return apronY;
}

// Estimated tread sizes. The upper landing is visible only. Keep the
// stair envelope closed to ground walkers and leave the sill unclassified.
export const southwestFootprints = [
  { points: Array.from({ length: 12 }, (_, i) => point(stairU + Math.cos(i * Math.PI / 6) * 1.05,
    stairV + Math.sin(i * Math.PI / 6) * 1.05)) },
  { points: [point(-westDoorBay - 0.25, 0), point(-westDoorBay + 0.25, 0),
    point(-westDoorBay + 0.25, -1.36), point(-westDoorBay - 0.25, -1.36)] },
];

// June 2026 Kakao 1212021351 and 1212021355. The landing is clear
// between two planted returns. Nothing here establishes the door sill height.
const stoneBed = [[0.14, -0.40], [0.14, -2.23], [0.45, -2.93], [1.12, -3.43],
  [2.28, -3.71], [4.34, -3.57], [6.50, -3.12], [7.98, -2.2], [8.04, -0.4]];
const stairBed = [[-4.02, -1.46], [-4.03, -3.18], [-4.61, -3.59],
  [-6.42, -3.68], [-7.88, -3.21], [-7.86, -2.39], [-4.88, -2.36]];
export const southwestBeds = [stoneBed, stairBed].map(bed => ({
  points: bed.map(([u, v]) => point(u, v)),
}));

function drawShuttleBeds(mesh: WorldMesh) {
  for (const { points } of southwestBeds) {
    mesh.floor(points, 0.15, 0x584e39);
    for (const [i, a] of points.entries()) {
      const b = points[(i + 1) % points.length];
      mesh.quad([a.x, 0, a.z], [a.x, 0.15, a.z], [b.x, 0.15, b.z], [b.x, 0, b.z], 0x96968b);
    }
  }
  mesh.withFinish("greenery", () => {
    for (const [u, v, radius, height] of [
      [0.85, -2.13, 0.65, 0.54], [1.62, -2.53, 0.87, 0.86], [2.58, -2.30, 0.96, 0.94],
      [3.52, -2.69, 0.88, 0.78], [2.98, -1.43, 1.02, 1.66], [4.48, -1.84, 1.12, 1.12],
      [5.63, -2.19, 0.90, 0.87], [6.81, -1.58, 1.03, 0.91], [1.74, -1.26, 0.70, 1.03],
      [-4.37, -2.23, 0.47, 1.09], [-4.78, -2.89, 0.64, 1.24], [-5.75, -3.04, 0.65, 1.08],
      [-6.65, -2.91, 0.59, 1.12], [-7.31, -2.87, 0.52, 0.91],
    ]) {
      roundedCrown(mesh, wall, [u, 0.14 + height * 0.44, v], radius,
        height * 0.56, radius * 0.85, u, true);
    }
  });
  mesh.box(wall, 0.74, 0.16, -0.81, 0.95, 0.68, 0.51, 0xc5c9c4);
  frontFace(wall, mesh, 0.34, 1.02, 0.23, 0.76, -1.072, 0x555f5d);
  for (let i = 0; i < 6; i++) {
    const y = 0.26 + i * 0.088;
    frontFace(wall, mesh, 0.35, 1.01, y, y + 0.023, -1.08, 0xbfc6c3);
  }
}

function drawSpiral(mesh: WorldMesh) {
  const count = 36, top = 6.48;
  const rim = (step: number, y: number, r = 1.04) => {
    const angle = (step - count) * Math.PI / 10;
    return wall(stairU + r * Math.cos(angle), y, stairV + r * Math.sin(angle));
  };
  const steel = 0xc0cccc;
  mesh.column(rim(0, 0, 0), rim(0, top + 0.95, 0), 0.10, 0.10, 0x879591, 7);
  for (let i = 0; i < count; i++) {
    const y = top * (i + 1) / count;
    mesh.triangle(rim(i, y, 0), rim(i + 1, y), rim(i, y), 0x929fa0);
    mesh.quad(rim(i, y - 0.07), rim(i, y), rim(i + 1, y), rim(i + 1, y - 0.07), steel);
    mesh.quad(rim(i, y - 0.055, 0), rim(i, y, 0), rim(i, y), rim(i, y - 0.055), 0x6a7777);
    if (i % 2 === 0) mesh.column(rim(i, y), rim(i, y + 0.94), 0.028, 0.028, steel, 4, false);
    const rail = y + 0.95 - top / count;
    mesh.quad(rim(i, rail), rim(i, rail + 0.055), rim(i + 1, y + 1.005), rim(i + 1, y + 0.95), steel);
  }
  mesh.box(wall, stairU + 0.67, top - 0.12, -0.64, 1.39, 0.12, 1.35, 0xb3bdbb);
  for (const u of [stairU, stairU + 1.35]) {
    for (const z of [-1.29, -0.63, -0.05]) mesh.box(wall, u, top, z, 0.045, 0.97, 0.045, steel);
    for (const h of [0.5, 0.94]) mesh.box(wall, u, top + h, -0.66, 0.048, 0.045, 1.32, steel);
  }
  frontFace(wall, mesh, stairU + 0.16, stairU + 1.19, top, top + 2.12, -0.025, 0x8b9c9f);
}

function windows(mesh: WorldMesh, at: Frame, left: number, right: number, y: number, depth: number) {
  frontFace(at, mesh, left, right, y, y + 1.15, depth, 0x303a3e);
  frontFace(at, mesh, left + 0.09, right - 0.09, y + 0.24, y + 1.06, depth - 0.015, 0x416479);
}

// 1212021351 from the shuttle and 1212021355 across the lane show a dark
// plaque on the fixed metal panel to the left of the two glass leaves.
function drawLowDoor(mesh: WorldMesh) {
  frontFace(wall, mesh, -3.41, 0, 0, 2.4, -0.045, 0x525e60);
  for (const [a, b] of [[-3.39, -2.51], [-2.48, -1.55], [-1.52, -0.60], [-0.57, -0.35]]) {
    frontFace(wall, mesh, a, b, 0.04, 2.13, -0.07, 0xacb5b3);
    frontFace(wall, mesh, a, b, 2.16, 2.39, -0.07, 0x9ba4a1);
  }
  frontFace(wall, mesh, -3.32, -2.57, 1.44, 2.05, -0.089, 0x464e4c);
  frontFace(wall, mesh, -3.29, -2.60, 1.47, 2.02, -0.097, 0x232b2e);
  for (const x of [-2.43, -1.47]) {
    frontFace(wall, mesh, x, x + 0.82, 0.17, 2.05, -0.08, 0x26383e);
    frontFace(wall, mesh, x, x + 0.82, 1.54, 2.05, -0.086, 0x36494f);
  }
  for (const x of [-1.67, -1.41]) mesh.box(wall, x, 0.87, -0.115, 0.048, 0.57, 0.065, 0xd4ded9);

  // The bolts are on the outer fascia. The stone wall has a separate,
  // narrow conduit from the condenser to the upper window reveal.
  for (let i = 0; i < 17; i++) {
    const x = -3.56 + 0.22 * i;
    frontFace(wall, mesh, x - 0.016, x + 0.016, 2.475, 2.507, -1.614, 0x566365);
  }
  const route = [[0.47, 0.83, -0.48], [0.47, 4.12, -0.48],
    [0.63, 4.57, -0.48], [0.78, 4.70, -0.41]];
  for (let i = 1; i < route.length; i++) {
    const [u, y, d] = route[i - 1], [v, h, z] = route[i];
    mesh.column(wall(u, y, d), wall(v, h, z), 0.033, 0.033, 0xe2e4d9, 4, false);
  }
  mesh.column(wall(-3.28, 2.58, -0.083), wall(-3.28, 10.88, -0.083), 0.065, 0.065, 0xbac5c5, 5, false);
  for (let y = 1.52; y < 10.88; y += 1.52) {
    frontFace(wall, mesh, -3.90, -3.40, y, y + 0.026, -1.371, 0x939d9d);
    if (y > 2.58) frontFace(wall, mesh, -3.39, -0.01, y, y + 0.026, -0.011, 0x9ea6a3);
  }
}

export function drawAuditoriumSouthwest(mesh: WorldMesh) {
  mesh.batch("ground", westJoin);
  mesh.withPaving(pavingAlong("concrete", apron[0], apron[1]), () => mesh.floor(apron, apronY, 0xab9985));
  mesh.batch("solid", auditoriumBuilding.points[7]);
  // The flanking wall and staggered windows are drawn by shuttleStoneWall.
  // A second wall here used to hide the split stone and both window banks.
  mesh.box(wall, -westDoorBay, 0, -0.72, 0.51, 11.1, 1.28, 0xe1e4df);
  mesh.box(wall, -1.80, 2.40, -0.79, 3.77, 0.18, 1.63, 0xaab6b6);
  mesh.quad(wall(-3.68, 2.4, -1.60), wall(0, 2.4, -1.60), wall(0, 2.4, 0), wall(-3.68, 2.4, 0), 0x747d79);
  drawLowDoor(mesh);
  windows(mesh, wall, -2.95, -1.4, 4.08, -0.018);
  windows(mesh, wall, -5.6, -4.18, 4.08, -0.018);
  windows(mesh, wall, -8.2, -4.18, 1.01, -0.018);
  drawSpiral(mesh);
  drawShuttleBeds(mesh);
}
