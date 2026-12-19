import { museumId, museumNodes, museumOutline as outline } from "./southPassage";
import { insideRing } from "./groundMovement";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

// Official VR 35 links the forecourt directly to the museum lobby. June 2026
// Kakao 1212020650/1212020646 shows the same recessed vestibule and tactile turn.
export const museumBuildingId = museumId;
const edge = museumNodes.findIndex(([id]) => id === 3843786046);
const a = outline[edge], b = outline[edge + 1];
const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
const at = frame(a.x, a.z, yaw);
const left = 0.35, right = 4.8, center = 2.47, back = 3.02, canopy = 3.22;
const walkHeight = 0.061, sill = 0.132;
const apronY = (v: number) => walkHeight + (sill - walkHeight) * Math.max(0, Math.min(1, v / (back - 0.6)));
const point = (u: number, v: number): WorldPoint => {
  const [x, , z] = at(u, 0, v);
  return { x, z };
};

// VR 35 from the plaza and 1212020650 from the deck both show the
// western ground-floor return set behind the projecting glass. The GIS
// perimeter follows the upper edge here, not the wall at pedestrian height.
const west = outline[edge - 1], rear = point(left, back), spring = 2.30;
const recess = [west, rear, point(left, 0), a];
export const museumBuildingFootprint = {
  points: [...outline.slice(0, edge), rear,
    point(right, back), point(right, 0), ...outline.slice(edge + 1)],
};
export const museumPortal = { a, b, canopy, right, west };
const sidewalkStart = { ...point(-7.6, -0.36), yaw: yaw + Math.PI / 2, pitch: -0.055 };
const turn = point(center, -0.36), door = point(center, back - 0.54);
export const museumEntrance = {
  // Look diagonally into the recess from the outer course of the same walk.
  // The longer tactile route from the west remains open in both directions.
  start: { ...point(-0.25, -1.38), yaw: yaw + 0.69, pitch: 0.026 }, door,
  approach: [sidewalkStart, turn, point(center, 0.08), door],
};

// 1212020650 shows the two-line inscription on the right reveal. School
// VR 35_4 supplies the museum's Korean and English names.
const signRight: [number, number] = [-Math.sin(yaw), -Math.cos(yaw)];
export const museumEntranceLabels: WorldLabel[] = [
  { text: "삼육대학교박물관", center: at(right - 0.022, 2.15, 1.40), right: signRight,
    width: 1.97, height: 0.27, color: "#282f34" },
  { text: "SAHMYOOK UNIVERSITY MUSEUM", center: at(right - 0.022, 1.95, 1.40), right: signRight,
    width: 1.94, height: 0.086, color: "#303739" },
];

// S15 reaches the road on the CU side. The museum guide in 1212020650
// turns in from the curb. Limit the tactile treatment to this visible end.
const westBlocks = [{ x: -12.68, z: 391.34 }, { x: -8.1, z: 391.82 }, point(-9.2, -1.53),
  point(-9.2, 0), { x: -5.1, z: 395.3 }, { x: -8.43, z: 396.89 }, { x: -12.65, z: 396.89 }];
// 1212020650/0646. Join the paver fan to the curved wall and CU hedge.
// The visible red island is paving. Mobile pots are not permanent barriers.
const court = [westBlocks[3], a, outline[edge - 1], outline[edge - 2],
  { x: -1.05, z: 405.6 }, { x: -11.04, z: 405.68 }, westBlocks[5], westBlocks[4]];
const island = [[-6.45, 396.18], [-3.85, 397.8], [-3.75, 398.7], [-5.98, 404.41],
  [-9.36, 404.24], [-7.04, 396.68]].map(([x, z]) => ({ x, z }));

export function museumEntranceHeight(x: number, z: number) {
  if (x >= -13 && x <= -2 && z >= 391 && z <= 397 && insideRing(x, z, westBlocks)) return walkHeight;
  if (x >= -12 && x <= a.x && z >= 390 && z <= 406 && insideRing(x, z, court)) return walkHeight;
  const dx = x - a.x, dz = z - a.z;
  const u = dx * Math.cos(yaw) - dz * Math.sin(yaw), v = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  if ((u >= left && u <= right && v >= 0 && v <= back) || insideRing(x, z, recess)) return apronY(v);
  if (u >= -9.2 && u <= right + 0.66 && v >= -1.53 && v < 0) return walkHeight;
}

// Slope the lower edge of the projecting curtain wall up to the entry.
export function drawMuseumOverhang(mesh: WorldMesh) {
  const side = frame(west.x, west.z, -Math.atan2(a.z - west.z, a.x - west.x));
  const length = Math.hypot(a.x - west.x, a.z - west.z);
  const y = (u: number) => spring + (canopy - spring) * u / length;
  mesh.triangle(side(0, spring, 0), side(0, canopy, 0), side(length, canopy, 0), 0x587e83);
  mesh.quad(side(0, spring, -0.06), side(length, canopy, -0.06),
    side(length, canopy - 0.09, -0.06), side(0, spring - 0.09, -0.06), 0xc4c6bf);
  for (let x = 0.07; x + 0.05 < length; x += 0.83) {
    frontFace(side, mesh, x, x + 0.052, y(x), canopy + 0.03, -0.043, 0xafbdb5);
    for (let z = 3.64; z < 16 && x + 0.74 < length; z += 4.43) {
      mesh.quad(side(x, z, -0.064), side(x + 0.69, z + 3.73, -0.064),
        side(x + 0.74, z + 3.73, -0.064), side(x + 0.05, z, -0.064), 0xadc4c8);
    }
  }
}

export function drawMuseumEntrance(mesh: WorldMesh) {
  const paving = (l: number, r: number, near: number, far: number, offset: number, color: number) =>
    mesh.quad(at(l, apronY(near) + offset, near), at(l, apronY(far) + offset, far),
      at(r, apronY(far) + offset, far), at(r, apronY(near) + offset, near), color);
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("brick", westBlocks[0], westBlocks[1]), () =>
    mesh.floor(westBlocks, walkHeight, 0xc7c4b9));
  const walkFinish = pavingAlong("slab", a, point(0, 1));
  mesh.withPaving(walkFinish, () => {
    mesh.floor(court, walkHeight, 0xd4cfc3);
    paving(-9.2, right + 0.66, -1.53, 0, 0, 0xc7c4b9);
    const v = (west.x - a.x) * Math.sin(yaw) + (west.z - a.z) * Math.cos(yaw);
    mesh.quad([west.x, apronY(v), west.z], at(left, sill, back), at(left, walkHeight, 0),
      at(0, walkHeight, 0), 0xb4b3a7);
    paving(left, right, 0, back - 0.6, 0, 0xb4b3a7);
    paving(left, right, back - 0.6, back + 0.01, 0, 0xb4b3a7);
  });
  mesh.withPaving(pavingAlong("brick", island[0], island[1]), () => mesh.floor(island, walkHeight + 0.003, 0xbd7859));
  const tactile = 0xd9b54e;
  mesh.withPaving(pavingAlong("tactileBars", point(-9.44, -1.5), point(-9.44, -0.37)), () =>
    paving(-9.6, -9.28, -1.28, -0.37, 0.009, tactile));
  mesh.withPaving(pavingAlong("tactileDots", point(-9.44, -0.37)), () =>
    paving(-9.69, -9.2, -0.61, -0.13, 0.012, tactile));
  mesh.withPaving(pavingAlong("tactileBars", point(-9.2, -0.37), point(center, -0.37)), () =>
    paving(-9.2, center - 0.16, -0.53, -0.21, 0.009, tactile));
  mesh.withPaving(pavingAlong("tactileBars", turn, door), () => {
    paving(center - 0.16, center + 0.16, -0.53, 0, 0.009, tactile);
    paving(center - 0.16, center + 0.16, 0, back - 0.6, 0.009, tactile);
  });

  mesh.batch("solid", a);
  const stone = 0xe4e1d7, mullion = 0xc2c9c7, glass = 0x314b55;
  mesh.box(at, (left + right) / 2, canopy, back / 2, right - left, 0.09, back, 0x969b94);
  mesh.quad(at(left, canopy, 0), at(right, canopy, 0), at(right, canopy, back), at(left, canopy, back), 0x727e7b);
  for (let u = left + 0.22; u < right; u += 0.58) {
    mesh.box(at, u, canopy - 0.12, back / 2, 0.055, 0.12, back, 0x819092);
  }
  mesh.box(at, (left + right) / 2, canopy - 0.14, 0, right - left, 0.21, 0.12, 0xc4c6bf);
  // Diagonal braces behind the upper glass are visible from the west.
  for (let x = 0.08; x < 5.3; x += 0.83) {
    for (let y = 3.64; y < 16; y += 4.43) {
      mesh.quad(at(x, y, -0.064), at(x + 0.69, y + 3.73, -0.064),
        at(x + 0.74, y + 3.73, -0.064), at(x + 0.05, y, -0.064), 0xadc4c8);
    }
  }
  const face = frame(west.x, west.z, -Math.atan2(rear.z - west.z, rear.x - west.x));
  const width = Math.hypot(rear.z - west.z, rear.x - west.x);
  mesh.quad(face(0, 0, 0), face(0, spring, 0), at(left, canopy, back), at(left, 0, back), stone);
  mesh.quad(face(0, spring, 0), at(0, canopy, 0), at(left, canopy, 0), at(left, canopy, back), 0x788486);
  // Pale exhibition panel on the stone return, excluding temporary copy.
  frontFace(face, mesh, width * 0.13, width * 0.69, 0.38, 2.11, -0.025, 0xe1e3e1);
  frontFace(face, mesh, width * 0.21, width * 0.6, 1.74, 1.82, -0.034, 0x6d8094);
  mesh.box(at, right + 0.065, 0, back / 2, 0.13, canopy, back, stone);
  frontFace(at, mesh, left, right, 0.08, canopy, back - 0.022, glass);
  for (const u of [left, center - 1.19, center, center + 1.19, right])
    frontFace(at, mesh, u - 0.033, u + 0.033, sill, canopy, back - 0.037, mullion);
  frontFace(at, mesh, left, right, 2.27, 2.33, back - 0.041, mullion);
  for (const u of [center - 0.15, center + 0.15])
    frontFace(at, mesh, u - 0.019, u + 0.019, sill + 0.82, sill + 1.17, back - 0.06, 0xd7d5c8);
}
