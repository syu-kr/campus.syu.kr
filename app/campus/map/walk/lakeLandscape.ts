import type { WorldPoint } from "./campusWorld";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

export const westLakePavilion = [-769.97, 329.96] as const; // OSM shelter 10214602409.
const pavilion = { x: westLakePavilion[0], z: westLakePavilion[1] };
const pavilionFront = frame(pavilion.x, pavilion.z, Math.PI / 2);

// School VR B1 and the April 2026 ground photo agree on the order of the
// fixtures along the water-side rope. Positions follow the visible bend.
const monument = { x: -677.62, z: 314.9 };
const notice = { x: -679.45, z: 320.9 };
const smallNotice = { x: -679.95, z: 324.25 };
const monumentFace = frame(monument.x, monument.z, -Math.PI / 2);
const noticeFace = frame(notice.x, notice.z, -Math.PI / 2);

export const lakeLandscapeLabels: WorldLabel[] = [
  ...["제", "명", "호"].map((text, i): WorldLabel => ({
    text, center: monumentFace(0, 1.22 - i * 0.28, -0.137), groundAnchor: monument,
    right: [0, 1], width: 0.22, height: 0.23, color: "#2e3029",
  })),
  { text: "삼육동호수(제명호)를 찾아온 분들에게", center: noticeFace(0, 2.10, -0.062), groundAnchor: notice,
    right: [0, 1], width: 1.52, height: 0.093, color: "#fff6d2" },
  { text: "위험 지역", center: noticeFace(1.45, 0.755, -0.055), groundAnchor: notice,
    right: [0, 1], width: 0.38, height: 0.075, color: "#9d3427" },
  { text: "제명정", center: pavilionFront(0, 2.29, -2.185), groundAnchor: pavilion,
    right: [0, -1], width: 0.81, height: 0.19, color: "#d4a26e" },
];

export const lakeSlopeTrees = [
  { x: -671.5, z: 321, height: 10.8, radius: 0.31 },
  { x: -673.2, z: 328.4, height: 9.3, radius: 0.25 },
];

// Backlit narrow leaves read clearly from the trail without adding tree-sized
// geometry or covering the open parts of the deck.
function sedges(mesh: WorldMesh, p: WorldPoint, width: number, height: number, count: number) {
  for (let i = 0; i < count; i++) {
    const a = i * 2.399, r = width * Math.sqrt((i + 0.5) / count);
    const x = p.x + r * Math.cos(a), z = p.z + r * Math.sin(a);
    const blade = height * (0.57 + (i % 4) * 0.14);
    const color = [0x697d39, 0x85964a, 0x899e53, 0x596c36][i % 4];
    if (i % 2) mesh.triangle([x - 0.045, 0.05, z], [x + 0.12, blade, z + 0.09], [x + 0.048, 0.05, z], color);
    else mesh.triangle([x, 0.05, z - 0.045], [x - 0.08, blade * 0.94, z + 0.14], [x, 0.05, z + 0.047], color);
  }
}

export function drawLakeLandscape(mesh: WorldMesh) {
  mesh.batch("solid", monument);
  mesh.box(monumentFace, 0, 0, 0, 0.98, 0.40, 0.53, 0x9c9c87);
  mesh.box(monumentFace, 0, 0.145, -0.265, 0.75, 0.20, 0.018, 0x383b34);
  const silhouette = [[-0.34, 0.39], [-0.33, 1.02], [-0.27, 1.25], [-0.12, 1.42],
    [0.05, 1.50], [0.22, 1.44], [0.32, 1.30], [0.35, 1.09], [0.34, 0.39], [-0.34, 0.39]];
  for (let i = 1; i < silhouette.length; i++) {
    const [x0, y0] = silhouette[i - 1], [x1, y1] = silhouette[i];
    mesh.triangle(monumentFace(0, 0.92, -0.13), monumentFace(x0, y0, -0.13), monumentFace(x1, y1, -0.13), 0xb9baac);
    mesh.triangle(monumentFace(0, 0.92, 0.13), monumentFace(x1, y1, 0.13), monumentFace(x0, y0, 0.13), 0x999b91);
    mesh.quad(monumentFace(x0, y0, -0.13), monumentFace(x0, y0, 0.13),
      monumentFace(x1, y1, 0.13), monumentFace(x1, y1, -0.13), 0xa9aa9d);
  }

  mesh.batch("solid", notice);
  for (const x of [-0.69, 0.69]) mesh.box(noticeFace, x, 0, 0.01, 0.069, 1.48, 0.065, 0x979b90);
  mesh.box(noticeFace, 0, 1.33, 0, 1.83, 0.96, 0.08, 0xbdc2a3);
  mesh.box(noticeFace, 0, 1.355, -0.042, 1.78, 0.91, 0.025, 0x244785);
  for (const y of [1.96, 1.88, 1.80, 1.72, 1.64, 1.56, 1.48]) {
    mesh.quad(noticeFace(-0.79, y, -0.058), noticeFace(-0.79, y + 0.019, -0.058),
      noticeFace(0.74, y + 0.019, -0.058), noticeFace(0.74, y, -0.058), 0xa7b2bf);
  }
  const small = frame(smallNotice.x, smallNotice.z, -Math.PI / 2);
  mesh.batch("solid", smallNotice);
  mesh.box(small, 0, 0, 0, 0.06, 1.20, 0.07, 0x97785b);
  mesh.box(small, 0, 1.03, -0.03, 0.79, 0.46, 0.07, 0x25477b);
  for (const y of [1.39, 1.32, 1.25, 1.18]) {
    mesh.quad(small(-0.32, y, -0.068), small(-0.32, y + 0.017, -0.068),
      small(0.26, y + 0.017, -0.068), small(0.26, y, -0.068), 0xa7b2bf);
  }
  mesh.box(noticeFace, 1.45, 0, 0.001, 0.041, 0.77, 0.043, 0x7f7866);
  mesh.box(noticeFace, 1.45, 0.64, -0.03, 0.50, 0.19, 0.04, 0xd2bc9c);
  mesh.quad(noticeFace(1.25, 0.675, -0.054), noticeFace(1.25, 0.693, -0.054),
    noticeFace(1.65, 0.693, -0.054), noticeFace(1.65, 0.675, -0.054), 0x994531);

  // Circle visible in the winter ortho and both school drone photographs.
  // The lake surface and the exclusion ring continue beneath this planter.
  const island = { x: -713.4, z: 300.1 };
  mesh.batch("solid", island);
  mesh.column([island.x, 0.04, island.z], [island.x, 0.20, island.z], 1.87, 1.96, 0x8c8669, 12);
  sedges(mesh, island, 1.76, 0.59, 28);

  // April 2026 oblique view and the school's 2021 cross-lake photo show the
  // raised beds behind the deck and clumps between its perpendicular fingers.
  for (const [x, z, width] of [[-692.6, 347.4, 5.6], [-703.1, 347.2, 6.3], [-709.5, 347.3, 3.2]]) {
    const bed = { x, z };
    mesh.batch("solid", bed);
    mesh.box(frame(x, z), 0, 0.04, 0, width, 0.37, 0.96, 0x555b56);
    const count = Math.ceil(width / 1.05);
    for (let i = 0; i < count; i++) {
      const cx = x + width * ((i + 0.5) / count - 0.5), r = 0.57 + (i % 3) * 0.08;
      mesh.column([cx, 0.39, z], [cx + (i % 2 ? 0.10 : -0.15), 0.72 + r * 0.51, z],
        r, r * 0.37, i % 2 ? 0x798d53 : 0x668348, 4);
    }
  }
  for (const [x, z, width] of [[-687.4, 340.8, 0.62], [-698.9, 340.2, 1.15],
    [-702.0, 339.5, 1.05], [-711.0, 339.9, 0.93], [-672, 316.7, 1.20], [-671.9, 319.4, 1.18]]) {
    const tuft = { x, z };
    mesh.batch("solid", tuft);
    sedges(mesh, tuft, width, 0.60, 10);
  }

  // The B1 uphill view has a close pair of mature, low-forking trunks.
  for (const tree of lakeSlopeTrees) {
    const { x, z, height: h, radius } = tree;
    mesh.batch("solid", tree);
    mesh.column([x, 0, z], [x - 0.26, h * 0.48, z + 0.32], radius, radius * 0.68, 0x7e6b50, 4, false);
    for (const [dx, y, dz, color] of [[-1.94, 0.73, 0.55, 0x718b4c], [0.56, 0.65, -1.37, 0x769657], [0.21, 0.83, 0.41, 0x5f7d46]]) {
      const cx = x + dx, cy = h * y, cz = z + dz;
      mesh.column([x - 0.26, h * 0.46, z + 0.32], [cx, cy + 0.52, cz], radius * 0.72, radius * 0.19, 0x7e6b50, 3, false);
      mesh.column([cx, cy - 0.58, cz], [cx + 0.17, cy + h * 0.23, cz + 0.10], h * 0.26, h * 0.08, color, 4);
    }
  }
}

// Retain the mapped stone base and posts. The photo shows upswept tiled
// eaves, a finial and an inscribed fascia on the approach side.
export function drawLakePavilionRoof(mesh: WorldMesh) {
  mesh.batch("solid", pavilion);
  const roof = (side: number, u: number, t: number, cap = 0) => {
    const a = side * Math.PI / 3, b = a + Math.PI / 3;
    const radius = 2.85 * (1 - t) + 0.13 * t;
    const cornerRise = Math.abs(u - 0.5) * 0.37 * (1 - t);
    return pavilionFront(radius * (Math.cos(a) * (1 - u) + Math.cos(b) * u),
      2.43 + t * t * 0.98 + cornerRise + cap, radius * (Math.sin(a) * (1 - u) + Math.sin(b) * u));
  };
  for (let side = 0; side < 6; side++) {
    for (const [a, b] of [[0, 0.46], [0.46, 1]]) {
      for (const [u, v] of [[0, 0.5], [0.5, 1]])
        mesh.quad(roof(side, u, a), roof(side, u, b), roof(side, v, b), roof(side, v, a), 0x494d49);
    }
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.25) / 6, v = u + 0.058;
      mesh.quad(roof(side, u, 0, 0.027), roof(side, u, 0.46, 0.027),
        roof(side, v, 0.46, 0.027), roof(side, v, 0, 0.027), i % 2 ? 0x626357 : 0x706c5f, 1.08);
    }
  }
  mesh.column(pavilionFront(0, 3.38, 0), pavilionFront(0, 3.68, 0), 0.20, 0.037, 0x636457, 6);
  mesh.box(pavilionFront, 0, 2.13, -2.11, 1.28, 0.31, 0.13, 0x503827);
}
