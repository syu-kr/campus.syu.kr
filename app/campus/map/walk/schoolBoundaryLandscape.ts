import type { WorldPoint } from "./campusWorld";
import type { WorldLabel } from "./worldLabels";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// Kakao 1212020822 (198° and 239°) and 1212020831 (222°), June 2026.
// The October 2025 Vantor image places the rock and hedge bank just beyond
// the road edge, north of the existing stair. The school-side access stays as it was.
const sign = { x: 107.25, z: 341.30 };
const signYaw = -1.14;
const at = frame(sign.x, sign.z, signYaw);
const lettering: WorldLabel["right"] = [Math.cos(signYaw), -Math.sin(signYaw)];
const face = -0.066;
const white = 0xedede4, blue = 0x23548b;

export const schoolBoundaryLandscapeLabels: WorldLabel[] = [
  { text: "태  강", center: at(0, 1.266, face), right: lettering, width: 0.51, height: 0.179, color: "#f2f0e8", groundAnchor: sign },
  { text: "삼육초등학교", center: at(0, 1.080, face), right: lettering, width: 1.06, height: 0.157, color: "#f2f0e8", groundAnchor: sign },
  { text: "100M", center: at(0.242, 0.897, face), right: lettering, width: 0.395, height: 0.136, color: "#f2f0e8", groundAnchor: sign },
];

const stones = [
  [108.25, 339.48, 0.54, 0.31], [107.77, 340.19, 0.61, 0.36],
  [107.64, 341.06, 0.58, 0.43], [107.33, 341.92, 0.66, 0.41],
  [106.97, 343.03, 0.62, 0.49], [106.58, 342.65, 0.51, 0.38],
  [108.69, 338.63, 0.48, 0.34],
] as const;
const shrubs = [
  [107.85, 338.72, 0.90, 0.58], [107.02, 339.54, 1.03, 0.67],
  [106.72, 340.45, 1.04, 0.73], [106.21, 340.95, 0.97, 0.82],
  [105.97, 341.66, 1.03, 0.92], [107.72, 341.38, 0.75, 0.58],
  [106.76, 342.28, 1.00, 0.72], [106.26, 343.03, 0.87, 0.77],
] as const;
const shadeTrees = [
  { x: 106.25, z: 341.80, radius: 0.38, height: 11.5, width: 4.30, dx: -0.66, dz: 0.45 },
  // 1212020817 places both trunks north of the light mast, behind the hedge.
  { x: 107.67, z: 342.37, radius: 0.29, height: 8.9, width: 3.50, dx: -0.64, dz: -0.34 },
];

export const schoolBoundaryLandscapeFixtures = [
  { ...sign, radius: 0.15 },
  ...shadeTrees.map(({ x, z, radius }) => ({ x, z, radius })),
  ...stones.map(([x, z, radius]) => ({ x, z, radius: radius * 0.62 })),
];

function layer(mesh: WorldMesh, [x, y, z]: Vertex, width: number, depth: number,
  peak: number, color: number, rotation: number, fall = 0) {
  const ring: Vertex[] = Array.from({ length: 6 }, (_, i) => {
    const angle = rotation + i * Math.PI / 3;
    const scale = i % 2 ? 0.91 : 1;
    return [x + width * Math.cos(angle) * scale, y + (i % 3) * peak * 0.13, z + depth * Math.sin(angle) * scale];
  });
  const top: Vertex = [x - width * 0.18, y + peak, z + depth * 0.16];
  const low: Vertex = [x, y - fall, z - depth * 0.12];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    mesh.triangle(a, top, b, color);
    if (fall) mesh.triangle(b, low, a, color, 0.83);
  }
}

function bank(mesh: WorldMesh) {
  const edge: WorldPoint[] = [
    { x: 108.90, z: 338.30 }, { x: 108.43, z: 339.42 }, { x: 108.20, z: 340.80 },
    { x: 107.80, z: 342.00 }, { x: 107.30, z: 343.55 },
  ];
  const ridge: WorldPoint[] = [
    { x: 106.82, z: 338.38 }, { x: 106.17, z: 339.42 }, { x: 105.83, z: 340.72 },
    { x: 105.42, z: 341.88 }, { x: 105.20, z: 343.55 },
  ];
  const ridgeHeight = [0.36, 0.62, 0.72, 0.81, 0.76];
  mesh.batch("solid", sign);
  for (let i = 0; i < edge.length - 1; i++) {
    const a = edge[i], b = edge[i + 1], c = ridge[i + 1], d = ridge[i];
    mesh.quad([a.x, 0.14, a.z], [b.x, 0.14, b.z], [c.x, ridgeHeight[i + 1], c.z], [d.x, ridgeHeight[i], d.z],
      i % 2 ? 0x7e815d : 0x92906a);
  }
  for (const [i, [x, z, w, h]] of stones.entries())
    layer(mesh, [x, 0.10 + i * 0.025, z], w, w * 0.66, h, [0x898d7e, 0x777d72, 0xa09d8f][i % 3], i * 1.16);
  for (const [i, [x, z, w, h]] of shrubs.entries())
    layer(mesh, [x, 0.29 + (i % 5) * 0.069, z], w, w * 0.76, h, [0x729642, 0x67863d, 0x789e49][i % 3], i * 0.53);
}

function broadCrown(mesh: WorldMesh, tree: typeof shadeTrees[number], i: number) {
  const { x, z, radius, height, width, dx, dz } = tree;
  mesh.batch("solid", tree);
  const bough: Vertex = [x + dx * 0.31, 0.45 + height * 0.46, z + dz * 0.32];
  const tip: Vertex = [x + dx, 0.45 + height * 0.82, z + dz];
  mesh.column([x, 0.46, z], bough, radius, radius * 0.62, 0x635744, 6, false);
  mesh.column(bough, tip, radius * 0.62, radius * 0.20, 0x6f6552, 5, false);
  for (const [j, side] of [-1, 1].entries()) {
    const limb: Vertex = [x + dx + side * width * 0.60, height * (0.67 + j * 0.055), z + dz + side * width * 0.28];
    mesh.column(bough, limb, radius * 0.55, radius * 0.13, 0x6c604b, 4, false);
    layer(mesh, limb, width * 0.69, width * 0.76, height * 0.21, j ? 0x587849 : 0x486740, j + i * 0.77, height * 0.083);
  }
  layer(mesh, tip, width * 0.81, width * 0.86, height * 0.15, 0x60834d, i * 0.74, height * 0.087);
}

function schoolSign(mesh: WorldMesh) {
  mesh.batch("solid", sign);
  for (const x of [-0.47, 0.47]) mesh.box(at, x, 0.40, 0.037, 0.064, 0.71, 0.063, 0x939588);
  mesh.box(at, 0, 0.786, 0, 1.22, 0.60, 0.11, white);
  const front = (x: number, y: number) => at(x, y, -0.059);
  mesh.quad(front(-0.587, 0.802), front(-0.587, 1.370), front(0.587, 1.370), front(0.587, 0.802), blue);
  // Red left-turn arrow with a thin white border, as shown on the photographed face.
  for (const [expand, color, z] of [[1.10, white, -0.062], [1, 0xb32c29, -0.064]] as const) {
    const p = (x: number, y: number) => at(-0.264 + x * expand, 0.891 + y * expand, z);
    mesh.triangle(p(-0.208, 0.02), p(-0.083, 0.094), p(-0.083, -0.026), color);
    mesh.quad(p(-0.083, 0.053), p(0.120, 0.053), p(0.120, 0.013), p(-0.083, 0.013), color);
    mesh.quad(p(0.080, 0.013), p(0.120, 0.013), p(0.120, -0.075), p(0.080, -0.075), color);
  }
}

export function drawSchoolBoundaryLandscape(mesh: WorldMesh) {
  bank(mesh);
  shadeTrees.forEach((tree, i) => broadCrown(mesh, tree, i));
  schoolSign(mesh);
}
