import { centennialEastAxis } from "./centennialGeometry";
import { drawShadeTree, roundedCrown } from "./eastPlanting";
import { paulNorthFrame } from "./paulNorthEntrance";
import { scienceThreeBuilding } from "./scienceThreeEntrance";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// The clipped hedges in VR 36 stand between the ramps and the transverse
// walk. Keep the entire 5.30 m paved approach and both ramp toes clear.
const paul = paulNorthFrame;
const { x, z, yaw } = centennialEastAxis;
const international = frame(x, z, yaw);
const [, , far, corner] = scienceThreeBuilding.points;
const science = frame(corner.x, corner.z, Math.atan2(far.x - corner.x, far.z - corner.z));

type Plant = { at: Frame; u: number; v: number; radius: number };
const hedge: Plant[] = [];
for (const side of [-1, 1]) {
  // The east ramp is approached diagonally from the road. Leave its throat open.
  for (let i = side < 0 ? 2 : 0; i < 6; i++) {
    hedge.push({ at: paul, u: side * (3.53 + 1.18 * i), v: -7.24, radius: 0.57 });
  }
}
// VR 36, looking south: the oval shrub is behind the east hedge.
// The forked trunk is on the library lawn across the transverse road.
const paulShrub = { at: paul, u: -6.7, v: -5.92, radius: 0.71 };
const trees = [
  { at: paul, u: -8.78, v: -17.75, radius: 0.21, height: 7.6, spread: 3.14 },
  // Kakao 1212021212. Trees either side of the brick incline on the lawns.
  { at: international, u: -5.46, v: -7.85, radius: 0.17, height: 5.33, spread: 2.40 },
  { at: international, u: 9.18, v: -5.95, radius: 0.18, height: 6.75, spread: 2.60 },
  // 1212020868. Canopies beyond the handrail, not on the upper flight.
  { at: science, u: 15.12, v: 28.65, radius: 0.21, height: 8.84, spread: 3.20 },
  { at: science, u: 14.93, v: 35.80, radius: 0.23, height: 9.82, spread: 4.16 },
];

function worldPlant({ at, u, v, radius }: Plant) {
  const [x, , z] = at(u, 0, v);
  return { x, z, radius };
}
const terraceHedge = Array.from({ length: 7 }, (_, i) => ({
  at: science, u: 13.87, v: 20 + 1.88 * i, radius: 0.91,
}));
// 1212021712 / 1718. The kerb runs along u = 2.35, the tactile band
// starts near u = 4.0. Leave the band and the road completely clear.
const approach = frame(-122.06, 447, Math.atan2(31.9, 57.1));
const pines = [
  [2.93, -1.58, 10.2, 0.63], [2.93, 4.13, 11.2, -1.82],
  [-3.54, 3.15, 9.8, 1.34], [-3.64, 6.91, 11.8, -0.58],
].map(([u, v, height, yaw]) => {
  const [x, , z] = approach(u, 0, v);
  return { x, z, radius: height * 0.027, height, yaw };
});
export const coreSurveyFixtures = [
  ...hedge.map(worldPlant), ...trees.map(worldPlant), ...terraceHedge.map(worldPlant), ...pines,
  worldPlant(paulShrub),
];
export const coreSurveyLabels: WorldLabel[] = [];

// The verge pines arch over the road. Reuse the clipped six-sided crowns
// for the layered pads, without the gravel collars used in the plaza.
export function drawSurveyPine(mesh: WorldMesh, tree: typeof pines[number]) {
  const { x, z, radius, height, yaw } = tree;
  const at = frame(x, z, yaw);
  mesh.batch("solid", tree);
  const elbow = at(0.48, height * 0.42, 0.12);
  mesh.column(at(0, 0, 0), elbow, radius, radius * 0.72, 0x715543, 6, false);
  mesh.column(elbow, at(0.91, height * 0.91, 0), radius * 0.72, 0.085, 0x64493d, 5, false);
  for (let i = 0; i < 4; i++) {
    const a = i * 2.38;
    const u = 0.76 + (2.14 - 0.63 * i) * Math.cos(a), v = 1.47 * Math.sin(a);
    const y = height * (0.52 + 0.13 * i);
    mesh.column(at(0.48 + 0.11 * i, y - 1.02, 0.04), at(u, y, v), 0.106, 0.045, 0x704f3d, 4, false);
    mesh.withFinish("greenery", () => roundedCrown(mesh, at, [u, y, v], 2.03, 0.81, 1.62, a, true));
  }
}

export function drawCoreSurvey(mesh: WorldMesh) {
  for (const pine of pines) drawSurveyPine(mesh, pine);
  for (const [i, plant] of trees.entries()) {
    mesh.batch("solid", worldPlant(plant));
    const trunk: Frame = (u, y, v) => plant.at(plant.u + u, y, plant.v + v);
    mesh.withFinish("greenery", () =>
      drawShadeTree(mesh, trunk, plant.height, plant.spread, i % 2 ? -0.35 : 0.44));
  }

  mesh.batch("solid", worldPlant(hedge[0]));
  mesh.withFinish("greenery", () => {
    roundedCrown(mesh, paul, [paulShrub.u, 1.36, paulShrub.v], 1.06, 1.36, 0.93, 0.38, true);
    for (const [i, { u, v }] of hedge.entries()) {
      roundedCrown(mesh, paul, [u, 0.49, v], 0.86, 0.44 + 0.053 * (i % 3), 0.69, i, true);
    }
    mesh.batch("solid", corner);
    for (const [i, { u, v }] of terraceHedge.entries()) {
      roundedCrown(mesh, science, [u, 0.68, v],
        1.04, 0.76 + 0.125 * (i % 3), 1.35, i, true);
    }
  });
}
