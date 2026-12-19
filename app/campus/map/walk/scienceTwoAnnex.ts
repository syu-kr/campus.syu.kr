import { frontFace } from "./campusLandmarks";
import { drawOutdoorUnit } from "./scienceSurvey";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { scienceTwoAnnexEave, scienceTwoAnnexWestEnds } from "./scienceTwoEntrance";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

// Kakao 1212021088 and 1212021092 show both names over one entrance.
// Naver xDUn2pv_AX6wx0abveGPmA (August 2024) shows the full stone
// landing, its single riser from the asphalt and two narrow yellow strips.
export const scienceTwoAnnexId = 1535572125;
const { north, south } = scienceTwoAnnexWestEnds;
const yaw = Math.atan2(north.z - south.z, south.x - north.x);
const at = frame(north.x, north.z, yaw);
const width = Math.hypot(south.x - north.x, south.z - north.z);
// The June 2026 north and south views both put the center at (4.37, 578.46).
const center = 6.82;
const half = 3.44, edge = -2.19;
const road = 0.037, landing = 0.19;
const posts = [-2.84, 2.84];

function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(center + u, 0, v);
  return { x, z };
}

export const scienceTwoAnnexSidewalk = [[0.93 - center, -half], [half, width - 0.39 - center]].map(([l, r]) =>
  [point(r, 0), point(l, 0), point(l, -1.72), point(r, -1.72)]);
const parkingApron = [point(0.93 - center, -1.72), point(0.93 - center, -9.8),
  point(width - 0.39 - center, -9.8), point(width - 0.39 - center, -1.72)];

const start = { ...point(6.05, -1.34), yaw: -0.14, pitch: -0.01 };
const door = point(0, -0.43);
export const scienceTwoAnnexEntrance = {
  start, door, doorYaw: yaw,
  approach: [start, point(4.1, -1.34), point(3.96, -2.77), point(0, -2.77), point(0, -1.82), door],
};

export const scienceTwoAnnexEntranceFootprints = posts.map(u => ({
  points: [point(u - 0.27, -1.69), point(u + 0.27, -1.69), point(u + 0.27, -1.15), point(u - 0.27, -1.15)],
}));

export function scienceTwoAnnexHeight(x: number, z: number) {
  if (x < -8 || x > 10 || z < 555 || z > north.z) return;
  const dx = x - north.x, dz = z - north.z;
  const u = dx * Math.cos(yaw) - dz * Math.sin(yaw) - center;
  const v = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  if (Math.abs(u) <= half && v >= edge && v <= 0) return landing;
  if (insideRing(x, z, parkingApron)) return road;
}

export const scienceTwoAnnexLabels: WorldLabel[] = [
  { text: "스튜디오", center: at(center, 3.18, -2.27), right: [Math.cos(yaw), -Math.sin(yaw)],
    width: 1.91, height: 0.26, color: "#a7aaa5", groundAnchor: north },
  { text: "운화옥산세미나실", center: at(center, 2.82, -2.27), right: [Math.cos(yaw), -Math.sin(yaw)],
    width: 2.13, height: 0.19, color: "#dad2bb", groundAnchor: north },
];

export function drawScienceTwoAnnex(mesh: WorldMesh) {
  const trim = 0xb1b6b4, glass = 0x537985;
  const face = (left: number, right: number, low: number, high: number, depth: number, color: number) =>
    frontFace(at, mesh, center + left, center + right, low, high, depth, color);

  mesh.batch("ground", north);
  mesh.withPaving(pavingAlong("asphalt", north), () => mesh.floor(parkingApron, road, 0x737876));
  mesh.batch("solid", north);
  mesh.withPaving(pavingAlong("slab", point(0, edge), point(0, 0)), () =>
    mesh.box(at, center, road, edge / 2, half * 2, landing - road, -edge, 0xb9babe));
  for (const v of [-1.86, -0.35]) {
    mesh.box(at, center + 1.18, landing, v, 1.22, 0.009, 0.18, 0xb8a05e);
    for (let u = 0.64; u < 1.77; u += 0.12) mesh.box(at, center + u, landing + 0.009, v, 0.027, 0.006, 0.13, 0x766e48);
  }

  for (const u of [-6.44, -2.36, 2.53, 8.05]) {
    mesh.box(at, center + u, 0, -0.08, 0.28, scienceTwoAnnexEave, 0.22, 0x785a50);
  }
  for (const [left, right] of [[-5.68, -3.51], [3.43, 6.91]]) {
    for (const y of [0.75, 3.93, 7.48, 11.05, 15.17]) {
      face(left, right, y, y + 1.49, -0.05, trim);
      face(left + 0.08, right - 0.08, y + 0.067, y + 1.42, -0.071, glass);
      const mid = (left + right) / 2;
      face(mid - 0.029, mid + 0.029, y + 0.067, y + 1.42, -0.082, trim);
      if (left > 0) for (const u of [mid - 0.84, mid + 0.84])
        face(u - 0.028, u + 0.028, y + 0.067, y + 1.42, -0.082, trim);
    }
  }
  const archSpring = 15.73;
  face(-1.81, 1.81, 3.04, archSpring, -0.11, trim);
  face(-1.73, 1.73, 3.09, archSpring, -0.122, glass);
  for (let i = 0; i < 12; i++) {
    const arc = (j: number) => at(center + 1.81 * Math.cos(j * Math.PI / 12), archSpring + 1.86 * Math.sin(j * Math.PI / 12), -0.11);
    mesh.triangle(at(center, archSpring, -0.11), arc(i + 1), arc(i), trim);
    const inner = (j: number) => at(center + 1.72 * Math.cos(j * Math.PI / 12), archSpring + 1.76 * Math.sin(j * Math.PI / 12), -0.123);
    mesh.triangle(at(center, archSpring, -0.123), inner(i + 1), inner(i), glass);
  }
  for (const y of [5.91, 7.82, 10.64, 12.57, archSpring - 0.02]) face(-1.75, 1.75, y, y + 0.048, -0.14, trim);
  for (const u of [-0.60, 0.60]) face(u - 0.028, u + 0.028, 3.1, archSpring + 1.25, -0.14, trim);
  // 1212021088 shows framed operable panes within the central arch.
  for (const y of [3.62, 7.89, 12.65]) {
    face(-0.58, 0.58, y, y + 1.99, -0.153, 0x3f5356);
    face(-0.50, 0.50, y + 0.08, y + 1.91, -0.164, 0x64878e);
  }

  mesh.box(at, center, 2.64, -1.09, 7.06, 0.88, 2.32, 0x616864);
  // 1212021088. The equipment sits above the projecting canopy, not on the landing.
  drawOutdoorUnit(mesh, at, center + 1.06, 3.52, -0.68);
  for (const u of [-2.42, -1.22, 0, 1.22, 2.42]) face(u, u + 0.026, 2.65, 3.52, -2.265, 0x484f50);
  for (const u of posts) mesh.column(at(center + u, landing, -1.42), at(center + u, 2.65, -1.42), 0.27, 0.27, 0x666260, 8, false);
  face(-2.10, 2.10, landing, 2.64, -0.056, 0x9fa29b);
  for (const [left, right] of [[-2.01, -0.99], [-0.93, -0.05], [0.05, 0.93], [0.99, 2.01]]) {
    face(left, right, landing + 0.05, 2.28, -0.067, 0x314747);
    face(left, right, 2.34, 2.56, -0.067, 0x455a58);
  }
  for (const u of [-1.03, -0.96, 0.96, 1.03]) mesh.box(at, center + u, landing + 0.83, -0.10, 0.035, 0.30, 0.054, trim);
}
