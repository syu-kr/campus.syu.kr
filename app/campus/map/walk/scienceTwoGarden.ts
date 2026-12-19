import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// The October orthophoto keeps the apron west of the rotary's lane edge.
export const scienceTwoBasin = { x: 1.2, z: 512.2, radius: 3.45 };
export const scienceTwoClock = { x: -1.85, z: 519.12 };
const apronY = 0.056;
const points = (pairs: readonly (readonly [number, number])[]) => pairs.map(([x, z]) => ({ x, z }));
const apron = points([[-4.2, 510.2], [-3.7, 507.9], [-1.1, 506.2], [2.5, 506.2],
  [4.6, 507.7], [6.0, 509.4], [6.55, 512.1], [6.3, 514.4], [5.2, 516.9],
  [3.05, 518.45], [0.2, 518.7], [-2.45, 517.6], [-4.0, 515.08]]);
// The paving fans out between the library walk and the first zebra bar.
// Leave the paint and the footprint of the clock in place.
const brickEdge = points([[-4.24, 521.83], [-3.50, 520.03], [-5.3, 519.96],
  [-4.99, 518.14], [-1.58, 518.03], [2.82, 518.65], [3.23, 520.02],
  [-0.15, 521.03], [-1.12, 522.94]]);

// June panoramas show two low clipped beds separated by the paved east entrance.
const beds = [
  points([[2.15, 506.7], [4.43, 507.85], [5.53, 509.53], [5.85, 510.9],
    [4.94, 510.88], [4.52, 509.75], [3.35, 508.48], [1.97, 507.77]]),
  points([[5.88, 513.0], [5.65, 514.68], [4.7, 516.47], [3.08, 517.77],
    [1.65, 518.15], [1.35, 517.2], [2.9, 516.8], [4.06, 515.8], [4.82, 514.38], [5, 513.06]]),
];
const benches = [{ x: -1.2, z: 507.48, yaw: -0.37 }, { x: -0.8, z: 516.32, yaw: 0.43 }];
const trees = [
  { x: 2.37, z: 507.43, radius: 0.17, height: 3.65, spread: 2.24 },
  { x: 4.76, z: 514.76, radius: 0.16, height: 3.45, spread: 2.52 },
  { x: 1.76, z: 517.40, radius: 0.31, height: 5.5, spread: 3.18 },
];
const basinRing = Array.from({ length: 16 }, (_, i): WorldPoint => {
  const angle = i * Math.PI / 8;
  const { x, z, radius } = scienceTwoBasin;
  return { x: x + radius * Math.cos(angle), z: z + radius * Math.sin(angle) };
});
const clockYaw = 0.2 + Math.PI / 2, dialY = 4.78;
const clockFrame = frame(scienceTwoClock.x, scienceTwoClock.z, clockYaw);
export const scienceTwoGardenLabels: WorldLabel[] = [-1, 1].map(side => ({
  text: "", surface: "clockFace", center: clockFrame(0, dialY, side * 0.166), groundAnchor: scienceTwoClock,
  right: [-side * Math.cos(clockYaw), side * Math.sin(clockYaw)], width: 1, height: 1, color: "#e0e4df",
}));
const footprint = (at: ReturnType<typeof frame>, halfWidth: number, halfDepth: number) =>
  points([[-halfWidth, -halfDepth], [halfWidth, -halfDepth], [halfWidth, halfDepth], [-halfWidth, halfDepth]]
    .map(([u, v]): [number, number] => { const [x, , z] = at(u, 0, v); return [x, z]; }));

export const scienceTwoGardenFootprints = [
  { points: basinRing },
  { points: footprint(clockFrame, 0.58, 0.32) },
  ...beds.map(points => ({ points })),
  ...benches.map(({ x, z, yaw }) => ({ points: footprint(frame(x, z, yaw), 0.86, 0.25) })),
];
export const scienceTwoGardenTrunks = trees;

export function scienceTwoGardenPavementHeight(x: number, z: number) {
  return x >= -5.3 && x <= 6.55 && z >= 506.2 && z <= 522.94 &&
    (insideRing(x, z, apron) || insideRing(x, z, brickEdge)) ? apronY : 0;
}

function drawBasin(mesh: WorldMesh) {
  const { x, z } = scienceTwoBasin;
  const at = frame(x, z);
  mesh.batch("solid", scienceTwoBasin);
  const rim = basinRing.map(({ x: px, z: pz }) => ({ x: x + (px - x) * 0.902, z: z + (pz - z) * 0.902 }));
  const face = ({ x, z }: WorldPoint, h: number): Vertex => [x, h, z];
  const masonry = [0xb9bcb4, 0xb1b5ad, 0xc6c7bd, 0xbcbfb4, 0xafb3aa];
  for (let i = 0; i < basinRing.length; i++) {
    const j = (i + 1) % basinRing.length;
    const [a, b, c, d] = [basinRing[i], basinRing[j], rim[j], rim[i]];
    mesh.quad(face(a, apronY), face(a, 0.60), face(b, 0.60), face(b, apronY), masonry[i % masonry.length]);
    mesh.quad(face(a, 0.60), face(d, 0.60), face(c, 0.60), face(b, 0.60), 0xd9d6c7);
    mesh.quad(face(d, 0.60), face(d, 0.20), face(c, 0.20), face(c, 0.60), 0x485c5b);
  }
  mesh.floor(rim, 0.205, 0x475555);
  for (const [u, h, v, w, d, rise] of [[-0.80, 0.20, -0.31, 1.06, 0.73, 0.54],
    [0.74, 0.20, -0.38, 1.09, 0.68, 0.65], [0.31, 0.20, 0.65, 1.15, 0.71, 0.59],
    [0.04, 0.72, 0.08, 0.92, 0.65, 0.51]]) {
    const ring = [[-0.89, -0.65], [-0.89, 0.63], [-0.15, 0.96], [0.87, 0.5], [0.99, -0.62]];
    const base = ring.map(([a, b]) => at(u + a * w, h, v + b * d));
    const top = ring.map(([a, b], i) => at(u + a * w * 0.76, h + rise * (i % 2 ? 0.88 : 1), v + b * d * 0.85));
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      mesh.quad(base[i], top[i], top[j], base[j], i % 3 ? 0x85877a : 0x74786b);
    }
    for (let i = 1; i < top.length - 1; i++) mesh.triangle(top[0], top[i], top[i + 1], 0xb3b2a4);
  }
  // The small roadside plate is visible; its lettering is below the image resolution.
  mesh.quad(at(3.432, 0.23, -0.32), at(3.432, 0.46, -0.32), at(3.432, 0.46, 0.10), at(3.432, 0.23, 0.10), 0x52524d);
}

function drawClock(mesh: WorldMesh) {
  const at = clockFrame;
  mesh.batch("solid", scienceTwoClock);
  mesh.box(at, 0, 0, 0, 1.16, 0.16, 0.64, 0xc6c7bc);
  const rises = [[0.44, 0.16], [0.29, 3.35], [0.46, 4.47], [0.47, 5.56]];
  for (const side of [-1, 1]) {
    for (let i = 1; i < rises.length; i++) {
      const [u, y] = rises[i - 1], [v, h] = rises[i];
      const edge = (x: number, height: number, w: number, depth: number) => at(side * x + w, height, depth);
      mesh.quad(edge(u, y, -0.14, -0.12), edge(v, h, -0.14, -0.12),
        edge(v, h, 0.14, -0.12), edge(u, y, 0.14, -0.12), side < 0 ? 0x89969a : 0xc6ccca);
      mesh.quad(edge(u, y, 0.14, 0.12), edge(v, h, 0.14, 0.12),
        edge(v, h, -0.14, 0.12), edge(u, y, -0.14, 0.12), side > 0 ? 0x909fa2 : 0xc3cdce);
      mesh.quad(edge(u, y, -0.14, 0.12), edge(v, h, -0.14, 0.12),
        edge(v, h, -0.14, -0.12), edge(u, y, -0.14, -0.12), 0x78868a);
      mesh.quad(edge(u, y, 0.14, -0.12), edge(v, h, 0.14, -0.12),
        edge(v, h, 0.14, 0.12), edge(u, y, 0.14, 0.12), 0xa4b0af);
    }
  }
  const dial = (angle: number, depth: number) => at(Math.sin(angle) * 0.48, dialY + Math.cos(angle) * 0.48, depth);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, b = (i + 1) * Math.PI / 6;
    mesh.quad(dial(a, -0.16), dial(b, -0.16), dial(b, 0.16), dial(a, 0.16), 0x859195);
  }
  for (const side of [-1, 1]) {
    const depth = side * 0.127;
    const medal = (i: number) => at(Math.sin(i * Math.PI / 4) * 0.16, 3.25 + Math.cos(i * Math.PI / 4) * 0.16, depth);
    for (let i = 0; i < 8; i++) mesh.triangle(at(0, 3.25, depth), medal(i), medal(i + 1), 0xc7d0ce);
  }
}

function drawPlanting(mesh: WorldMesh) {
  for (const ring of beds) {
    mesh.batch("solid", ring[0]);
    mesh.floor(ring, 0.43, 0x668946);
    for (let i = 0; i < ring.length; i++) {
      const { x, z } = ring[i], { x: u, z: v } = ring[(i + 1) % ring.length];
      mesh.quad([x, 0.11, z], [x, 0.43, z], [u, 0.43, v], [u, 0.11, v], i % 2 ? 0x53783d : 0x486637);
      if ((x + u) / 2 > 4) mesh.quad([x, apronY, z], [x, 0.115, z], [u, 0.115, v], [u, apronY, v], 0xa0a599);
    }
  }
  mesh.withFinish("greenery", () => drawGardenTrees(mesh));
  drawBenches(mesh);
}

function drawGardenTrees(mesh: WorldMesh) {
  // June 0911 / 0904. Rounded leaves rise above the stone edge on
  // both sides of the approach. Leave the opening to the basin intact.
  for (const [i, [x, z]] of [[2.64, 507.5], [3.52, 507.89], [4.26, 508.42],
    [4.78, 509.15], [5.2, 510.05], [5.12, 513.69], [5.04, 514.69],
    [4.58, 515.61], [3.92, 516.34], [3.07, 517.02], [2.13, 517.44]].entries()) {
    mesh.batch("solid", { x, z });
    mesh.column([x, 0.39, z], [x, 0.60 + 0.075 * Math.sin(i * 2.8), z],
      0.56, 0.38, i % 2 ? 0x61863b : 0x739544, 6);
  }
  for (const { x, z, height, radius, spread } of trees) {
    mesh.batch("solid", { x, z });
    const at = frame(x, z);
    const joint = at(-0.11, height * 0.48, 0.08);
    mesh.column(at(0, apronY, 0), joint, radius, radius * 0.75, 0x645746, 4, false);
    for (const [cx, cz, scale] of [[-0.30, -0.23, 0.82], [0.31, 0.3, 0.88]]) {
      const y = height * scale, r = spread * scale;
      mesh.column(joint, at(cx * spread, y, cz * spread), radius * 0.63, radius * 0.18, 0x756550, 3, false);
      const rim = Array.from({ length: 5 }, (_, i) => {
        const angle = i * (2 * Math.PI / 5);
        return at(cx * spread + Math.cos(angle) * r, y, cz * spread + Math.sin(angle) * r * 0.76);
      });
      for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        mesh.triangle(rim[i], at(cx * spread, y + height * 0.16, cz * spread), rim[j], i % 2 ? 0x5e894e : 0x71995a);
        mesh.triangle(rim[j], at(cx * spread, y - height * 0.12, cz * spread), rim[i], 0x42683d);
      }
    }
  }
}

function drawBenches(mesh: WorldMesh) {
  for (const bench of benches) {
    mesh.batch("solid", bench);
    const at = frame(bench.x, bench.z, bench.yaw);
    for (const u of [-0.62, 0.62]) mesh.quad(at(u, apronY, -0.184), at(u, 0.438, -0.184),
      at(u, 0.438, 0.184), at(u, apronY, 0.184), 0x5c645b);
    for (const v of [-0.15, 0, 0.15]) {
      mesh.quad(at(-0.86, 0.481, v - 0.066), at(-0.86, 0.481, v + 0.066),
        at(0.86, 0.481, v + 0.066), at(0.86, 0.481, v - 0.066), 0x8b7653);
      mesh.quad(at(-0.86, 0.481, v - 0.066), at(0.86, 0.481, v - 0.066),
        at(0.86, 0.437, v - 0.066), at(-0.86, 0.437, v - 0.066), 0x776341);
    }
  }
}

export function drawScienceTwoGarden(mesh: WorldMesh) {
  mesh.batch("ground", scienceTwoBasin);
  mesh.withPaving(pavingAlong("slab", scienceTwoBasin), () => mesh.floor(apron, apronY, 0xc7c5b8));
  mesh.withPaving(pavingAlong("brick", brickEdge[0], brickEdge[brickEdge.length - 1]), () =>
    mesh.floor(brickEdge, apronY + 0.001, 0xb49483));
  drawBasin(mesh);
  drawClock(mesh);
  drawPlanting(mesh);
}
