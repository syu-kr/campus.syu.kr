import { academicEntrances, samuelEastMouth, samuelFrontWalk } from "./academicEntrances";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { pavedWalk } from "./pavedWalk";
import { sayEntrance } from "./sayEntrance";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

const samuel = academicEntrances.samuel.site;

// VR 06 and the school facade photograph show the low, broken rows beside the wings.
const clipped = [
  { u: -27.4, v: 2.05, width: 1.15, height: 1.30 },
  { u: -21.8, v: 2.05, width: 1.95, height: 2.05 },
  { u: -15.8, v: 2.33, width: 1.25, height: 1.13 },
  { u: -9.4, v: 2.14, width: 1.43, height: 1.75 },
  { u: 8.4, v: 1.93, width: 1.66, height: 1.83 },
  { u: 15.2, v: 2.07, width: 1.34, height: 1.46 },
  { u: 20.6, v: 1.98, width: 1.26, height: 0.72 },
  { u: 26.5, v: 2.16, width: 1.69, height: 2.12 },
  { u: 32.3, v: 2.19, width: 1.54, height: 1.88 },
];
const marker = { ...samuel.point(13.1, 0.9), radius: 0.24 };

// The October 2025 ortho shows an open cross surrounded by crowns. June 2026
// camera positions confirm mature broadleaf silhouettes and a few low pine layers.
const trees = [
  { x: -329.0, z: 493.8, radius: 0.28, height: 10.6, spread: 4.15, lean: -1.4, form: "pine" },
  { x: -323.1, z: 486.9, radius: 0.31, height: 11.8, spread: 4.35, lean: 0.8, form: "broadleaf" },
  { x: -291.4, z: 486.0, radius: 0.31, height: 11.5, spread: 4.10, lean: -0.8, form: "broadleaf" },
  { x: -283.9, z: 494.6, radius: 0.29, height: 10.3, spread: 3.44, lean: 1.1, form: "pine" },
  { x: -278.1, z: 506.6, radius: 0.35, height: 12.8, spread: 4.65, lean: -0.5, form: "broadleaf" },
  { x: -278.8, z: 523.7, radius: 0.36, height: 13.1, spread: 4.76, lean: 0.9, form: "broadleaf" },
  { x: -280.2, z: 532.2, radius: 0.24, height: 9.8, spread: 3.02, lean: -1.0, form: "pine" },
  { x: -279.4, z: 540.0, radius: 0.34, height: 12.7, spread: 4.24, lean: 1.3, form: "broadleaf" },
  { x: -284.2, z: 547.4, radius: 0.31, height: 11.5, spread: 4.39, lean: -0.6, form: "broadleaf" },
  { x: -277.8, z: 554.0, radius: 0.29, height: 11.2, spread: 3.63, lean: -1.25, form: "pine" },
  { x: -304.0, z: 565.7, radius: 0.32, height: 12.1, spread: 4.17, lean: 0.85, form: "broadleaf" },
  { x: -271.8, z: 558.2, radius: 0.30, height: 10.9, spread: 4.05, lean: 0.4, form: "broadleaf" },
];

// The pale stone runs along the wooded side of the connecting walk in VR 16.
const stoneEdge = [
  { x: -285.2, z: 532.1 }, { x: -286.3, z: 536.3 }, { x: -287.8, z: 540.1 },
  { x: -289.9, z: 544.0 }, { x: -291.4, z: 546.8 },
];

// VR 06 and 16 show the brick paths on the two sides of the grove. The
// bend under the crowns is interpolated from the lawn and the stone edge.
const sayCourt = sayEntrance.approach[0];
export const samuelSayWalk = pavedWalk([
  { x: -286.4, z: 523.68 }, samuelEastMouth, { x: -283.63, z: 526.12 },
  { x: -283.85, z: 528.16 }, { x: -285.53, z: 530.52 },
  ...stoneEdge.map(({ x, z }) => ({ x: x - 1.28, z: z - 0.39 })),
  { x: -294.15, z: 547.36 }, sayCourt, { x: -296.48, z: 548.70 },
], 2.08, 0.047);
// The existing wing walk and the court stop just short of one another.
const northEnd = samuelFrontWalk[samuelFrontWalk.length - 1];
export const samuelWingLink = pavedWalk([
  { x: northEnd.x - 0.36, z: northEnd.z - 0.48 }, northEnd, sayCourt,
], 1.84, 0.047);

// VR 06, looking away from the hall. Keep the light sill between the
// topiaries. Neither panorama resolves its actual drop.
const grove = frame(-285.4, 498.6, Math.atan2(4, -3));
function grovePoint(u: number, v: number) {
  const [x, , z] = grove(u, 0, v);
  return { x, z };
}
const groveHeight = 0.045;
export const samuelGroveWalk = pavedWalk([grovePoint(0, -0.7), grovePoint(0, 13.6)], 3.2, groveHeight);

// May 2025 C-02 registered on Samuel Hall. The path continues past the
// trunk at v=22.34 into the cross at v=31.4. VR 03 shows the return to
// Smith's hedge, gravel bed and flush border. Share its two end corners.
const smith = academicEntrances.smith.site;
const groveCross = [
  grovePoint(-1.6, 13.6), grovePoint(-1.6, 22.95), grovePoint(-1.10, 28.32),
  grovePoint(-1.91, 29.38), grovePoint(-20.8, 29.38), grovePoint(-20.8, 33.42),
  grovePoint(-1.83, 33.42), grovePoint(-1.05, 34.19), grovePoint(-1.05, 42.05),
  grovePoint(3.25, 42.05), grovePoint(3.25, 34.19), grovePoint(4.04, 33.42),
  grovePoint(20.18, 33.42), grovePoint(21.05, 34.29), grovePoint(21.05, 42.01),
  grovePoint(22.10, 43.06), smith.point(10.4, -4.35), smith.point(10.4, -1.6),
  grovePoint(25.71, 40.19), grovePoint(24.95, 39.43), grovePoint(24.95, 29.38),
  grovePoint(4.04, 29.38), grovePoint(3.06, 28.32), grovePoint(1.6, 22.95),
  grovePoint(1.6, 13.6),
];
// VR 03 (65°) shows a pair of parallel backless seats before the stone
// cheeks. Their setback in the gravel is estimated, not survey data.
const groveSeats = [[-3.8, 8.22], [-3.8, 10.48], [6.4, 13.65]] as const;

function drawGroveCross(mesh: WorldMesh) {
  const [a, b] = samuelGroveWalk.points;
  mesh.withPaving(pavingAlong("interlockingBlock", a, b), () => mesh.floor(groveCross, groveHeight, 0x897e68));
  // Trace just the side boundaries. The four open ends have no cross kerb.
  for (let i = 0; i < groveCross.length - 1; i++) {
    if (i === 4 || i === 8 || i === 16) continue;
    const p = groveCross[i], q = groveCross[i + 1];
    const x = q.x - p.x, z = q.z - p.z, k = 0.11 / Math.hypot(x, z);
    const y = groveHeight + 0.003;
    mesh.quad([p.x, y, p.z], [q.x, y, q.z], [q.x + z*k, y, q.z - x*k],
      [p.x + z*k, y, p.z - x*k], 0xc5bfb1);
  }
  mesh.withPaving(pavingAlong("gravel", a), () => {
    for (const s of sides) mesh.floor([grovePoint(s*1.6, 3.4), grovePoint(s*8.2, 3.4),
      grovePoint(s*8.2, 17.5), grovePoint(s*1.6, 17.5)], 0.03, 0x938d80);
  });
  for (const [u,v] of groveSeats) {
    mesh.batch("solid", grovePoint(u,v));
    mesh.box(grove, u, 0.415, v, 2, 0.075, 0.44, 0x875e47);
    for (const dx of [-0.72,0.72]) mesh.box(grove, u+dx, 0.03, v, 0.07, 0.385, 0.36, 0x484845);
  }
}

const sides = [-1, 1];
export const samuelGardenEdges = sides.flatMap(sign => {
  const rectangle = (u: number, v: number, w: number, d: number) => ({
    points: [[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j]) => grovePoint(sign*u+i*w/2, v+j*d/2)),
  });
  return [rectangle(3.2, 0, 2.0, 1.9), rectangle(7.3, 0, 6.4, 0.72), rectangle(7.1, -1.45, 2, 0.46)];
}).concat(groveSeats.map(([u,v]) => ({
  points: [grovePoint(u-1,v-0.22), grovePoint(u-1,v+0.22), grovePoint(u+1,v+0.22), grovePoint(u+1,v-0.22)],
})));

export function samuelSayPavingHeight(x: number, z: number) {
  if (samuelGroveWalk.contains(x, z)) return samuelGroveWalk.height;
  if (x > -282 && x < -242 && z > 444 && z < 500 && insideRing(x, z, groveCross)) return groveHeight;
  if (samuelSayWalk.contains(x, z)) return samuelSayWalk.height;
  if (samuelWingLink.contains(x, z)) return samuelWingLink.height;
}

export const samuelSayLandscapeFixtures = [...trees, marker]
  .map(({ x, z, radius }) => ({ x, z, radius }));

function crown(mesh: WorldMesh, center: Vertex, width: number, depth: number, rise: number, drop: number,
  shade: number, phase: number) {
  const [x, y, z] = center;
  const rim = (i: number): Vertex => {
    const angle = phase + i * Math.PI * 0.4;
    const extent = i % 5 === 2 ? 0.89 : 1;
    return [x + Math.cos(angle) * width * extent, y + Math.sin(i % 5 * 1.9) * rise * 0.13,
      z + Math.sin(angle) * depth * extent];
  };
  const tip: Vertex = [x + 0.13 * width, y + rise, z - 0.1 * depth];
  const base: Vertex = [x - 0.13 * width, y - drop, z + 0.1 * depth];
  for (let i = 0; i < 5; i++) {
    const a = rim(i), b = rim(i + 1);
    mesh.triangle(a, tip, b, shade);
    mesh.triangle(b, base, a, shade, 0.87);
  }
}

function drawTrees(mesh: WorldMesh) {
  for (const [index, tree] of trees.entries()) {
    const { x, z, radius, height, spread, lean } = tree;
    const pine = tree.form === "pine";
    const phase = index * 2.4;
    mesh.batch("shadow", tree);
    mesh.floor(Array.from({ length: 6 }, (_, i) => {
      const a = i * Math.PI / 3;
      return { x: x + 0.21 * height + Math.cos(a) * spread, z: z + 0.19 * height + Math.sin(a) * spread * 0.67 };
    }), 0.039, 0x40533a);

    mesh.batch("solid", tree);
    const fork: Vertex = [x + lean * 0.39, height * 0.44, z - 0.18];
    const top: Vertex = [x + lean, height * 0.83, z + 0.29];
    mesh.column([x, 0, z], fork, radius, radius * 0.71, pine ? 0x755440 : 0x736650, 5, false);
    mesh.column(fork, top, radius * 0.71, radius * 0.29, 0x70604b, 4, false);
    if (pine) {
      crown(mesh, [top[0] - 0.81, height * 0.62, z - 0.31], spread, spread * 0.74, height * 0.14, 0.53, 0x45623b, phase);
      crown(mesh, [top[0] + 0.39, height * 0.79, top[2]], spread * 0.80, spread * 0.68, height * 0.17, 0.57, 0x547048, phase + 0.48);
    } else {
      const bough: Vertex = [top[0] - 0.43 * spread, height * 0.70, z - 0.20 * spread];
      mesh.column(fork, bough, radius * 0.49, radius * 0.16, 0x75634f, 3, false);
      crown(mesh, bough, spread * 0.77, spread * 0.70, height * 0.22, 0.72, 0x557044, phase);
      crown(mesh, [top[0] + 0.38 * spread, height * 0.82, z + 0.18 * spread],
        spread * 0.81, spread * 0.77, height * 0.18, 1.00, 0x68844f, phase + 0.70);
    }
  }
}

function drawClippedRow(mesh: WorldMesh) {
  for (const [index, { u, v, width, height }] of clipped.entries()) {
    const p = samuel.point(u, v);
    mesh.batch("solid", p);
    const middle = height * 0.62;
    if (height > 1) {
      mesh.column(samuel.at(u, 0, v), samuel.at(u - width * 0.13, middle, v), 0.065, 0.043, 0x685741, 3, false);
      mesh.column(samuel.at(u, 0.1, v), samuel.at(u + width * 0.27, middle + 0.13, v), 0.041, 0.028, 0x685741, 3, false);
    }
    crown(mesh, [p.x, middle, p.z], width, width * 0.64, height - middle, height * 0.23,
      index % 3 === 1 ? 0x658443 : 0x516f36, index + 0.3);
  }
}

function drawStoneEdge(mesh: WorldMesh) {
  mesh.batch("solid", stoneEdge[0]);
  for (let i = 1; i < stoneEdge.length; i++) {
    const a = stoneEdge[i - 1], b = stoneEdge[i];
    const face = (p: typeof a, y: number, offset = 0): Vertex => [p.x + offset, y, p.z];
    mesh.quad(face(a, 0.016), face(a, 0.15), face(b, 0.16), face(b, 0.016), 0x9a9681);
    mesh.quad(face(a, 0.15), face(a, 0.16, 0.23), face(b, 0.17, 0.23), face(b, 0.16), 0xb6b298);
    mesh.quad(face(a, 0.16, 0.23), face(a, 0.16, 1.15), face(b, 0.16, 1.40), face(b, 0.17, 0.23), 0x66774a);
  }
}

function drawGroveMouth(mesh: WorldMesh) {
  samuelGroveWalk.draw(mesh, "interlockingBlock", 0x897e68, 0.11);
  // VR 06 (180°): transverse joints between the stone cheeks, not steps.
  // Keep the original sill level and footprint. The joint pitch is estimated.
  const sill = (left: number, right: number, y: number, color: number) =>
    mesh.quad(grove(left, y, -0.48), grove(right, y, -0.48),
      grove(right, y, 0.16), grove(left, y, 0.16), color);
  sill(-2.35, 2.35, 0.05, 0x726e68);
  for (let i = 0; i < 6; i++) {
    const u = -2.19 + 0.73 * i;
    sill(u + 0.008, u + 0.722, 0.052, i % 2 ? 0xc8c2b6 : 0xc0bcb2);
  }
  drawGroveCross(mesh);
  for (const s of sides) {
    mesh.batch("solid", grovePoint(s*3.2, 0));
    mesh.box(grove, s*2.32, 0.02, 0.08, 0.26, 0.18, 1.52, 0xb1ac9f);
    for (const v of [-0.55, 0.71]) mesh.box(grove, s*2.32, 0.20, v, 0.26, 0.25, 0.26, 0xc2beb4);
    mesh.box(grove, s*7.3, 0.04, 0, 6.4, 0.71, 0.72, 0x446633);
    const shrub = (h: number) => grove(s*3.24, h, 0);
    mesh.column(shrub(0.08), shrub(0.74), 0.86, 1.24, 0x395b29, 9, false);
    mesh.column(shrub(0.74), shrub(1.52), 1.24, 1.18, 0x40682c, 9, false);
    mesh.column(shrub(1.52), shrub(2.08), 1.18, 0.83, 0x497331, 9, false);
    mesh.column(shrub(2.08), shrub(2.27), 0.83, 0.34, 0x557e38, 9);
    mesh.box(grove, s*7.1, 0.41, -1.45, 2, 0.08, 0.46, 0x805d43);
    for (const leg of [-0.72,0.72]) mesh.box(grove, s*7.1+leg, 0, -1.45, 0.07, 0.41, 0.36, 0x484845);
  }
}

export function drawSamuelSayLandscape(mesh: WorldMesh) {
  drawGroveMouth(mesh);
  samuelSayWalk.draw(mesh, "brick", 0x9f8372, 0.10);
  samuelWingLink.draw(mesh, "brick", 0xa38674);
  drawTrees(mesh);
  drawClippedRow(mesh);
  drawStoneEdge(mesh);
  // The facade photograph resolves the plate and its panels, but not the caption.
  const at = frame(marker.x, marker.z, samuel.yaw);
  mesh.batch("solid", marker);
  mesh.box(at, 0, 0.02, 0, 0.46, 1.47, 0.11, 0x765244);
  const panel = (y: number, height: number, color: number) => {
    mesh.quad(at(-0.19, y, -0.064), at(-0.19, y + height, -0.064),
      at(0.19, y + height, -0.064), at(0.19, y, -0.064), color);
  };
  panel(0.36, 1.06, 0x252b27);
  panel(0.97, 0.26, 0x687474);
  panel(0.54, 0.29, 0x444f48);
}
