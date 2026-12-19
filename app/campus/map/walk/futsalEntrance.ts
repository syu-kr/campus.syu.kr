import { pavingAlong } from "./pavementFinish";
import { frame, type WorldMesh } from "./worldMesh";

// The same stone flight and green double gate appear in Kakao 1212020817
// and 1212020813 (June 2026), and from the south in 1182695577 (July 2024).
// Bearings meet beside the southern end of the spectator terraces. The
// dimensions are photo estimates. The observed route ends on the landing.
const foot = { x: 108.38, z: 334.47 }, yaw = -Math.PI / 2 - 0.285;
const at = frame(foot.x, foot.z, yaw), c = Math.cos(yaw), s = Math.sin(yaw);
const run = 1.85, rise = 1.08, count = 6, width = 2.16, top = 2.43;
function point(u: number, v: number) {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}
const landing = point(0, 2.08);
export const futsalEntrance = {
  start: { ...point(0, -6.5), yaw, pitch: -0.08 },
  landing,
  approach: [point(0, -6.5), point(0, -0.45), foot, point(0, run / 2), landing],
};

export function futsalEntranceHeight(x: number, z: number) {
  const dx = x - foot.x, dz = z - foot.z, u = dx * c - dz * s, v = dx * s + dz * c;
  if (Math.abs(u) > width / 2 || v < 0 || v > top) return undefined;
  return Math.min(count, Math.floor(v * count / run) + 1) * rise / count;
}

const gateLeft = -5.75, gateRight = -width / 2 - 0.18, gateZ = 0.12;
function footprint(left: number, right: number, front: number, back: number) {
  return { points: [point(left, front), point(right, front), point(right, back), point(left, back)] };
}
export const futsalEntranceFootprints = [
  footprint(gateLeft, gateRight, gateZ - 0.04, gateZ + 0.04),
  footprint(gateRight, -width / 2, -0.05, top),
  // Stone and planted return on the right, clear of the grate.
  { points: [point(1.14, -0.35), point(3.53, -1.58), point(4.19, 0.40), point(1.14, top)] },
];

export function drawFutsalEntrance(mesh: WorldMesh) {
  mesh.batch("ground");
  const end = -5.45;
  const concreteFinish = pavingAlong("concrete", foot, landing);
  mesh.withPaving(concreteFinish, () =>
    mesh.quad(at(gateLeft - 0.3, 0.045, end), at(gateLeft - 0.3, 0.045, 0.16),
      at(width / 2, 0.045, 0.16), at(1.65, 0.045, end), 0xa9a79d));
  // The June 2026 view shows a grate against the right-hand stair foot.
  mesh.box(at, 0.82, 0.046, -0.37, 0.57, 0.008, 0.37, 0x77766d);
  for (let u = 0.59; u <= 1.06; u += 0.076)
    mesh.quad(at(u, 0.056, -0.53), at(u, 0.056, -0.21), at(u + 0.02, 0.056, -0.21),
      at(u + 0.02, 0.056, -0.53), 0x53544d);
  mesh.batch("solid", foot);
  const left = -width / 2, right = width / 2;
  // 1212020817 / 1182695577. The bank meets the right stair cheek
  // instead of ending at the first boulder near the school sign.
  mesh.quad(at(1.14, 0, -0.35), at(1.14, 0.29, -0.35), at(3.53, 0.18, -1.58), at(3.53, 0, -1.58), 0x948e7b);
  mesh.quad(at(1.14, 0.29, -0.35), at(1.14, 1.01, top), at(4.19, 0.36, 0.40), at(3.53, 0.18, -1.58), 0x8c875c);
  mesh.quad(at(1.14, 0, -0.35), at(1.14, 0.29, -0.35), at(1.14, 1.01, top), at(1.14, 0, top), 0xa8a08b);
  mesh.withFinish("greenery", () => {
    for (const [u, v, r, y] of [[1.97, 0.13, 0.81, 1.03], [3.08, -0.45, 0.99, 1.18], [2.21, 1.10, 0.98, 1.34]]) {
      mesh.column(at(u, 0.24, v), at(u, y, v), r * 0.91, r, 0x678532, 7, false);
      mesh.column(at(u, y, v), at(u, y + 0.19, v), r, r * 0.55, 0x83a441, 7);
    }
  });
  for (let i = 0; i < count; i++) {
    const y = (i + 1) * rise / count, front = i * run / count, back = i === count - 1 ? top : (i + 1) * run / count;
    mesh.quad(at(left, y - rise / count, front), at(left, y, front), at(right, y, front), at(right, y - rise / count, front), 0xaaa495);
    mesh.withPaving(concreteFinish, () =>
      mesh.quad(at(left, y, front), at(left, y, back), at(right, y, back), at(right, y, front), 0xc7c0af));
    mesh.quad(at(right, 0, front), at(right, y, front), at(right, y, back), at(right, 0, back), 0xa7a391);
  }
  mesh.quad(at(left, 0, top), at(right, 0, top), at(right, rise, top), at(left, rise, top), 0xaaa495);
  for (const u of [gateRight, left])
    mesh.quad(at(u, 0, -0.05), at(u, 0.27, -0.05), at(u, rise + 0.25, top), at(u, 0, top), 0x9e9c8f);
  mesh.quad(at(gateRight, 0.27, -0.05), at(gateRight, rise + 0.25, top), at(left, rise + 0.25, top), at(left, 0.27, -0.05), 0xc0bcac);
  mesh.quad(at(gateRight, 0, -0.05), at(gateRight, 0.27, -0.05), at(left, 0.27, -0.05), at(left, 0, -0.05), 0xa7a495);

  // Both mesh leaves meet on the lower apron. The separate stone stair remains open.
  const middle = (gateLeft + gateRight) / 2;
  for (const u of [gateLeft, middle - 0.045, middle + 0.045, gateRight])
    mesh.box(at, u, 0, gateZ, 0.075, 2.40, 0.085, 0x46845d);
  for (const y of [0.12, 1.25, 2.33])
    mesh.quad(at(gateLeft, y, gateZ), at(gateLeft, y + 0.055, gateZ),
      at(gateRight, y + 0.055, gateZ), at(gateRight, y, gateZ), 0x599164);
  for (let u = gateLeft + 0.2; u < gateRight - 0.1; u += 0.26)
    mesh.quad(at(u, 0.13, gateZ), at(u, 2.36, gateZ), at(u + 0.025, 2.36, gateZ), at(u + 0.025, 0.13, gateZ), 0x77a47c);
}
