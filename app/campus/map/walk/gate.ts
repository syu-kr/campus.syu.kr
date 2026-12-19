import { drawGateControl, gateControlFootprints, gateControlLabels } from "./gateControl";
import type { WorldPoint } from "./campusWorld";
import { drawGateLandscape, gateLandscapeFootprints, gateLandscapeLabels } from "./gateLandscape";
import type { WorldLabel } from "./worldLabels";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// The stonework's proportions are estimates from the university's 2026 front view.
// Its local right axis follows the gate threshold; northbound traffic passes between the two monuments.
const gateYaw = 0.06;
const gateBase = { x: 6, z: 7 };
const at = frame(0, 6.8, gateYaw);
const right: [number, number] = [Math.cos(gateYaw), -Math.sin(gateYaw)];
const stone = 0xe8e3d8, joint = 0xbab7ad, granite = 0xbdbdb5;
type XY = [number, number];

export const gateLabels: WorldLabel[] = [
  { text: "SAHMYOOK", center: at(-13.18, 3.42, -0.766), groundAnchor: gateBase, right, width: 2.60, height: 0.39, color: "#2b2d2b" },
  { text: "UNIVERSITY", center: at(-12.62, 2.98, -0.766), groundAnchor: gateBase, right, width: 2.86, height: 0.39, color: "#2b2d2b" },
  { text: "1906", center: at(13.94, 2.39, 1.000), groundAnchor: gateBase, right, width: 0.39, height: 0.145, color: "#fffae9", font: "serif" },
  ...gateLandscapeLabels, ...gateControlLabels,
];

const blocks = [
  // Left and right legs support the English lintel above the western pedestrian path.
  { x: -14.87, z: 0, w: 0.48, d: 1.42, h: 2.35 }, { x: -10.84, z: 0.04, w: 0.66, d: 1.48, h: 4.10 },
  { x: 2.90, z: 1.30, w: 1.06, d: 2.75, h: 5.74 }, { x: 8.48, z: 1.38, w: 0.63, d: 2.70, h: 7.12 },
  { x: 13.95, z: 1.56, w: 4.82, d: 0.94, h: 4.62 },
  { x: 20.75, z: -1.60, w: 11.66, d: 1.52, h: 0.47 },
] as const;

// OSM nodes 13647424921, 13647424914, 13647424913, 13647424907, 13647424911, 13647424917.
const bollards = [[-4, -8.6], [-4.1, -7.2], [-4.2, -5.7], [-4.3, -4.2], [-4.3, -2.6], [-4.3, -1.2]];
// 1212020089 looking outward: the curved window projects past the south face of the pier.
const booth = { x: 7.64, z: -2.14, rx: 3.22, rz: 2.50 };
// The eastern backdrop of the 2026 photograph is a stand of trees. The individual trunks are illustrative.
const backdropTrees = [
  { x: 13.2, z: 8.3, h: 9.2, r: 3.9, color: 0x607e49 },
  { x: 16.8, z: 12.7, h: 11.4, r: 4.8, color: 0x63884f },
  { x: 21.2, z: 9.6, h: 9.8, r: 4.1, color: 0x58774a },
  { x: 25.7, z: 13.4, h: 10.6, r: 4.5, color: 0x6b8d50 },
  { x: 29.0, z: 7.7, h: 8.3, r: 3.8, color: 0x55794a },
];

function ellipse(cx: number, cz: number, rx: number, rz: number, count: number): XY[] {
  return Array.from({ length: count }, (_, i) => [cx + rx * Math.cos(i * 2 * Math.PI / count), cz + rz * Math.sin(i * 2 * Math.PI / count)]);
}

function footprint(plan: XY[]) {
  return { points: plan.map(([x, z]) => { const p = at(x, 0, z); return { x: p[0], z: p[2] }; }) };
}

const boothPlan = ellipse(booth.x, booth.z, booth.rx, booth.rz, 12);
const hedgePlan = ellipse(21.67, 0.82, 8.57, 1.62, 18);
// June front view shows the rounded clipped shrubs outside the western gate leg.
const westGateShrubs = [
  { x: -17.95, z: 0.38, rx: 2.11, rz: 1.44, h: 2.65 },
  { x: -16.04, z: 0.52, rx: 0.78, rz: 0.84, h: 1.83 },
];
export const gateFootprints: { points: WorldPoint[] }[] = [
  ...blocks.map(b => footprint([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [b.x + u * b.w / 2, b.z + v * b.d / 2]))),
  footprint(boothPlan), footprint(hedgePlan),
  ...westGateShrubs.map(({ x, z, rx, rz }) => footprint(ellipse(x, z, rx, rz, 8))),
  ...backdropTrees.map(t => footprint(ellipse(t.x, t.z, t.h * 0.025, t.h * 0.025, 8))),
  ...bollards.map(([x, z]) => ({ points: ellipse(x, z, 0.11, 0.11, 8).map(([x, z]) => ({ x, z })) })),
  ...gateLandscapeFootprints, ...gateControlFootprints,
];

function stoneBlock(mesh: WorldMesh, x: number, y: number, z: number, w: number, h: number, d: number) {
  mesh.box(at, x, y, z, w, h, d, stone);
  const x0 = x - w / 2, z0 = z - d / 2 - 0.006;
  if (y > 0.1) {
    mesh.quad(at(x0, y, z0), at(x0 + w, y, z0), at(x0 + w, y, z0 + d), at(x0, y, z0 + d), 0xcac7ba);
  }
  const rows = Math.max(1, Math.round(h / 0.76)), cols = Math.max(1, Math.round(w / 1.18));
  for (let row = 1; row < rows; row++) {
    const seam = y + h * row / rows;
    if (h > 4) {
      const side = x0 - 0.008;
      mesh.quad(at(side, seam, z0), at(side, seam, z0 + d),
        at(side, seam + 0.017, z0 + d), at(side, seam + 0.017, z0), joint);
    }
    mesh.quad(at(x0, seam, z0), at(x0, seam + 0.019, z0), at(x0 + w, seam + 0.019, z0), at(x0 + w, seam, z0), joint);
  }
  for (let col = 1; col < cols; col++) {
    const seam = x0 + w * col / cols;
    mesh.quad(at(seam, y, z0), at(seam, y + h, z0), at(seam + 0.016, y + h, z0), at(seam + 0.016, y, z0), joint);
  }
}

function guardhouse(mesh: WorldMesh) {
  function course(lower: number, upper: number, bottomScale: number, topScale: number, color: number) {
    function corner(index: number, y: number, scale: number) {
      const [x, z] = boothPlan[index % boothPlan.length];
      return at(booth.x + (x - booth.x) * scale, y, booth.z + (z - booth.z) * scale);
    }
    for (let i = 0; i < boothPlan.length; i++) {
      mesh.quad(corner(i, lower, bottomScale), corner(i, upper, topScale), corner(i + 1, upper, topScale), corner(i + 1, lower, bottomScale), color);
      if (topScale < 0.2) mesh.triangle(corner(i, upper, topScale), at(booth.x, upper, booth.z), corner(i + 1, upper, topScale), color);
    }
  }
  course(0.06, 0.26, 1.025, 1.025, granite);
  course(0.26, 0.93, 1, 1, stone);
  course(0.93, 1.02, 1.02, 1.02, 0xc4c5bb);
  course(1.02, 1.54, 0.99, 0.99, 0x394d4d);
  course(1.54, 1.60, 1.0, 1.0, 0x3c4a46);
  course(1.60, 2.61, 0.99, 0.99, 0x486265);
  for (const [x, z] of boothPlan) mesh.box(at, x, 1.0, z, 0.10, 1.62, 0.10, 0x44504c);
  course(2.61, 2.77, 1.14, 1.14, 0x41433d);
  course(2.77, 2.86, 1.12, 1.12, 0x7a6961);
  course(2.86, 3.56, 1.12, 0.15, 0x996f65);
}

function medallion(mesh: WorldMesh) {
  function disk(radius: number, plane: number, color: number) {
    const center = at(13.94, 2.87, plane);
    for (let i = 0; i < 32; i++) {
      const a = i * Math.PI / 16, b = (i + 1) * Math.PI / 16;
      mesh.triangle(center, at(13.94 + radius * Math.cos(b), 2.87 + radius * Math.sin(b), plane),
        at(13.94 + radius * Math.cos(a), 2.87 + radius * Math.sin(a), plane), color);
    }
  }
  disk(1.08, 1.075, 0x6d7979);
  disk(1.00, 1.061, 0xf4efdd);
  function badge(radius: number, angle: number, z: number): Vertex {
    return at(13.94 + radius * Math.cos(angle), 2.87 + radius * Math.sin(angle), z);
  }
  const navy = 0x172e69, blue = 0x185d9a, light = 0x48b1cd;
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18, b = (i + 1) * Math.PI / 18;
    const outerA = badge(0.795, a, 1.047), outerB = badge(0.795, b, 1.047);
    const innerA = badge(0.51, a, 1.043), innerB = badge(0.51, b, 1.043);
    mesh.painted(outerA, innerB, outerB, [navy, blue, navy]);
    mesh.painted(outerA, innerA, innerB, [navy, blue, blue]);
    mesh.painted(innerA, at(13.94, 2.95, 1.04), innerB, [blue, light, blue]);
  }
  const center = at(13.94, 2.87, 1.016);
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + i * 2 * Math.PI / 3, b = a + 2 * Math.PI / 3;
    mesh.triangle(badge(0.81, a - 0.069, 1.028), badge(0.81, a + 0.069, 1.028), badge(0.62, a, 1.028), 0xf4efdd);
    // Inward-curving edges form the pale three-point relief visible in the reference photo.
    function relief(t: number): Vertex {
      const u = 1 - t, bend = a + Math.PI / 3;
      const x = 0.405 * (u * u * Math.cos(a) + t * t * Math.cos(b)) + 2 * u * t * 0.035 * Math.cos(bend);
      const y = 0.405 * (u * u * Math.sin(a) + t * t * Math.sin(b)) + 2 * u * t * 0.035 * Math.sin(bend);
      return at(13.94 + x, 2.87 + y, 1.018);
    }
    for (let step = 0; step < 8; step++) {
      mesh.painted(center, relief(step / 8), relief((step + 1) / 8), [0xfff9df, 0xf4edc3, 0xfffae5]);
    }
  }
}

function foliage(mesh: WorldMesh, cx: number, cz: number, rx: number, rz: number, h: number, color: number, base = 0, sides = 14) {
  const ring = ellipse(cx, cz, rx, rz, sides);
  const point = (p: XY, scale: number, y: number) => at(cx + (p[0] - cx) * scale, base + h * y, cz + (p[1] - cz) * scale);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const bottom = base ? 0.52 : 0.93;
    mesh.quad(point(a, bottom, 0.06), point(a, 1, 0.46), point(b, 1, 0.46), point(b, bottom, 0.06), color);
    mesh.quad(point(a, 1, 0.46), point(a, 0.73, 0.85), point(b, 0.73, 0.85), point(b, 1, 0.46), color);
    mesh.triangle(point(a, 0.73, 0.85), at(cx - rx * 0.08, base + h, cz), point(b, 0.73, 0.85), color);
    if (base) mesh.triangle(point(b, bottom, 0.06), at(cx, base - h * 0.10, cz), point(a, bottom, 0.06), color);
  }
}

function wallRelief(mesh: WorldMesh) {
  // Shallow sweeping ribs distinguish the east stone screen from a plain square opening.
  for (let rib = 0; rib < 4; rib++) {
    const x0 = 3.44 + rib * 0.24, y0 = 5.47 - rib * 0.08;
    const width = 2.8 - rib * 0.22, drop = 1.78 - rib * 0.30;
    function end(t: number, offset: number) {
      const taper = Math.sin(Math.PI * t) * 0.075;
      return at(x0 + width * t, y0 - drop * (1 - (1 - t) ** 2.1) + taper * offset, -0.071);
    }
    for (let i = 0; i < 8; i++) {
      mesh.quad(end(i / 8, -1), end(i / 8, 1), end((i + 1) / 8, 1), end((i + 1) / 8, -1), 0x918f85);
    }
  }
}

// Each original geometric Hangul stroke has front, side and back faces, including the counters of ㅇ and ㅁ.
function universityLetters(mesh: WorldMesh) {
  let letter = 0;
  const white = 0xfffcf0, edge = 0xcdcfc4;
  function piece(points: XY[]) {
    const area = points.reduce((sum, a, i) => {
      const b = points[(i + 1) % points.length];
      return sum + a[0] * b[1] - b[0] * a[1];
    }, 0);
    if (area > 0) points.reverse();
    const face = (p: XY, z: number): Vertex => at(15.60 + letter * 2.105 + p[0] * 1.98, 0.47 + p[1] * 1.56, z);
    const front = points.map(p => face(p, -1.98)), back = points.map(p => face(p, -1.65));
    mesh.quad(front[0], front[1], front[2], front[3], white, 1.07);
    mesh.quad(back[3], back[2], back[1], back[0], edge);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; mesh.quad(front[i], back[i], back[j], front[j], edge); }
  }
  function stroke(ax: number, ay: number, bx: number, by: number, thickness = 0.135) {
    const length = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / length * thickness / 2, ny = (bx - ax) / length * thickness / 2;
    const extX = (bx - ax) / length * 0.018, extY = (by - ay) / length * 0.018;
    piece([[ax - extX + nx, ay - extY + ny], [bx + extX + nx, by + extY + ny],
      [bx + extX - nx, by + extY - ny], [ax - extX - nx, ay - extY - ny]]);
  }
  function oval(cx: number, cy: number, rx: number, ry: number) {
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI / 10, b = (i + 1) * Math.PI / 10;
      piece([[cx + rx * Math.cos(a), cy + ry * Math.sin(a)], [cx + rx * Math.cos(b), cy + ry * Math.sin(b)],
        [cx + (rx - 0.108) * Math.cos(b), cy + (ry - 0.108) * Math.sin(b)], [cx + (rx - 0.108) * Math.cos(a), cy + (ry - 0.108) * Math.sin(a)]]);
    }
  }
  // 삼
  stroke(0.30, 0.94, 0.085, 0.49); stroke(0.30, 0.88, 0.55, 0.51);
  stroke(0.72, 0.46, 0.72, 0.96); stroke(0.73, 0.70, 0.92, 0.70);
  stroke(0.21, 0.36, 0.75, 0.36); stroke(0.21, 0.05, 0.21, 0.36);
  stroke(0.75, 0.05, 0.75, 0.36); stroke(0.21, 0.05, 0.75, 0.05);
  // 육
  letter++;
  oval(0.50, 0.792, 0.31, 0.175); stroke(0.07, 0.51, 0.93, 0.51);
  stroke(0.33, 0.34, 0.33, 0.50); stroke(0.67, 0.34, 0.67, 0.50);
  stroke(0.18, 0.265, 0.79, 0.265); stroke(0.79, 0.018, 0.79, 0.265);
  // 대
  letter++;
  stroke(0.08, 0.82, 0.44, 0.82); stroke(0.09, 0.23, 0.09, 0.82); stroke(0.09, 0.23, 0.45, 0.23);
  stroke(0.59, 0.10, 0.59, 0.94); stroke(0.86, 0.018, 0.86, 0.96); stroke(0.59, 0.52, 0.86, 0.52);
  // 학
  letter++;
  stroke(0.19, 0.946, 0.41, 0.946, 0.082); stroke(0.055, 0.80, 0.55, 0.80);
  oval(0.30, 0.55, 0.21, 0.16); stroke(0.72, 0.39, 0.72, 0.94); stroke(0.72, 0.66, 0.925, 0.66);
  stroke(0.19, 0.275, 0.77, 0.275); stroke(0.77, 0.018, 0.77, 0.275);
  // 교
  letter++;
  stroke(0.15, 0.88, 0.81, 0.88); stroke(0.81, 0.44, 0.81, 0.88);
  stroke(0.36, 0.06, 0.36, 0.54); stroke(0.59, 0.06, 0.59, 0.54); stroke(0.055, 0.053, 0.93, 0.053);
}

export function drawGate(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.floor(footprint([[1.73, 4.5], [1.73, 0], [2.6, -1.25], [4.7, -2.62],
    [9.8, -3.38], [25.2, -3.38], [27.6, -2.4], [27.7, 4.5]]).points, 0.03, 0xcfc6ae);
  // The return lane skirts a paved apron below the curved booth windows.
  // The old polygon stopped under the booth and left a lawn wedge in the lane.
  const curb = [[1.46,5.26],[1.61,2.58],[2.35,-0.94],[3.67,-4.38],[5.93,-8.16],
    [8.66,-11.27],[11.98,-13.6],[14.21,-14.79]];
  const edge = ([x,z]: number[], y: number): Vertex => [x,y,z];
  for (let i = 1; i < curb.length; i++) {
    const a = curb[i-1], b = curb[i];
    const outer = ([x,z]: number[]): Vertex => [x+0.74,0.11,z+0.48];
    mesh.quad(edge(a,0.021), edge(b,0.021), edge(b,0.11), edge(a,0.11), granite);
    mesh.quad(edge(a,0.11), edge(b,0.11), outer(b), outer(a), 0xd2d0c6);
    if (i < 5) mesh.triangle(outer(a), outer(b), [8.2,0.11,5.6], 0xc5bda8);
  }
  mesh.batch("shadow", gateBase);
  for (const block of [...blocks, { x: booth.x, z: booth.z, w: 6, d: 4, h: 3.4 }]) {
    mesh.floor(footprint([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([xx, zz]) =>
      [block.x + block.w * xx / 2 + block.h * 0.32, block.z + block.d * zz / 2 + block.h * 0.27])).points, 0.045, 0x364337);
  }
  mesh.batch("solid", gateBase);
  for (const b of blocks) stoneBlock(mesh, b.x, 0.005, b.z, b.w, b.h, b.d);
  stoneBlock(mesh, -12.84, 2.29, -0.02, 4.47, 1.81, 1.46);
  stoneBlock(mesh, 5.67, 3.08, 1.19, 6.57, 2.68, 2.49);
  stoneBlock(mesh, 7.68, 5.76, 1.71, 0.55, 0.61, 1.10);
  guardhouse(mesh);
  medallion(mesh);
  wallRelief(mesh);
  foliage(mesh, 21.67, 0.82, 8.57, 1.62, 1.48, 0x49703d);
  for (const [x, z, radius, height, color] of [[15.5, 0.22, 2.36, 1.39, 0x608248],
    [18.0, 0.65, 2.65, 2.19, 0x53763e], [20.7, 0.72, 2.74, 2.42, 0x52743e],
    [23.4, 0.73, 2.79, 2.36, 0x4d703d], [26.0, 0.68, 2.69, 2.43, 0x577a43],
    [28.25, 0.76, 1.94, 2.22, 0x52753d]]) {
    foliage(mesh, x, z, radius, 1.19, height, color);
  }
  foliage(mesh, 20.72, -2.62, 5.83, 0.29, 0.23, 0x698849);
  for (const tree of backdropTrees) {
    const { x, z, h, r, color } = tree;
    mesh.column(at(x, 0, z), at(x + 0.25, h * 0.61, z - 0.18), h * 0.025, h * 0.011, 0x8d7561);
    foliage(mesh, x - 0.85, z + 0.4, r, r * 0.87, h * 0.50, color, h * 0.31);
    foliage(mesh, x + 0.96, z - 0.31, r * 0.80, r * 0.72, h * 0.52, color, h * 0.48);
  }
  universityLetters(mesh);
  for (const shrub of westGateShrubs) {
    foliage(mesh, shrub.x, shrub.z, shrub.rx, shrub.rz, shrub.h, 0x4a783f, 0, 7);
  }
  for (const [x, z] of bollards) {
    mesh.batch("solid", { x, z });
    mesh.column([x, 0.01, z], [x, 0.40, z], 0.11, 0.10, 0x424546, 8);
    mesh.column([x, 0.29, z], [x, 0.35, z], 0.112, 0.112, 0xf6db83, 8, false);
  }
  drawGateLandscape(mesh);
  drawGateControl(mesh);
}
