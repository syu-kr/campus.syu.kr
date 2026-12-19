import { academicEntrances } from "./academicEntrances";
import { centennialDoorThreshold } from "./centennialEntrance";
import { centennialSouthAxis } from "./centennialGeometry";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { musicBuilding } from "./westAcademicGeometry";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// G01–G12 (June 2026) show an overlapping canopy behind the parking
// stripe. Surveyed paths take priority over estimated tree spacing.
const grove = [
  [-370.9, 483.5], [-365.26, 496.8], [-379.05, 525.2], [-363, 521.8],
  [-380.45, 533.6], [-379.85, 539.8], [-363.7, 548.3], [-357.7, 545.7],
  [-354.6, 530], [-373, 550.5], [-364.8, 555.7], [-360.2, 566.9],
  [-354.2, 574.8], [-349.5, 579.1], [-341.7, 582.3], [-332.8, 586.3],
  [-343.7, 570.2], [-349.5, 557.6],
];
export const westSurveyFixtures: { x: number; z: number; radius: number }[] =
  grove.map(([x, z]) => ({ x, z, radius: 0.24 }));
export const westSurveyLabels: WorldLabel[] = [];

// University panorama 16 and Kakao 1212020596. The outer bays are white
// with separate vertical lights. Keep the projected tower and stair core.
export function drawMusicSurveyWall(mesh: WorldMesh, a: WorldPoint, b: WorldPoint) {
  const { points, height } = musicBuilding;
  const start = points.findIndex(p => p.x === a.x && p.z === a.z);
  const end = points.findIndex(p => p.x === b.x && p.z === b.z);
  if (start < 0 || end < 0) return false;
  const edge = Math.abs(start - end) > 1 ? points.length - 1 : Math.min(start, end);
  if (edge === 12 || edge === 13) return true; // Filled by drawRearStairCore.
  const width = Math.hypot(a.x - b.x, a.z - b.z);
  const at = frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
  const white = [0, 1, 2, 7, 8, 9, 10].includes(edge);
  const wall = white ? 0xe8e6dc : 0xb2775f;
  frontFace(at, mesh, 0, width, -0.1, height, 0, wall);
  frontFace(at, mesh, 0, width, height - 0.21, height, -0.04, 0xbcbfb7);
  if (width < 3.6) return true;
  const bays = Math.max(1, Math.round(width / (white ? 3.4 : 2.72)));
  for (let row = 0; row < 3; row++) {
    const y = 1.04 + row * 4;
    if (white) frontFace(at, mesh, 0, width, y - 0.56, y - 0.46, -0.033, 0xafb8b9);
    for (let j = 0; j < bays; j++) {
      const x = width * (j + 0.5) / bays;
      const half = white ? 0.72 : 0.56;
      frontFace(at, mesh, x - half - 0.08, x + half + 0.08, y, y + 1.89, -0.037, 0xe0e4dc);
      frontFace(at, mesh, x - half, x + half, y + 0.09, y + 1.81, -0.054, row ? 0x477476 : 0x365b5f);
      frontFace(at, mesh, x - half, x + half, y + 0.5, y + 0.59, -0.077, 0xb7c3bf);
    }
  }
  return true;
}

// A low rounded tier on an existing hedge or tree. This two-ring profile
// replaces the pointed silhouette without individual leaves or extra trunks.
function clippedTier(mesh: WorldMesh, at: Frame, u: number, y: number, v: number,
  width: number, height: number, depth: number) {
  const rim = (i: number, r: number, up: number) => {
    const a = i * Math.PI / 3 + u;
    return at(u + width * r * Math.cos(a), y + height * up, v + depth * r * Math.sin(a));
  };
  const cap = at(u, y + height, v), bottom = at(u, y - height, v);
  for (let i = 0; i < 6; i++) {
    const a = rim(i, 1, -0.26), b = rim(i + 1, 1, -0.26);
    const c = rim(i, 0.76, 0.58), d = rim(i + 1, 0.76, 0.58);
    mesh.painted(bottom, a, b, [0x253c27, 0x395634, 0x395634]);
    mesh.quad(a, c, d, b, i % 2 ? 0x597c3e : 0x537337);
    mesh.painted(c, cap, d, [0x668538, 0x8ca54b, 0x658737]);
  }
}

function drawSamuelGrove(mesh: WorldMesh) {
  for (const [i, { x, z, radius }] of westSurveyFixtures.entries()) {
    const at = frame(x, z, i * 2.47);
    const fork = 2.67 + (i % 4) * 0.36, h = fork + 3.16 + 0.68 * (i % 3);
    const span = 3.88 + 0.32 * (i % 4);
    mesh.batch("shadow", { x, z });
    mesh.quad(at(-span, 0.08, -1.4), at(-1, 0.08, span),
      at(span, 0.08, 1.07), at(0.38, 0.08, -span), 0x30422b);
    mesh.batch("solid", { x, z });
    mesh.column(at(0, 0, 0), at(0.18, fork, 0), radius, 0.15, 0x574835, 5, false);
    for (const side of [-1, 1]) {
      mesh.column(at(0.18, fork - 0.12, 0), at(side * 1.55, h - 0.65, side),
        0.137, 0.073, 0x534433, 4, false);
    }
    mesh.withFinish("greenery", () => {
      clippedTier(mesh, at, 0.27, h, 0.32, span, 2.61, span * 0.93);
      const underside = at(-1.62, h - 2.51, -0.93);
      const top = at(-1.29, h + 0.91, -0.76);
      const rim = (n: number) => at(-1.57 + 2.9 * Math.cos(n * Math.PI / 3),
        h - 1.2 + 0.37 * (n % 2), -0.96 + 2.48 * Math.sin(n * Math.PI / 3));
      for (let j = 0; j < 6; j++) {
        mesh.painted(underside, rim(j), rim(j + 1), [0x253d2b, 0x355534, 0x365332]);
        mesh.painted(rim(j), top, rim(j + 1), [0x395e36, 0x658447, 0x3e663a]);
      }
    });
  }
}

export function drawWestSurvey(mesh: WorldMesh) {
  drawSamuelGrove(mesh);
  const axis = centennialSouthAxis;
  const south = frame(axis.x, axis.z, axis.yaw);
  mesh.batch("solid", axis);
  for (const x of [-7.95, 0, 7.95]) {
    const half = x === 0 ? 2.225 : 1.65;
    const lintel = centennialDoorThreshold + 2.24;
    frontFace(south, mesh, x - half, x + half, lintel, lintel + 0.39, 4.175, 0x37525a);
    if (x === 0) continue;
    for (const offset of [-0.19, 0.19]) {
      frontFace(south, mesh, x + offset - 0.026, x + offset + 0.026,
        centennialDoorThreshold + 0.85, centennialDoorThreshold + 1.27, 4.09, 0xd8dacf);
    }
  }
  const smith = academicEntrances.smith.site;
  const samuel = academicEntrances.samuel.site;
  mesh.withFinish("greenery", () => {
    // Additional layers within existing crowns, off the walking line.
    for (const [x, z, y, width, height] of [
      [-270.4, 383.8, 5.55, 2.87, 1.67],
      [-261.14, 398.52, 5.22, 2.36, 1.48],
      [-255.45, 402.46, 5.28, 2.63, 1.68],
    ]) {
      mesh.batch("solid", { x, z });
      clippedTier(mesh, frame(x, z), 0.17, y, 0.06, width, height, width * 0.84);
    }
    // Earlier trees remain in place. A low canopy overlaps the parked
    // cars in G01–G04 and the lone tree inside the bend in G11–G12.
    for (const [x, z] of [[-370.3, 492.9], [-370.8, 500.1], [-368.1, 507.8],
      [-366.83, 515.28], [-343.58, 591.25]]) {
      mesh.batch("solid", { x, z });
      clippedTier(mesh, frame(x, z), -2.16, 5.49, 0.6, 3.72, 1.91, 3.08);
    }
    // VR 03. Small evergreen balls sit above the straight clipped hedge.
    mesh.batch("solid", smith.origin);
    for (const u of [-7.62, -4.18, 4.25, 9.17]) {
      clippedTier(mesh, smith.at, u, 0.85, -1, 0.93, 0.81, 0.74);
    }
    for (const u of [-9.1, 6.2, 7.72]) {
      mesh.column(smith.at(u, 0.4, -1.06), smith.at(u + 0.17, 2.32, -1.04), 0.088, 0.05, 0x60533f, 5, false);
      clippedTier(mesh, smith.at, u + 0.17, 2.27, -1.04, 0.92, 0.73, 0.72);
    }
    // Same planted strip as the broken row on the VR 06 forecourt.
    mesh.batch("solid", samuel.origin);
    for (const u of [-21.8, -9.4, 8.4, 15.2, 26.5]) {
      clippedTier(mesh, samuel.at, u, 1.54, 2.1, 1.09, 0.72, 0.91);
    }
  });
}
