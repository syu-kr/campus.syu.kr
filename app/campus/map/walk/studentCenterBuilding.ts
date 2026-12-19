import type { WorldPoint } from "./campusWorld";
import { frame, ringArea, type WorldMesh } from "./worldMesh";

// GIS building integrated/general contours, November/July 2026. The narrower
// west edge is the dining wing. Its brick stair tower and glazed link are
// visible separately in the 2024 ground-floor plan and June 2026 street views.
const points = [
  [-23.33,429.96], [-11.82,398.2], [-36.12,389.44], [-38.14,395.07],
  [-39.51,394.60], [-46.03,412.18], [-44.47,413.38], [-46.71,421.35],
].map(([x, z]): WorldPoint => ({ x, z }));
export const studentCenterBuilding = { id: 1535572117, height: 16.1, points };

const west = frame(-49.972, 403.694, -Math.atan2(-36.1, 11.8));
function point(u: number, v: number): WorldPoint {
  const [x, , z] = west(u, 0, v);
  return { x, z };
}
export const studentCenterMainWall = [point(4.99, 2.64), point(9.01, 2.64)] as const;
export const studentCenterNorthWall = [point(-3.57, 2.64), point(0.45, 2.64)] as const;
export { west as studentWestFrame, point as studentWestPoint };
const [, , , , southwest, northwest] = points;
export const studentCenterLoungeWall = [northwest, southwest] as const;
export const studentCenterLoungeFraction = 0.91;

function ring(left: number, right: number, front: number, back: number) {
  return [point(left, front), point(left, back), point(right, back), point(right, front)];
}

export const studentCenterAttachments = [
  { points: ring(0.72, 4.72, -5.65, 0.53) },
  { points: ring(-3.60, 9.04, 2.64, 7.10) },
  { points: ring(-15.46, -5.04, 5.40, 8.65) },
];

function panel(mesh: WorldMesh, left: number, right: number, low: number, high: number, depth: number, color: number) {
  mesh.quad(west(left, low, depth), west(left, high, depth), west(right, high, depth), west(right, low, depth), color);
}

function brickWing(mesh: WorldMesh, ring: WorldPoint[], bottom: number, top: number) {
  mesh.floor(ring, top, 0x788a82);
  const outer = -Math.sign(ringArea(ring)) * 0.018;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const at = frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
    const width = Math.hypot(b.x - a.x, b.z - a.z);
    const face = (left: number, right: number, low: number, high: number, depth: number, color: number) => {
      mesh.quad(at(left, low, depth), at(left, high, depth), at(right, high, depth), at(right, low, depth), color);
    };
    face(0, width, bottom, top, 0, 0x926554);
    if (width < 5.0) continue;
    face(0, width, top - 2.85, top - 0.20, outer, 0x6c939e);
    for (let x = 0.23; x < width; x += 0.86) face(x, Math.min(width, x + 0.052), top - 2.85, top - 0.20, outer * 1.4, 0xb4bbba);
    for (const dy of [0.25, 0.96, 1.66, 2.36, 2.85]) face(0, width, top - dy, top - dy + 0.07, outer * 1.4, 0xb4bbba);
    // The west return above the lounge is solid brick below the roof
    // lights. Its ground floor has dedicated continuous glazing.
    if (ring === points && (i === 2 || i === 4)) continue;
    // 1212020653 / 0657. Nine upper lights and six exposed ground-floor
    // bays between CU and the blind brick return. Pale projecting lintels.
    if (ring === points && i === 1) {
      // Heights and projections follow the southeast façade in 0653/0657.
      // The two return pipes bracket the row above the charging bays.
      for (const x of [5.33, 24.87]) {
        face(x, x + 0.14, 0, top - 2.85, outer * 5, 0x663e35);
        face(x + 0.07, x + 0.12, 0.08, top - 2.85, outer * 5.5, 0xad6854);
      }
      for (let bay = 0; bay < 9; bay++) {
        const x = 5.92 + bay * 2.26;
        for (const y of bay < 6 ? [1.00, 4.96] : [4.96]) {
          face(x, x + 1.42, y, y + 1.9, outer, 0x393b3a);
          face(x + 0.05, x + 1.37, y + 0.06, y + 1.88, outer * 1.5, y < 2 ? 0x9eadab : 0x70878b);
          // Project the light lintels so the underside remains visible up close.
          face(x - 0.10, x + 1.52, y + 1.9, y + 2.06, outer * 9, 0xe6e1ce);
          mesh.quad(at(x - 0.10, y + 1.9, 0), at(x - 0.10, y + 1.9, outer * 9),
            at(x + 1.52, y + 1.9, outer * 9), at(x + 1.52, y + 1.9, 0), 0x45443d);
          const rail = y + (y < 2 || bay > 1 ? 0.5 : 1.33);
          face(x, x + 1.42, rail, rail + 0.083, outer * 3, 0x3c4143);
          if (y > 2) {
            // The two windows nearest the store have a divided toplight.
            const from = bay < 2 ? rail : y;
            face(x + 0.68, x + 0.74, from, y + 1.9, outer * 3, 0x41494a);
          } else {
            for (let k = 0; k < 8; k++) {
              const post = x + 0.06 + k * 0.18;
              face(post, post + 0.038, y - 0.12, rail, outer * 5, 0x393f3a);
            }
            face(x, x + 1.42, y - 0.12, y - 0.05, outer * 5, 0x484b48);
          }
        }
      }
      continue;
    }
    for (const base of [1.12, 4.96].filter(height => height >= bottom)) {
      for (let x = 0.91; x + 1.72 < width; x += 3.03) face(x, x + 1.72, base, base + 1.80, outer, 0x729094);
    }
  }
}

export function drawStudentCenterBuilding(mesh: WorldMesh) {
  mesh.batch("solid", southwest);
  const lower = 10.87, upper = 14.32;
  brickWing(mesh, points, 0, lower);
  // Upper classrooms stop before both stepped ends. The long dark skylight is
  // distinct from the otherwise flat roof in the public LoD4 model.
  const upperRing = [point(-6.87, 6.58), point(-6.87, 27.45), point(-4.06, 27.45),
    point(-4.06, 33.65), point(7.85, 33.65), point(7.85, 27.65), point(11.78, 27.65), point(11.78, 7.08)];
  brickWing(mesh, upperRing, lower, upper);
  mesh.box(west, 2.1, upper, 18.4, 1.65, studentCenterBuilding.height - upper, 14.2, 0x4a666f);
  // B04–B07. Dark brick stair core with a narrow, divided vertical light.
  mesh.withFinish("walls", () => mesh.box(west, 2.72, 0, -2.56, 4, 14.80, 6.18, 0x634f49));
  mesh.box(west, 2.72, 14.8, -2.56, 4.10, 0.27, 6.24, 0xb7b8af);
  panel(mesh, 1.02, 1.46, 1.50, 13.25, -5.665, 0x30404a);
  for (const y of [3.83, 6.94, 10.05, 13.18]) panel(mesh, 1, 1.48, y, y + 0.085, -5.68, 0x999f9e);
  mesh.box(west, 2.72, 0, 3.57, 4.54, 11.90, 6.24, 0x749099);
  mesh.box(west, -1.56, 0, 4.87, 4.08, 10.87, 4.46, 0x56757c);
  // June 2026 1212020681/0723. To the left of the projecting stair tower
  // the dark panes span two storeys over a much lower glazed entrance.
  mesh.box(west, -10.25, 0, 7.025, 10.42, 10.87, 3.25, 0x58696b);
  panel(mesh, -15.46, -5.04, 3.02, 10.61, 5.38, 0x46636c);
  for (let i = 0; i <= 10; i++) {
    const u = -15.46 + i * 1.034;
    panel(mesh, u, u + 0.08, 3.02, 10.75, 5.35, 0x2f4048);
  }
  for (let i = 0; i <= 5; i++) {
    const y = 3.02 + i * 1.51;
    panel(mesh, -15.46, -5.04, y, y + 0.08, 5.33, 0x2f4048);
  }
  panel(mesh, -15.46, -5.04, 0.04, 3.02, 5.36, 0x97a5a3);
  panel(mesh, -11.65, -5.04, 0.04, 2.8, 5.34, 0x4a6561);
  panel(mesh, -8.52, -6.26, 0.04, 2.27, 5.32, 0x344a48);
  for (const u of [-14.2, -12.95, -11.65, -10.08, -8.52, -7.4, -6.26, -5.15])
    panel(mesh, u, u + 0.07, 0.04, 2.85, 5.29, 0xbbc4be);
  panel(mesh, -11.65, -5.04, 2.25, 2.68, 5.27, 0xd2cec2);
  mesh.box(west, -10.25, 2.84, 5.18, 10.46, 0.18, 0.58, 0xc6c3b8);
  // Preserve the location of the blue information panel without inventing text.
  panel(mesh, -3.56, 0.44, 4.53, 11.14, 2.58, 0x5d89b7);
  for (let y = 5.1; y < 10.8; y += 0.95) panel(mesh, -3.49, 0.37, y, y + 0.43, 2.56, 0xabbfd3);
  mesh.box(west, 7.0, 0, 4.87, 4.08, 15.73, 4.46, 0x52747e);
  mesh.box(west, 7.0, 15.73, 4.87, 4.14, 0.18, 4.53, 0xbac4bf);
  // 1212020673. The projecting dark framing and flights show through
  // the glass above the west staircase, between the two brick volumes.
  for (let i = 0; i < 5; i++) {
    const y = 4.49 + 2.22 * i;
    const left = i % 2 ? 8.73 : 5.28, right = i % 2 ? 5.28 : 8.73;
    mesh.quad(west(left, y, 2.61), west(left, y + 0.20, 2.61),
      west(right, y + 2.42, 2.61), west(right, y + 2.22, 2.61), 0x354e58);
    panel(mesh, 4.98, 9.03, y, y + 0.15, 2.57, 0x304550);
  }
  for (const x of [5.07, 5.96, 6.93, 7.94, 8.85])
    panel(mesh, x, x + 0.095, 4.18, 15.75, 2.55, 0x243b46);
}

const glassSign = (text: string, y: number, width: number) => ({
  text, center: west(-10.25, y, 5.28), right: [0.3107, -0.9505] as [number, number],
  width, height: 0.56, color: "#f1f3ef",
});
export const studentCenterGlassLabels = [
  glassSign("대학일자리본부", 7.0, 6.35), glassSign("일자리플러스센터", 5.69, 7.44),
  { ...glassSign("BAKERY LAB", 2.46, 3.22), center: west(-8.35, 2.46, 5.24), height: 0.23, color: "#313d39" },
];

export const studentCenterTowerLabel = {
  text: "학생회관", center: west(3.35, 10.4, -5.68), right: [0.3107, -0.9505] as [number, number],
  width: 2.1, height: 0.33, color: "#ebe0bb",
};
