import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// The school lodging overview and the June 2025 alley panorama agree on
// the pass to the right of the white fence, the paving band, and the tower.
const apron = { x: 59.6, z: 584.0 };
const yaw = -0.55;
const at = frame(apron.x, apron.z, yaw);
const base = 0.045, pavers = 0.057;
const whiteFence = { left: -3.3, right: -0.62, front: -0.62, back: 2.18 };
const courtFence = { x: 55.8, z: 593.0 };
const courtFace = frame(courtFence.x, courtFence.z, -0.60);

function point(u: number, v: number, face = at): WorldPoint {
  const [x, , z] = face(u, 0, v);
  return { x, z };
}

function rectangle(left: number, right: number, front: number, back: number, face = at) {
  return [point(left, front, face), point(left, back, face),
    point(right, back, face), point(right, front, face)];
}

const approachPaving = [point(-3.5, -4.7), point(-3.65, 2.45), point(-4.86, 4.8), point(-2.8, 9.45),
  point(2.45, 9.45), point(2.6, 3.1), point(3.9, -4.7)];
const bandFront = 3.02, bandBack = 4.12;
const pavingBand = rectangle(-3.55, 2.52, bandFront, bandBack);
// The school's exterior photo shows the pale-edged strip opening into brick paving by the tower.
const towerPaving = [point(-3.55, bandBack), point(-4.86, 4.8), point(-2.8, 9.45),
  point(2.45, 9.45), point(2.52, bandBack)];
const start = { x: 87.1, z: 553.75, yaw: -2.06, pitch: -0.03 };
const stop = point(0.88, 5.3);

export const foodLabFrontage = {
  start,
  stop,
  approach: [start, { x: 82.1, z: 550.66 }, { x: 78.0, z: 557.9 },
    { x: 73.4, z: 565.4 }, { x: 69.1, z: 572.5 }, { x: 64.6, z: 579.2 },
    point(0.95, -0.9), point(0.88, 2.4), stop],
};

export function foodLabFrontageHeight(x: number, z: number) {
  if (x < 50 || x > 67 || z < 577 || z > 595) return;
  if (insideRing(x, z, pavingBand)) return pavers;
  if (insideRing(x, z, approachPaving)) return base;
}

const { left, right, front, back } = whiteFence;
export const foodLabFootprints = [
  { points: rectangle(left - 0.05, right + 0.05, front - 0.09, back + 0.05) },
  { points: rectangle(-2.74, 2.74, -0.075, 0.065, courtFace) },
];

const signRight: [number, number] = [Math.cos(yaw), -Math.sin(yaw)];
const signU = -1.58, signV = front - 0.11;
export const foodLabLabels: WorldLabel[] = [
  { text: "식영관", center: at(signU, 0.88, signV - 0.018), groundAnchor: apron,
    right: signRight, width: 0.45, height: 0.18, color: "#f7f6f0" },
  { text: "손님방", center: at(signU, 0.66, signV - 0.018), groundAnchor: apron,
    right: signRight, width: 0.45, height: 0.18, color: "#f7f6f0" },
  { text: "Food & Nutrition Hall", center: at(signU, 0.51, signV - 0.018), groundAnchor: apron,
    right: signRight, width: 0.57, height: 0.05, color: "#f7f6f0" },
];

function drawWhiteFence(mesh: WorldMesh, face: Frame, width: number) {
  const white = 0xf1efe7;
  for (const x of [0, width]) mesh.box(face, x, base, 0, 0.067, 1.05, 0.067, white);
  for (const y of [0.16, 0.43, 0.68, 0.99])
    mesh.box(face, width / 2, y, 0, width, 0.029, 0.03, white);
  for (let x = 0.12; x < width - 0.07; x += 0.15)
    frontFace(face, mesh, x, x + 0.021, 0.17, 1.00, -0.017, white);
}

export function drawFoodLabFrontage(mesh: WorldMesh) {
  mesh.batch("ground", apron);
  mesh.withPaving(pavingAlong("asphalt", apron), () => mesh.floor(approachPaving, base, 0x767873));
  mesh.withPaving(pavingAlong("brick", apron, point(0, 1)), () => {
    mesh.floor(towerPaving, base + 0.001, 0xac8676);
    mesh.floor(pavingBand, pavers, 0xbb9485);
  });
  for (const v of [bandFront, bandBack - 0.11])
    mesh.floor(rectangle(-3.55, 2.52, v, v + 0.11), pavers + 0.001, 0xe3d2be);

  mesh.batch("solid", apron);
  const fenceFront = point(left, front), fenceBack = point(left, back), fenceCorner = point(right, front);
  drawWhiteFence(mesh, frame(fenceFront.x, fenceFront.z, yaw), right - left);
  drawWhiteFence(mesh, frame(fenceBack.x, fenceBack.z, yaw), right - left);
  drawWhiteFence(mesh, frame(fenceCorner.x, fenceCorner.z, yaw - Math.PI / 2), back - front);
  mesh.box(at, signU, base, signV + 0.025, 0.69, 1.09, 0.067, 0x2b2c32);
  frontFace(at, mesh, signU - 0.318, signU + 0.318, 0.16, 1.10, signV - 0.011, 0x26396c);
  frontFace(at, mesh, signU - 0.318, signU + 0.318, 0.12, 0.165, signV - 0.012, 0xe9e5dc);

  mesh.batch("solid", courtFence);
  mesh.box(courtFace, 0, 0.32, 0, 5.4, 1.89, 0.052, 0x4e8a65);
  for (const u of [-2.7, 0, 2.7])
    mesh.box(courtFace, u, 0.02, -0.035, 0.08, 2.3, 0.08, 0x65846e);
}
