import { frontFace } from "./campusLandmarks";
import { libraryBuilding } from "./centralBuildingGeometry";
import { studentWestFrame as west } from "./studentCenterBuilding";
import { frame, type Frame, type WorldMesh as MeshBuilder } from "./worldMesh";

// Same frame as the student bicycle shelter in athleticsPublicLandscape.
// Kakao 1212020673, from the south and from the parking aisle, June 2026.
const rack = { x: -56.1, z: 399.24, yaw: 1.255 };
const bikes = frame(rack.x, rack.z, rack.yaw);
function footprint(at: Frame, left: number, right: number, front: number, back: number) {
  const points = [[left, front], [left, back], [right, back], [right, front]].map(([u, v]) => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  });
  return { points };
}

// Only the rear screen between the existing posts and the narrow lamp bed
// occupy new ground. Keep both approaches and the open side of the rack clear.
export const observedFixtureFootprints = [
  footprint(bikes, -1.81, 1.81, -0.82, -0.76),
  footprint(west, 0.08, 0.72, -5.65, -3.62),
];

function shelter(mesh: MeshBuilder) {
  mesh.batch("solid", rack);
  const steel = 0x9faea6;
  for (let i = 0; i < 5; i++) {
    const u = -1.87 + i * 0.748;
    frontFace(bikes, mesh, u, u + 0.748, 0.57, 1.72, -0.79, i % 2 ? 0x668f82 : 0x749b8c);
    frontFace(bikes, mesh, u - 0.022, u + 0.022, 0.53, 1.75, -0.755, steel);
  }
  for (const y of [0.54, 1.70]) mesh.box(bikes, 0, y, -0.79, 3.75, 0.051, 0.079, steel);
  // Follow the existing parabola exactly at the panel joins.
  const rib = (u: number, v: number) => bikes(u, 2.44 - 0.33 * v * v, v);
  for (const u of [-2.04, -0.68, 0.68, 2.04]) {
    for (let i = 0; i < 4; i++) {
      const v = -1.08 + i * 0.54;
      mesh.column(rib(u, v), rib(u, v + 0.54), 0.038, 0.038, steel, 4, false);
    }
  }
  // Two lower arches and the round end marker are distinct from the wheel
  // guides. Bicycles and temporary parking notices are not permanent fixtures.
  for (const u of [-0.91, 0.91]) {
    for (let i = 0; i < 6; i++) {
      const x = -0.90 + i * 0.30;
      const arch = (s: number) => bikes(u + s, 0.84 - 0.23 * s * s, -0.59);
      mesh.quad(bikes(u + x, 0.59, -0.59), arch(x), arch(x + 0.30),
        bikes(u + x + 0.30, 0.59, -0.59), 0x63a595);
      mesh.column(arch(x), arch(x + 0.30), 0.022, 0.022, 0x435e59, 4, false);
    }
  }
  const disc = (i: number, r: number) => bikes(1.94, 1.89 + r * Math.cos(i * Math.PI / 6),
    -0.78 + r * Math.sin(i * Math.PI / 6));
  for (let i = 0; i < 12; i++) {
    mesh.triangle(disc(0, 0), disc(i, 0.17), disc(i + 1, 0.17), 0xc5d8df);
    mesh.quad(disc(i, 0.17), disc(i, 0.20), disc(i + 1, 0.20), disc(i + 1, 0.17), 0x577c73);
  }
}

function towerCorner(mesh: MeshBuilder) {
  const [x, , z] = west(0.40, 0, -5.21);
  mesh.batch("solid", { x, z });
  mesh.box(west, 0.40, 0.04, -4.635, 0.64, 0.22, 2.03, 0x925642);
  for (let i = 0; i < 8; i++) {
    const v = -5.51 + 0.25 * i;
    mesh.column(west(0.4, 0.26, v), west(0.4, 0.44 + 0.055 * Math.cos(i), v),
      0.26, 0.21, i % 2 ? 0x789b47 : 0x729343, 5);
  }
  const pole = frame(x, z, 1.255);
  mesh.box(pole, 0, 0.22, 0, 0.13, 3.01, 0.13, 0x556268);
  for (const sign of [-1, 1]) {
    const end = sign * 0.22;
    mesh.column(pole(0, 3.13, 0), pole(0, 3.41, end), 0.066, 0.064, 0x626d72, 4, false);
    mesh.box(pole, 0, 3.34, end, 0.17, 0.15, 0.21, 0x859297);
    mesh.box(pole, 0, 3.32, end, 0.13, 0.025, 0.17, 0xe0dfcf);
  }
  // The short clear awning behind the shelter is attached to the tower.
  for (let i = 0; i < 4; i++) {
    const p = (u: number, k: number) => west(u, 2.68 - 0.021 * k * k, -5.66 - k * 0.18);
    mesh.quad(p(1.09, i), p(1.09, i + 1), p(3.26, i + 1), p(3.26, i), 0x7ba6a1);
    for (const u of [1.09, 2.17, 3.26]) mesh.column(p(u, i), p(u, i + 1), 0.024, 0.024, 0xaebeba, 4, false);
  }
}

// University VR 24. The raised stone inscription and the smaller bronze
// plaque occupy different heights on the brick return beside the stairs.
function libraryPlaques(mesh: MeshBuilder) {
  const corner = libraryBuilding.points[10], end = libraryBuilding.points[11];
  const at = frame(corner.x, corner.z, Math.atan2(end.z - corner.z, corner.x - end.x));
  mesh.batch("solid", corner);
  mesh.box(at, -5.32, 1.86, -2.013, 1.85, 1.23, 0.08, 0x6c543e);
  frontFace(at, mesh, -6.15, -4.49, 1.95, 3.00, -2.06, 0x987956);
  frontFace(at, mesh, -6.07, -5.65, 2.14, 2.88, -2.073, 0x775e45);
  for (let i = 0; i < 7; i++) {
    const y = 2.13 + 0.11 * i;
    frontFace(at, mesh, -5.55, i ? -4.59 : -4.93, y, y + 0.033, -2.075, 0xb2966c);
  }
  // The dark marker sits inside the planted brick enclosure.
  mesh.box(at, -23.61, 0.47, -3.76, 0.74, 1.43, 0.32, 0x625b4a);
  frontFace(at, mesh, -23.85, -23.37, 1.12, 1.48, -3.94, 0x812e29);
}

// VR 35 scene 3. Viewed looking uphill, the central rail and both sides
// have posts with visible thickness; the old vertical sheets vanished edge on.
// Match the existing twenty-two treads, centre landing and divider footprints.
function courtRails(mesh: MeshBuilder) {
  const origin = { x: 13.3, z: 429.2 };
  const at = frame(origin.x, origin.z, 1.52);
  const halfRun = 11 * 0.325, restart = halfRun + 0.94;
  const stations = [[0, 0.042], [halfRun, -1.718], [restart, -1.718], [restart + halfRun, -3.478]];
  mesh.batch("complexSunken", origin);
  const steel = 0xa6a7a0;
  for (const u of [-4.45, 0.42, 5.55]) {
    for (let i = 0; i < stations.length - 1; i++) {
      const [v, y] = stations[i], [end, low] = stations[i + 1];
      const count = i === 1 ? 1 : 3;
      for (let k = 0; k < count; k++) {
        const t = k / count, h = y + t * (low - y), z = v + t * (end - v);
        mesh.column(at(u, h - 0.16, z), at(u, h + 0.93, z), 0.034, 0.034, steel, 5, false);
      }
      mesh.quad(at(u - 0.037, y + 0.948, v), at(u - 0.037, low + 0.948, end),
        at(u + 0.037, low + 0.948, end), at(u + 0.037, y + 0.948, v), 0xe1dfda);
      for (const x of [u - 0.036, u + 0.036]) {
        mesh.quad(at(x, y + 0.892, v), at(x, y + 0.948, v),
          at(x, low + 0.948, end), at(x, low + 0.892, end), steel);
      }
    }
    const [end, low] = stations[3];
    mesh.column(at(u, low, end), at(u, low + 0.936, end), 0.034, 0.034, steel, 5);
  }
}

// 1212020650 and 0653. Keep the existing museum board and its footings.
// A raised border and blue content bands indicate the panel without making
// a claim about the text or the current exhibition.
function museumBoard(mesh: MeshBuilder) {
  const notice = { x: -5.2, z: 396.4 };
  const at = frame(notice.x, notice.z, 0.83);
  mesh.batch("solid", notice);
  for (const y of [0.69, 1.58]) mesh.box(at, 0, y, 0, 0.87, 0.045, 0.105, 0x829893);
  for (const u of [-0.41, 0.41]) mesh.box(at, u, 0.72, 0, 0.035, 0.87, 0.10, 0x72878a);
  for (const [y, width] of [[1.27, 0.58], [1.14, 0.49], [1.02, 0.53], [0.92, 0.41]]) {
    frontFace(at, mesh, -width / 2, width / 2, y, y + 0.036, -0.051, 0x7292ad);
  }
}

export function drawObservedFixtures(mesh: MeshBuilder) {
  shelter(mesh);
  towerCorner(mesh);
  libraryPlaques(mesh);
  courtRails(mesh);
  museumBoard(mesh);
}
