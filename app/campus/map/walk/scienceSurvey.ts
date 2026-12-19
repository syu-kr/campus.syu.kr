import { designSouthLabel } from "./designEntrance";
import { drawShadeTree, roundedCrown } from "./eastPlanting";
import { greenhousePosts } from "./greenhouseGeometry";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// 1212021153 / 1141. Trunks are set back from the hatched edge and
// stop at the first of the existing bend trees beside Science I.
const vergeTrees = [
  { x: -75.38, z: 630.12, height: 9.1, spread: 4.08, lean: 0.41 },
  { x: -67.2, z: 635.41, height: 8.72, spread: 4.75, lean: 0.18 },
  { x: -60.56, z: 638.32, height: 7.96, spread: 3.94, lean: -0.53 },
];
const lane = frame(72.62, 445.28, Math.atan2(-49.2, 65.6));
const [lampX, , lampZ] = lane(-3.38, 0, 6.1);
const lamp = { x: lampX, z: lampZ, radius: 0.141 };
// The banner spans a clear interval between the second fence run's trees.
const fenceAngle = Math.atan2(5.062, 3.069);
const fence = frame(40.78, 499.89, fenceAngle);
export const scienceSurveyFixtures = [
  lamp, ...vergeTrees.map(({ x, z }) => ({ x, z, radius: 0.233 })),
  ...greenhousePosts,
];
export const scienceSurveyLabels: WorldLabel[] = [designSouthLabel, {
  text: "어린이 보호구역입니다", center: fence(0, 1.18, -0.071), right: [Math.cos(fenceAngle), -Math.sin(fenceAngle)],
  width: 3.16, height: 0.235, color: "#893633",
}];

export function drawOutdoorUnit(mesh: WorldMesh, at: Frame, u: number, y: number, v: number, outward = -1) {
  const front = v + 0.194 * outward;
  mesh.box(at, u, y, v, 0.91, 0.61, 0.36, 0xd3d4cc);
  const fan = (i: number) => at(u - 0.1 + 0.242 * Math.sin(i * Math.PI / 4),
    y + 0.31 + 0.242 * Math.cos(i * Math.PI / 4), front);
  for (let i = 1; i < 7; i++) mesh.triangle(fan(0), fan(i), fan(i + 1), 0x71807f);
  for (const h of [0.22, 0.31, 0.40]) {
    const a = front + 0.014 * outward;
    mesh.quad(at(u - 0.34, y + h, a), at(u + 0.14, y + h, a),
      at(u + 0.14, y + h + 0.02, a), at(u - 0.34, y + h + 0.02, a), 0xb7bdb6);
  }
}

function newStartVerge(mesh: WorldMesh) {
  // Kakao 1212020822 (61°). The existing pine trunks frame the dirt path,
  // but shrubs and low, spreading branches screen the north verge.
  mesh.batch("solid", { x: 124, z: 358 });
  mesh.withFinish("greenery", () => {
    const at = frame(116.6, 356.3, Math.atan2(4.8, 11.6) * -1);
    for (const [u, height, width, depth] of [
      [-3.0, 1.45, 2.83, -0.77], [-0.78, 2.72, 2.42, 0.38], [1.54, 1.76, 2.31, -0.88],
      [4.64, 1.27, 2.46, -0.9], [7.15, 1.8, 2.85, 0.18], [10.74, 2.26, 3.21, 0.33],
      [14.42, 1.05, 2.38, -0.91], [17.22, 2.2, 2.59, 0.29],
    ]) roundedCrown(mesh, at, [u, height * 0.41, depth], width, height * 0.65, 1.61, u, true);
    for (const [x, z, y, spread] of [[120.7, 357.5, 5.6, 3.93], [127.4, 361.8, 6.27, 3.83],
      [134.6, 352.1, 5.13, 4.09], [141.9, 369.6, 5.69, 4.61]]) {
      roundedCrown(mesh, frame(x, z), [0, y, 0], spread, 2.23, spread * 0.85, y);
    }
  });
}

function greenhouseVerge(mesh: WorldMesh) {
  for (const tree of vergeTrees) {
    mesh.batch("solid", tree);
    drawShadeTree(mesh, frame(tree.x, tree.z), tree.height, tree.spread, tree.lean);
  }
  // The lamp and first two formal cones belong to the existing fork.
  // Round off the north bend tree line without adding trunks to parking.
  mesh.batch("solid", { x: -45, z: 646 });
  mesh.withFinish("greenery", () => {
    for (const [x, z, h, radius] of [[-52.1, 641.1, 4.94, 3.7], [-41.2, 644, 5.1, 4.36],
      [-29.0, 647.1, 5.81, 4.92], [-26.6, 659, 4.61, 3.53], [-18.8, 656.6, 5.23, 4.0]]) {
      const at = frame(x, z);
      for (const bias of [-1, 1]) {
        roundedCrown(mesh, at, [bias * radius * 0.54, h, bias * 0.57], radius * 0.83, 1.92, radius * 0.84, bias + x);
      }
    }
    for (const [x, z] of [[-60.4, 638.23], [-57.8, 639.33], [-55.3, 640.37], [-52.9, 641.33],
      [-50.3, 641.95], [-47.6, 642.88], [-44.8, 643.75], [-42.2, 644.46], [-39.5, 645.39],
      [-37, 646.12], [-34.6, 646.95], [-32.1, 647.72]]) {
      roundedCrown(mesh, frame(x, z, -0.31), [0, 0.39, 0], 1.62, 0.59, 0.62, x, true);
    }
  });
}

function scienceFrontage(mesh: WorldMesh) {
  // D03–04, 1212020864 / 0868: the lamp stands on the Daniel-side
  // kerb beyond the crossing. Its red wall plate faces the link.
  mesh.batch("solid", lamp);
  const pole = frame(lamp.x, lamp.z);
  mesh.column(pole(0, 0.14, 0), pole(0, 0.35, 0), 0.142, 0.094, 0x788580, 7, false);
  mesh.column(pole(0, 0.35, 0), pole(0, 3.59, 0), 0.078, 0.058, 0x808b8e, 7, false);
  mesh.column(pole(0, 3.46, 0), pole(0, 3.72, 0), 0.086, 0.28, 0xedeadd, 8, false);
  mesh.column(pole(0, 3.72, 0), pole(0, 3.81, 0), 0.31, 0.27, 0x566264, 8);
  const wall = frame(57.2, 439.4, -Math.atan2(10.3, -3.2));
  mesh.box(wall, 0.42, 1.58, -0.059, 0.375, 0.52, 0.056, 0x9c3032);
  for (const y of [1.68, 1.76])
    mesh.quad(wall(0.28, y, -0.10), wall(0.28, y + 0.031, -0.10),
      wall(0.56, y + 0.031, -0.10), wall(0.56, y, -0.10), 0xe4e0d6);
  // 1212020859: clipped hedges on the grass above the stone retaining edge.
  const drive = frame(79.9, 432.7, Math.atan2(31.3, 22.6));
  mesh.batch("solid", { x: 79.9, z: 432.7 });
  mesh.withFinish("greenery", () => {
    for (let i = 0; i < 10; i++) {
      const v = 7.62 + i * 2.76;
      roundedCrown(mesh, drive, [4.1, 0.61, v], 0.96, 0.85, 1.74, i, true);
      roundedCrown(mesh, drive, [-4.05, 0.99, v - 1.64], 0.93, 0.57, 1.65, -i, true);
    }
    const [px, , pz] = lane(5.42, 0, 14.65);
    mesh.batch("solid", { x: px, z: pz });
    for (const [v, h] of [[15.85, 3.05], [18.3, 3.65], [20.94, 3.22], [23.8, 3.82]]) {
      const u = v < 17.55 ? 6.43 : 5.83;
      roundedCrown(mesh, lane, [u - 0.13, h - 0.42, v - 0.22], 0.86, 0.59, 1.54, v);
      roundedCrown(mesh, lane, [u + 0.01, h - 1.04, v + 0.21], 0.62, 0.43, 1.26, -v, true);
    }
  });
}

function rotaryVerge(mesh: WorldMesh) {
  // D09–11, 1212020884 / 0888. The white banner and rock line sit behind
  // the footpath. Only the readable safety message is represented.
  mesh.batch("solid", { x: 43, z: 496 });
  mesh.box(fence, 0, 0.85, -0.024, 3.71, 0.54, 0.055, 0xf3f3ef);
  for (const u of [-1.80, 1.80]) mesh.box(fence, u, 0.85, -0.058, 0.07, 0.54, 0.018, 0x38414a);
  const edge = frame(54.1, 479.12, -Math.atan2(0.6, 0.8));
  mesh.withFinish("greenery", () => {
    for (const [v, y] of [[4.46, 4.3], [9.23, 4.9], [13.44, 4.31], [16.9, 4.62], [22.25, 4.45]]) {
      const u = v > 14 ? 1.04 : 3.48;
      roundedCrown(mesh, edge, [u - 0.99, y, v], 2.55, 1.68, 3.46, v);
      roundedCrown(mesh, edge, [u, y + 1.24, v + 0.88], 3.31, 1.97, 2.82, y);
    }
    for (let i = 0; i < 12; i++) {
      roundedCrown(mesh, edge, [0.93, 0.68, 14.76 + 0.84 * i], 0.5, 0.44, 0.61, i, true);
    }
  });
}

function daeumTopiary(mesh: WorldMesh) {
  const bed = frame(85.82, 563.72, -0.47);
  mesh.batch("solid", { x: 85.82, z: 563.72 });
  mesh.withFinish("greenery", () => {
    for (const [u, y] of [[4.23, 2.31], [5.57, 2.72], [6.42, 2.28]])
      roundedCrown(mesh, bed, [u, y, 2.83], 1.11, 0.41, 0.87, u, true);
    for (let i = 0; i < 9; i++)
      roundedCrown(mesh, bed, [1.26 + i * 1.53, 0.65, 1.6], 0.95, 0.54, 0.71, i, true);
  });
}

export function drawScienceSurvey(mesh: WorldMesh) {
  newStartVerge(mesh);
  mesh.withFinish("greenery", () => greenhouseVerge(mesh));
  scienceFrontage(mesh);
  rotaryVerge(mesh);
  daeumTopiary(mesh);
}
