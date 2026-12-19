import { frontFace } from "./campusLandmarks";
import { centennialNorthAxis } from "./centennialGeometry";
import { internationalRearHeight } from "./internationalRearLandscape";
import { frame, type WorldMesh } from "./worldMesh";

// Naver qZJA8coGuH0GudNPqwMckQ (February 2026) shows the glazed door under
// paired columns and the short metal ramp to its left. The university's
// overhead photo places this bay on the north elevation beside the inside
// corner. Dimensions and threshold heights are photo estimates.
const origin = centennialNorthAxis;
const { yaw } = origin;
const at = frame(origin.x, origin.z, yaw);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const courtY = 0.045, landingY = 0.211;
const step = -2.65, rampToe = -3.78, rampSide = -3.24, halfRamp = 0.54;
const courtStart = -10.8, left = -4.82, right = 4.92;

function point(u: number, v: number) {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

const start = { ...point(0, -9.52), yaw, pitch: -0.055 };
const door = point(0, -0.50);
export const centennialNorthEntrance = { start, door, approach: [start, point(0, -3.2), door] };
export const centennialNorthRampApproach = [
  start, point(rampSide, rampToe - 0.55), point(rampSide, step + 0.2),
  point(rampSide, -0.91), point(0, -0.91), door,
];

// Naver 140° and 185° views bracket the plate with two column pairs.
// The third pair stands at the end of the hedge beside the door.
const bases = [[-4.82, -3.88], [-2.54, -1.44], [1.96, 3.06]] as const;
const footingNear = -2.52, footingFar = -1.58;
const bed = { left: 1.89, right: 8.5, near: -4.08, far: -2.65 };
export const centennialNorthEntranceFootprints = [
  ...bases.map(([l, r]) => ({
    points: [point(l, footingNear), point(l, footingFar), point(r, footingFar), point(r, footingNear)],
  })),
  { points: [point(bed.left, bed.near), point(bed.left, bed.far),
    point(bed.right, bed.far), point(bed.right, bed.near)] },
];

export function centennialNorthEntranceHeight(x: number, z: number) {
  const dx = x - origin.x, dz = z - origin.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  if (u >= left && u <= right && v >= step && v <= 0) return landingY;
  if (Math.abs(u - rampSide) <= halfRamp && v >= rampToe && v < step) {
    return courtY + (landingY - courtY) * (v - rampToe) / (step - rampToe);
  }
  if (u >= left && u <= right && v >= courtStart && v < step) return courtY;
  return internationalRearHeight(x, z);
}

export function drawCentennialNorthEntrance(mesh: WorldMesh) {
  function strip(l: number, r: number, front: number, back: number, low: number, high: number, color: number) {
    mesh.quad(at(l, low, front), at(l, high, back), at(r, high, back), at(r, low, front), color);
  }

  mesh.batch("ground", origin);
  strip(left, right, courtStart, step, courtY, courtY, 0xa58472);
  strip(left, right, step, 0.018, landingY, landingY, 0xb5b4ad);
  frontFace(at, mesh, left, right, courtY, landingY, step, 0x938f88);
  strip(rampSide - halfRamp, rampSide + halfRamp, rampToe, step, courtY + 0.004, landingY + 0.004, 0x777d7d);
  for (const u of [rampSide - halfRamp, rampSide + halfRamp]) {
    mesh.triangle(at(u, courtY + 0.004, rampToe), at(u, courtY + 0.004, step), at(u, landingY + 0.004, step), 0x626965);
  }
  strip(-0.83, 1.18, step - 0.33, step - 0.064, courtY + 0.003, courtY + 0.003, 0x545853);
  // The dark line in the winter view runs across the toe of the step.
  for (let u = -0.79; u < 1.17; u += 0.12) {
    strip(u, u + 0.022, step - 0.32, step - 0.07, courtY + 0.006, courtY + 0.006, 0x999e99);
  }
  for (const u of [-4.25, -0.58, 3.04]) {
    strip(u, u + 0.062, courtStart, step, courtY + 0.002, courtY + 0.002, 0xc4ae91);
  }
  for (let v = -10.0; v < step - 0.1; v += 0.53) {
    strip(left, right, v, v + 0.022, courtY + 0.001, courtY + 0.001, 0x947366);
  }

  mesh.batch("solid", origin);
  const cx = (bed.left + bed.right) / 2, cz = (bed.near + bed.far) / 2;
  mesh.box(at, cx, courtY, cz, bed.right - bed.left, 0.14, bed.far - bed.near, 0xaaa99e);
  for (let i = 0; i < 7; i++) {
    const u = bed.left + 0.56 + i * 0.91;
    mesh.column(at(u, 0.18, cz), at(u, 0.52, cz), 0.64, 0.59, 0x395233, 6, false);
    mesh.column(at(u, 0.52, cz), at(u, i % 2 ? 0.69 : 0.75, cz), 0.59, 0.41, 0x59703e, 6);
  }
  for (const [l, r] of bases) {
    const columnZ = (footingFar + footingNear) / 2;
    mesh.box(at, (l + r) / 2, landingY, columnZ, r - l, 0.29, footingFar - footingNear, 0xc5c4bb);
    const spacing = (r - l) / 4;
    for (const u of [l + spacing, r - spacing]) {
      mesh.column(at(u, landingY + 0.29, columnZ), at(u, landingY + 0.47, columnZ), spacing * 0.96, spacing * 0.84, 0xd2d0c6, 7, false);
      mesh.column(at(u, landingY + 0.47, columnZ), at(u, 12.5, columnZ), spacing * 0.84, spacing * 0.8, 0xe2ded2, 7, false);
    }
  }
  frontFace(at, mesh, left, right, landingY, 12.52, -0.045, 0xd7d5ca);
  frontFace(at, mesh, -1.37, 1.37, landingY, 2.78, -0.065, 0xb4b7ac);
  frontFace(at, mesh, -1.30, 1.30, landingY + 0.05, 2.72, -0.08, 0x466461);
  frontFace(at, mesh, -1.29, 1.29, 2.13, 2.21, -0.096, 0xb3bbb3);
  for (const u of [-0.89, 0, 0.89]) {
    frontFace(at, mesh, u - 0.034, u + 0.034, landingY, 2.77, -0.102, 0xb8c2ba);
  }
  for (const u of [-0.115, 0.115]) {
    frontFace(at, mesh, u - 0.024, u + 0.024, 1.00, 1.38, -0.115, 0xcdd3c9);
  }
  for (const [l, r, bottom] of [[-4.22, -1.64, 0.91], [-1.36, 1.36, 3.57]]) {
    frontFace(at, mesh, l, r, bottom, 11.88, -0.064, 0x52747a);
    for (let y = bottom + 0.84; y < 11.88; y += 0.86) {
      frontFace(at, mesh, l, r, y, y + 0.032, -0.083, 0xa8b9b4);
    }
  }
  for (const u of [3.58, 4.45]) {
    for (const y of [1.32, 4.26, 7.2]) {
      frontFace(at, mesh, u - 0.31, u + 0.31, y, y + 0.84, -0.065, 0x567574);
      frontFace(at, mesh, u - 0.31, u + 0.31, y + 0.43, y + 0.47, -0.089, 0xafb7ae);
    }
  }
}
