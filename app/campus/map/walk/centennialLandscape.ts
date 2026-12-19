import { centennialSouthAxis } from "./centennialGeometry";
import { drawForkGarden, forkGarden, forkSign } from "./forkGarden";
import { pavedWalk, stoneWalk } from "./pavedWalk";
import { slowSign } from "./slowSign";
import type { WorldLabel } from "./worldLabels";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// June 2026 Kakao 1212020306 / 1212020314 / 1212021726, school VR 01 and
// September 2026 front and overhead photographs. Register lawns to the facade
// and its paved crosswalk. Positions and planting dimensions are photo estimates.
const hall = centennialSouthAxis;
const at = frame(hall.x, hall.z, hall.yaw);
const mark = (u: number, v: number) => {
  const [x, , z] = at(u, 0, v);
  return { x, z };
};
const westLawn = [[-38.3, 2.5], [-32.1, -0.1], [-12.2, -0.1], [-12.2, -16.7], [-26.7, -16.7],
  [-29.1, -15.5], [-34.8, -5.2]] as const;
const eastLawn = [[12.2, -16.7], [24.15, -16.7], [24.15, -4.86], [12.2, -4.86]] as const;
const longLawn = [[29.4, -16.6], [37.4, -16.6], [40.5, -14.5], [40.5, 32.4], [31.6, 32.4],
  [31.6, 2.5], [29.4, -2.2]] as const;
// The curved flower panels surround a pale walking ring and a raised flag base.
const rondel = { u: -1.25, v: -35.5 };
const pole = mark(rondel.u, rondel.v);
// 1212021799 and 1212020293 distinguish the slab walk from the darker
// diagonal with two short posts, across the planting strip from the road.
const junction = { x: -153.7, z: 411.45 };
export const centennialStoneWalk = stoneWalk(mark(rondel.u, rondel.v - 5.05), junction,
  1.86, 0.049, 3, 0.59, 0.022, 0x7b766c, 0xb5ab9c);
const postLine = { x: -158.1, z: 413.38 };
export const centennialDiagonal = pavedWalk([
  mark(-28.25, -24.6), { x: -182.6, z: 432.5 }, { x: -171.0, z: 423.15 },
  postLine, { x: -155.4, z: 411.3 }, junction,
], 4.35, 0.034);
export const centennialApron = pavedWalk([
  { x: -154.3, z: 412.15 }, { x: -153.7, z: 409.3 }, { x: -152.25, z: 404.52 },
], 7.1, 0.023);
export const centennialWalkPosts = [-1, 1].map(side => ({
  x: postLine.x + 0.57 * side, z: postLine.z + 0.76 * side, radius: 0.095,
}));

export function centennialSouthPavingHeight(x: number, z: number) {
  if (x < -199 || x > -147 || z < 402 || z > 448) return;
  if (centennialStoneWalk.contains(x, z)) return centennialStoneWalk.height;
  if (centennialDiagonal.contains(x, z)) return centennialDiagonal.height;
  if (centennialApron.contains(x, z)) return centennialApron.height;
  if (Math.hypot(x - pole.x, z - pole.z) <= 5.23) return 0.026;
}

const roadSign = mark(50.0, -33.65);
const plaque = mark(17.55, -5);
const speedLimit = slowSign(roadSign, 0.42);

export const centennialLandscapeLabels: WorldLabel[] = [
  ...speedLimit.labels,
  { text: "백주년기념관", center: at(17.55, 0.285, -5.247), groundAnchor: plaque,
    right: [Math.cos(hall.yaw), -Math.sin(hall.yaw)], width: 1.23, height: 0.146, color: "#b6af72" },
];

const circle = (u: number, v: number, radius: number, sides: number) => Array.from({ length: sides }, (_, i) => {
  const a = i * Math.PI * 2 / sides;
  return mark(u + radius * Math.cos(a), v + radius * Math.sin(a));
});

export const centennialLandscapeFootprints = [{ points: circle(rondel.u, rondel.v, 1.82, 12) }, forkGarden];
const trees = [
  { u: -29.7, v: -13.9, radius: 0.24, height: 8.4, spread: 3.15, lean: -0.98, pine: true },
  { u: -11.7, v: -28.9, radius: 0.18, height: 4.85, spread: 1.92, lean: 0.06, pine: false },
  { u: 19.7, v: -27.4, radius: 0.26, height: 9.2, spread: 3.35, lean: -1.14, pine: true },
  // Two separate crowns mark the southwest bend in both street views.
  { u: -40.35, v: -8.45, radius: 0.31, height: 10.2, spread: 3.7, lean: 1.18, pine: true },
  { u: -32.40, v: -21.65, radius: 0.27, height: 9.8, spread: 3.45, lean: -0.66, pine: true },
] as const;
export const centennialLandscapeTrunks = [
  ...centennialWalkPosts, forkSign,
  { ...roadSign, radius: 0.065 }, ...trees.map(tree => ({ ...mark(tree.u, tree.v), radius: tree.radius })),
];

function curb(mesh: WorldMesh, ring: readonly (readonly [number, number])[], top: number, stone: number) {
  for (const [i, [u, v]] of ring.entries()) {
    const [x, z] = ring[(i + 1) % ring.length];
    mesh.quad(at(u, 0.015, v), at(u, top, v), at(x, top, z), at(x, 0.015, z), stone);
  }
}

function shrub(mesh: WorldMesh, u: number, v: number, width: number, depth: number, height: number, color: number) {
  const atShrub = (angle: number, radius: number, y: number): Vertex =>
    at(u + Math.cos(angle) * width * radius, y, v + Math.sin(angle) * depth * radius);
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7, b = (i + 1) * Math.PI * 2 / 7;
    const highA = atShrub(a, 0.63, height * 0.91), highB = atShrub(b, 0.63, height * 0.91);
    mesh.quad(atShrub(a, 1, height * 0.25), highA, highB, atShrub(b, 1, height * 0.25), color);
    mesh.triangle(highA, at(u - width * 0.11, height + 0.07, v), highB, color, 1.05);
  }
}

function clippedRing(mesh: WorldMesh, u: number, v: number, width: number, depth: number, height: number) {
  const rim = (i: number, scale: number, y: number) => {
    const a = 0.24 + i * Math.PI / 3;
    return at(u + width * scale * Math.cos(a), y, v + depth * scale * Math.sin(a));
  };
  for (let i = 0; i < 6; i++) {
    const a = rim(i, 0.85, height), b = rim(i + 1, 0.85, height);
    mesh.quad(rim(i, 1, 0.07), a, b, rim(i + 1, 1, 0.07), 0x63823c);
    mesh.quad(a, rim(i, 0.58, 0.09), rim(i + 1, 0.58, 0.09), b, 0x769747);
  }
}

function drawRondel(mesh: WorldMesh) {
  const { u, v } = rondel;
  mesh.batch("ground", pole);
  mesh.floor(circle(u, v, 5.23, 18), 0.026, 0xafad9a);

  mesh.batch("solid", pole);
  mesh.column(at(u, 0.03, v), at(u, 0.19, v), 1.83, 1.80, 0xb9b6a7, 12);
  mesh.column(at(u, 0.17, v), at(u, 0.32, v), 1.66, 1.48, 0x78954b, 12);
  for (let section = 0; section < 4; section++) {
    // Keep the openings aligned with the walks on either side of the ring.
    const gap = 0.24, step = (Math.PI / 2 - gap * 2) / 4;
    const angle = section * Math.PI / 2 + gap;
    const petal = (a: number, r: number, y: number) => at(u + r * Math.cos(a), y, v + r * Math.sin(a));
    for (let i = 0; i < 4; i++) {
      const start = angle + i * step, end = start + step;
      mesh.quad(petal(start, 3.59, 0.08), petal(end, 3.59, 0.08), petal(end, 5.09, 0.108), petal(start, 5.09, 0.108),
        i % 2 ? 0x668841 : 0x76964a);
      mesh.quad(petal(start, 5.09, 0.026), petal(start, 5.09, 0.125), petal(end, 5.09, 0.125), petal(end, 5.09, 0.026), 0xb3b4a0);
    }
  }
  mesh.column(at(u, 0.24, v), at(u, 1.43, v), 0.17, 0.125, 0x416e64, 6, false);
  mesh.column(at(u, 1.42, v), at(u, 8.9, v), 0.064, 0.033, 0xa3adab, 6, false);
  // The flag is shown folded toward the pole as in the September front view.
  mesh.quad(at(u, 8.82, v), at(u - 0.53, 8.74, v - 0.18), at(u - 0.38, 7.63, v - 0.12), at(u, 7.54, v), 0xf4f0e4);
  mesh.triangle(at(u - 0.16, 8.37, v - 0.061), at(u - 0.37, 8.21, v - 0.14), at(u - 0.14, 8.17, v - 0.061), 0xb65455);
  mesh.triangle(at(u - 0.37, 8.21, v - 0.14), at(u - 0.16, 8.02, v - 0.07), at(u - 0.14, 8.17, v - 0.061), 0x536b87);
}

function drawRoadSign(mesh: WorldMesh) {
  speedLimit.draw(mesh);

  mesh.batch("solid", plaque);
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI * 2 / 9, b = (i + 1) * Math.PI * 2 / 9;
    mesh.triangle(at(17.55, 0.464, -5.245),
      at(17.55 + 0.065 * Math.cos(a), 0.464 + 0.065 * Math.sin(a), -5.245),
      at(17.55 + 0.065 * Math.cos(b), 0.464 + 0.065 * Math.sin(b), -5.245), 0xbcb9a4);
  }
}

function drawTrees(mesh: WorldMesh) {
  for (const tree of trees) {
    const { u, v, radius, height, spread, lean, pine } = tree;
    mesh.batch("shadow", mark(u, v));
    mesh.floor(circle(u + lean * 0.64, v + 0.45, spread * 1.07, 9), 0.057, 0x354932);
    mesh.floor(circle(u - spread * 0.42, v - 0.25, spread * 0.68, 7), 0.058, 0x3f5334);
    mesh.batch("solid", mark(u, v));
    const lower = at(u, 0, v), bend = at(u + lean * 0.32, height * 0.46, v + 0.24);
    mesh.column(lower, bend, radius, radius * 0.62, 0x755c4b, 5, false);
    mesh.column(bend, at(u + lean, height * 0.82, v), radius * 0.62, 0.06, 0x755c4b, 5, false);
    const caps = pine ? [[-0.57, 0.69, 0.76], [0.14, 0.85, 1], [0.34, 0.98, 0.62]] : [[0, 0.85, 1]];
    for (const [skew, rise, size] of caps) {
      const center = u + lean + skew * spread, y = height * rise;
      const level = (i: number, r: number, h: number) => {
        const a = i * Math.PI / 3 + skew;
        const irregular = 1 + Math.sin(i * 2.1) * 0.075;
        return at(center + spread * size * r * irregular * Math.cos(a), y + h,
          v + spread * size * r * 0.77 * Math.sin(a));
      };
      const crown = pine ? 0x526c44 : 0x76934d;
      const thickness = pine ? 0.82 : 1.65;
      for (let i = 0; i < 6; i++) {
        const a = level(i, 1, 0), b = level(i + 1, 1, 0);
        mesh.triangle(a, at(center - 0.21, y + thickness, v + 0.14), b, crown);
        mesh.triangle(b, at(center + 0.09, y - thickness * 0.46, v), a, crown, 0.84);
      }
    }
  }
}

export function drawCentennialLandscape(mesh: WorldMesh) {
  centennialApron.draw(mesh, "asphalt", 0x80827e);
  centennialDiagonal.draw(mesh, "asphalt", 0x746e6a, 0.13);
  centennialStoneWalk.draw(mesh);
  drawForkGarden(mesh);
  for (const post of centennialWalkPosts) {
    mesh.batch("solid", post);
    const p = (y: number): Vertex => [post.x, y, post.z];
    mesh.column(p(0.033), p(0.48), post.radius, post.radius, 0x8c8b84, 8);
    mesh.column(p(0.48), p(0.56), post.radius, post.radius, 0xede1b2, 8);
    mesh.column(p(0.56), p(0.64), post.radius, post.radius * 0.94, 0x686866, 8);
  }
  // Keep the two front lawns and the east planting strip off the stair and ramp.
  mesh.batch("ground", hall);
  for (const lawn of [westLawn, eastLawn, longLawn]) {
    mesh.floor(lawn.map(([u, v]) => mark(u, v)), 0.028, 0x7d9a4f);
  }
  const westCollar = [[-35.12, -20.28], [-33.2, -19.87], [-31.14, -20.17], [-30.78, -21.28],
    [-31.67, -22.81], [-33.53, -23.55], [-35.21, -22.73], [-35.48, -21.53]] as const;
  mesh.floor(westCollar.map(([u, v]) => mark(u, v)), 0.031, 0x637e3c);
  mesh.batch("solid", hall);
  for (const lawn of [westLawn, eastLawn, longLawn]) curb(mesh, lawn, 0.082, 0xa7a68e);
  curb(mesh, westCollar, 0.102, 0xa6a18e);
  for (const [u, v, width, depth, h] of [
    [-33.9, -6.6, 1.62, 3.17, 0.41],
    [36.8, -4.75, 1.77, 2.08, 0.38], [34.4, 2.25, 1.72, 2.25, 0.57], [33.7, 29.3, 1.47, 1.59, 0.54],
  ]) shrub(mesh, u, v, width, depth, h, v < 0 ? 0x6d8d41 : 0x61813d);
  for (const [u, v, width, depth, h] of [[34.2, -9.7, 2.1, 2.9, 0.34], [36.55, 8.65, 2.38, 2.66, 0.31],
    [35.9, 15.9, 2.73, 2.87, 0.35], [35.8, 23.0, 2.58, 2.3, 0.39]]) clippedRing(mesh, u, v, width, depth, h);
  drawRondel(mesh);
  drawRoadSign(mesh);
  drawTrees(mesh);
}
