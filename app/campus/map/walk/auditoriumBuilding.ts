import type { WorldPoint } from "./campusWorld";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// VWorld GIS building footprint on 2026-11-06, in campus world coordinates.
// The public register gives 2F/B1 and no height. LoD4 samples relative to the
// forecourt give about 16.2 m at the central cornice, 15.2 m at the stone wings,
// 13.9 m along the barrel ridge and 11.1 m at the side eave.
export const auditoriumCornice = 16.2;
export const auditoriumWingTop = 15.2;
export const auditoriumEave = 11.1;
const eave = auditoriumEave, ridge = 13.9;
const points = [
  [-145.03, 591.48], [-144.69, 590.46], [-168.21, 581.57], [-168.65, 582.58],
  [-175.34, 579.96], [-181.39, 597.65], [-187.84, 626.04], [-158.81, 636.67],
  [-140.88, 602.00], [-138.10, 593.98],
].map(([x, z]): WorldPoint => ({ x, z }));
export const auditoriumBuilding = { id: 382309966, points, height: auditoriumCornice };

function between(a: WorldPoint, b: WorldPoint, t: number): WorldPoint {
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}

const [eastInset, eastPortico, westPortico, westInset, southWest, westBend,
  northWest, northEast, eastBend, southEast] = points;
export const westJoin = between(southWest, westBend, 0.44);
export const westDoorBay = 3.65;
const eastJoin = eastBend;
const upright = (p: WorldPoint, y: number): Vertex => [p.x, y, p.z];

function wall(mesh: WorldMesh, a: WorldPoint, b: WorldPoint, bottom: number, top: number, color: number) {
  mesh.quad(upright(a, bottom), upright(a, top), upright(b, top), upright(b, bottom), color);
}

function vaultedRoof(mesh: WorldMesh) {
  const bands = 12;
  const height = (t: number) => eave + (ridge - eave) * (1 - (2 * t - 1) ** 2);
  wall(mesh, westJoin, eastJoin, 0, eave, 0xd7d9d1);
  wall(mesh, northEast, northWest, 0, eave, 0xd4d6cc);
  for (let i = 0; i < bands; i++) {
    const left = i / bands, right = (i + 1) / bands;
    const southA = between(westJoin, eastJoin, left), southB = between(westJoin, eastJoin, right);
    const northA = between(northWest, northEast, left), northB = between(northWest, northEast, right);
    const low = height(left), high = height(right);
    mesh.quad(upright(southA, low), upright(northA, low), upright(northB, high), upright(southB, high),
      i % 2 ? 0x9fb6b8 : 0xa8bfc0);
    // The two ends of the shallow arched roof close against the gable and portico.
    mesh.quad(upright(northB, eave), upright(northB, high), upright(northA, low), upright(northA, eave), 0xd4d6cc);
    mesh.quad(upright(southA, eave), upright(southA, low), upright(southB, high), upright(southB, eave), 0xd7d9d1);
  }
}

function westWall(mesh: WorldMesh, a: WorldPoint, b: WorldPoint, firstBay: number, endInset = 1.55) {
  const seam = 0xe3e3d6;
  // A straight row of concrete pilasters frames the west lane in June 2026 imagery.
  wall(mesh, a, b, 0, eave, 0xd9d9cf);
  const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
  const edge = frame(a.x, a.z, yaw);
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  for (let u = firstBay; u < length - endInset; u += 5.1) {
    mesh.box(edge, u, 0, 0.08, 0.53, eave, 0.65, seam);
  }
  mesh.box(edge, length / 2, eave - 0.22, 0.06, length, 0.22, 0.45, seam);
  if (a === westBend) westLanePanels(mesh, edge, firstBay, length - endInset);
}

// Kakao 1212021359, looking north. The pair of low dark windows straddles
// a projecting rib. Leave the grey service doors on the far return untouched.
function westLanePanels(mesh: WorldMesh, edge: ReturnType<typeof frame>, first: number, end: number) {
  function strip(a: number, b: number, bottom: number, top: number, out: number, color: number) {
    mesh.quad(edge(a, bottom, out), edge(b, bottom, out), edge(b, top, out), edge(a, top, out), color);
  }
  for (let y = 1.52; y < eave - 0.22; y += 1.52) {
    strip(0.03, end, y, y + 0.025, 0.015, 0x969e9e);
    for (let u = first; u < end; u += 5.1) {
      strip(u - 0.265, u + 0.265, y, y + 0.025, 0.418, 0x999f9d);
    }
  }
  const rib = first + 2 * 5.1;
  for (const [u, y] of [[rib - 1.22, 2.78], [rib + 1.17, 2.78], [rib + 1.17, 7.4]]) {
    strip(u - 0.56, u + 0.56, y, y + 1.29, 0.033, 0x242c31);
    strip(u - 0.48, u + 0.48, y + 0.09, y + 0.41, 0.047, 0x405057);
    strip(u - 0.48, u + 0.48, y + 0.48, y + 1.19, 0.047, 0x2c3e46);
  }
  for (const u of [rib - 0.39, rib + 5.49]) {
    mesh.column(edge(u, 0.04, 0.08), edge(u, eave - 0.22, 0.08), 0.061, 0.061, 0xbac5c5, 5, false);
    for (const y of [1.8, 4.85, 7.9]) strip(u - 0.066, u + 0.066, y, y + 0.07, 0.147, 0x7a8683);
  }
}

// 1212021351. Only the short projection beside the shuttle queue has the
// staggered windows and drain. The pilasters start beyond the return.
function shuttleStoneWall(mesh: WorldMesh) {
  const dx = westJoin.x - southWest.x, dz = westJoin.z - southWest.z;
  // Keep the projection beside the door. Use one cladding face for the
  // reveal, drain and window banks viewed from the shuttle queue.
  const local = frame(southWest.x, southWest.z, -Math.atan2(dz, dx));
  const at = (x: number, y: number, z: number) => local(x, y, z + 0.345);
  const width = Math.hypot(dx, dz);
  function panel(left: number, right: number, low: number, high: number, depth: number, color: number) {
    mesh.quad(at(left, low, depth), at(right, low, depth), at(right, high, depth), at(left, high, depth), color);
  }
  for (const edge of [0, width]) {
    mesh.quad(at(edge, 0, -0.345), at(edge, 0, 0), at(edge, auditoriumWingTop, 0),
      at(edge, auditoriumWingTop, -0.345), 0x999e97);
  }
  mesh.withFinish("splitStone", () => panel(0, width, 0, auditoriumWingTop, 0, 0xb6b7ae));
  for (let y = 0.44; y < auditoriumWingTop; y += 0.44) {
    panel(0, width, y - 0.018, y, 0.012, 0x727875);
    for (let u = Math.round(y / 0.44) % 2 ? 0.41 : 0.82; u < width - 0.02; u += 0.82) {
      panel(u - 0.019, u, y - 0.44, y, 0.013, 0x757a75);
    }
  }

  const pipe = width * 0.56;
  mesh.column(at(pipe, 0, 0.14), at(pipe, auditoriumWingTop, 0.14), 0.09, 0.09, 0xdfe2db, 6);
  for (const [left, right, sill, panes] of [[0.28, pipe - 0.29, 1.26, 4], [pipe + 0.28, width - 0.33, 2.26, 3]]) {
    for (const y of [sill, sill + 2.46, sill + 6.96, sill + 10.44]) {
      panel(left - 0.08, right + 0.08, y - 0.09, y + 1.14, 0.033, 0x505955);
      panel(left, right, y, y + 1.05, 0.054, y < 3 ? 0x314c53 : 0x27628a);
      for (let i = 1; i < panes; i++) {
        const u = left + (right - left) * i / panes;
        panel(u - 0.034, u + 0.034, y, y + 1.05, 0.074, 0x252f34);
      }
    }
  }
}

export function drawAuditoriumBuilding(mesh: WorldMesh) {
  const light = 0xd2d1c6, roof = 0xbfcac4;
  mesh.batch("solid", northEast);
  vaultedRoof(mesh);
  westWall(mesh, westJoin, westBend, westDoorBay);
  // Leave both northern reveals to drawAuditoriumWestEntrance. The last
  // regular pilaster would otherwise bisect the metal double doors.
  westWall(mesh, westBend, northWest, 1.8, 9.0);
  wall(mesh, eastJoin, northEast, 0, eave, 0xd6d8d0);

  // LoD4 shows a flat entrance block in front of the vaulted main hall.
  // The stone flanks sit just below the projecting central cornice.
  const westFront = { x: -177.7, z: 576.2 }, eastFront = { x: -140.6, z: 590.7 };
  const frontLeft = between(westFront, eastFront, 0.11), frontRight = between(westFront, eastFront, 0.89);
  mesh.floor([westFront, westJoin, eastJoin, eastFront], auditoriumWingTop, roof);
  wall(mesh, westFront, southWest, 0, auditoriumWingTop, light);
  shuttleStoneWall(mesh);
  wall(mesh, eastJoin, southEast, 0, auditoriumWingTop, light);
  wall(mesh, southEast, eastFront, 0, auditoriumWingTop, light);
  wall(mesh, westJoin, eastJoin, ridge, auditoriumWingTop, light);
  mesh.floor([frontLeft, westInset, westPortico, eastPortico, eastInset, frontRight], auditoriumCornice - 0.12, 0xc8cbc3);
  wall(mesh, frontRight, eastInset, auditoriumWingTop, auditoriumCornice - 0.12, light);
  wall(mesh, eastInset, westInset, auditoriumWingTop, auditoriumCornice - 0.12, light);
  wall(mesh, westInset, frontLeft, auditoriumWingTop, auditoriumCornice - 0.12, light);
}
