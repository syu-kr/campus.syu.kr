import { roads, type WorldPoint } from "./campusWorld";
import { distanceToEdge, insideRing } from "./groundMovement";
import { librarySouthFrame, librarySouthStairs } from "./librarySouthFacade";
import { paulNorthFrame } from "./paulNorthEntrance";
import { pavingAlong } from "./pavementFinish";
import { pavedWalk, stoneWalk } from "./pavedWalk";
import type { WorldMesh } from "./worldMesh";

const pavingHeight = librarySouthStairs.base.height;

function point(u: number, v: number): WorldPoint {
  const [x, , z] = librarySouthFrame(u, 0, v);
  return { x, z };
}

function fromPaul(v: number): WorldPoint {
  const [x, , z] = paulNorthFrame(2.65, 0, v);
  return { x, z };
}

// The aerial view and VR 36 place a hedge between the wing and the red pavers.
// The path curves around the wing's return to the grey entrance apron.
const apronJoin = [point(25.86, -4.22), point(26.22, -1.70)] as const;
const pavers = [
  fromPaul(-23.55), point(52.45, -2.75), point(28.6, -2.75), apronJoin[0],
  apronJoin[1], point(28.95, -0.55), point(52.45, -0.55), fromPaul(-28.12),
];
// Kakao 1212021726 / 1730: the west door, S1 and the entire fire bay
// share a paved apron. Follow the north edge of the lane across the bend
// and meet the west walk at its 7.12 m outer edge.
const lane = roads.find(road => road.id === 1554023375)!;
const apron = [
  point(-7.12, -12.94), point(-3.56, -12.43), point(20.55, -12.13),
  point(25.86, -7.18), apronJoin[0], apronJoin[1], point(22.95, -1.40),
  point(22.95, 0), point(0, 0), point(-0.04, 0.55), point(-7.12, 0.58),
];
const apronPaving = pavingAlong("asphalt", point(0, 0));

const hedge = { left: 25.95, right: 52.62, front: 0.0, back: 2.13 };
const hedgeFootprint = { points: [point(hedge.left, hedge.front), point(hedge.left, hedge.back),
  point(hedge.right, hedge.back), point(hedge.right, hedge.front)] };
export const librarySouthPathFootprints = [hedgeFootprint];

// Kakao 1212021069 looks straight down the pale courses, north of the
// clock. The red branch beyond it is distinct from the stones on the lawn.
const westJoin = { x: -37.15, z: 508.58 };
export const libraryCorner = pavedWalk([fromPaul(-26.45), westJoin, { x: -35.9, z: 509.05 }],
  2.36, pavingHeight);
export const libraryDiagonal = stoneWalk(westJoin, { x: -3.55, z: 521.06 },
  1.92, 0.042, 3, 0.65, 0.094, 0x99966f, 0xc6c5b8);

export function librarySouthPathHeight(x: number, z: number) {
  if (libraryDiagonal.contains(x, z)) return libraryDiagonal.height;
  if (libraryCorner.contains(x, z)) return libraryCorner.height;
  if (x < -117 || x > -25 || z < 458 || z > 513) return 0;
  if (insideRing(x, z, pavers) || insideRing(x, z, apron)) return pavingHeight;
  return lane.points.some((p, i) => i > 0 && distanceToEdge({ x, z }, lane.points[i - 1], p) <= lane.width / 2)
    ? 0.023 : 0;
}

export function drawLibrarySouthPath(mesh: WorldMesh) {
  libraryCorner.draw(mesh, "brick", 0xaf7d6e);
  libraryDiagonal.draw(mesh);
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("brick", pavers[1], pavers[2]), () => mesh.floor(pavers, pavingHeight, 0xaf7d6e));
  mesh.withPaving(apronPaving, () => mesh.floor(apron, pavingHeight, 0x93918a));

  const u = (hedge.left + hedge.right) / 2, v = (hedge.front + hedge.back) / 2;
  const width = hedge.right - hedge.left, depth = hedge.back - hedge.front;
  mesh.batch("solid", point(u, v));
  mesh.box(librarySouthFrame, u, 0.033, v, width, 0.11, depth, 0xb7ae9e);
  mesh.box(librarySouthFrame, u, 0.143, v, width - 0.12, 0.40, depth - 0.14, 0x648440);
  mesh.box(librarySouthFrame, u, 0.543, v, width - 0.26, 0.11, depth - 0.40, 0x78974c);
}
