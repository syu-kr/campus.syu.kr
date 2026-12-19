import { roundedCrown } from "./eastPlanting";
import geography from "./campus-geometry.json";
import type { WorldPoint } from "./campusWorld";
import { eastGateRoadFrame } from "./eastGate";
import { cornerWalk, educationBuildingId } from "./educationEntrances";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

const arum = frame(58.22, 579.23, -Math.atan2(-18.44, 13.25));
const counseling = frame(68.9, 581.5, -Math.atan2(5.1, 6.6));
const lane = frame(82, 550.6, -0.55);
const [educationWest, educationEast] = geography.buildings.find(({ id }) => id === educationBuildingId)!.nodes;
const educationYaw = Math.atan2(educationEast[1] - educationWest[1], educationEast[2] - educationWest[2]) + Math.PI / 2;
const education = frame(educationEast[1], educationEast[2], educationYaw);
const gate = eastGateRoadFrame;

const on = (at: Frame, u: number, v: number): WorldPoint => {
  const [x, , z] = at(u, 0, v);
  return { x, z };
};
const vertical = (p: WorldPoint, y: number): Vertex => [p.x, y, p.z];

// June 2025 alley views show two separate brick edges and leave the accessible
// bay, stairs and Food & Nutrition Hall passage unobstructed between them.
const arumBeds = [
  [[0.28, 0.05], [12.09, 0.05], [12.09, 1.06], [11.91, 1.48], [11.45, 1.77], [0.3, 1.77]],
  [[18.17, 0.04], [21.9, 0.04], [22.13, 0.48], [21.95, 1.26], [21.64, 1.74], [18.94, 1.80], [18.32, 1.50]],
] as const;
const arumFootprints = arumBeds.map(bed => ({ points: bed.map(([u, v]) => on(arum, u, v)) }));

// The rock-and-shrub verge starts after the turn into the court. It is on the
// building side of the public sidewalk and is distinct from the east gate banks.
const daeum = frame(85.82, 563.72, -0.47);
const vergeShape = [[-0.2, 0.19], [1.10, 0.02], [6.9, 0.02], [12.7, 0.07],
  [15.9, 0.70], [15.7, 3.1], [11.0, 3.5], [0.9, 3.8]] as const;
const vergeFootprint = { points: vergeShape.map(([u, v]) => on(daeum, u, v)) };
const bluePanel = on(lane, 9.68, 12.45);
const noticeCenter = on(lane, -8.9, 9.7);
const noticeFace = frame(noticeCenter.x, noticeCenter.z, -0.55);
const educationStreetTrees = [
  { ...on(education, 5.7, -11.72), height: 7.1, radius: 0.20 },
  { ...on(education, 13.1, -11.72), height: 7.8, radius: 0.21 },
  { ...on(education, 44.4, -7.68), height: 7.6, radius: 0.22 },
  { ...on(education, 49.4, -7.32), height: 8.4, radius: 0.23 },
];
const educationBed = [[40.6, -8.94], [51.4, -8.94], [52.0, -7.22], [50.5, -5.92],
  [42.4, -6.31]].map(([u, v]) => on(education, u, v));
// 1212020880/0884/0888. Follow the planting side of the actual brick
// walk into the existing rotary bed, leaving the side entrance open.
const stoneEdge = cornerWalk.slice(1, -1).reverse().map(([a, b]) => {
  const width = Math.hypot(b.x - a.x, b.z - a.z);
  return (depth: number) => ({ x: b.x + depth * (b.x - a.x) / width, z: b.z + depth * (b.z - a.z) / width });
});
stoneEdge.push(depth => ({ x: educationBed[1].x + depth, z: educationBed[1].z }));
const rockBed = [...stoneEdge.map(p => p(0.11)), ...stoneEdge.map(p => p(2.25)).reverse()];
const scienceRack = frame(27.22, 532.24, -0.29);
const rackPosts = [-2.31, 2.31].flatMap(u => [-0.65, 0.65].map(v => ({ ...on(scienceRack, u, v), radius: 0.055 })));
const gardenPosts = [[7.15, 509.92], [7.36, 511.23], [7.34, 512.58], [7.1, 513.95], [6.83, 515.32]]
  .map(([x, z]) => ({ x, z, radius: 0.07 }));
const shelterPosts = [-7.55, -8.83].flatMap(u => [32.2, 38.8].map(v => ({ ...on(gate, u, v), radius: 0.052 })));

const rackBase = { points: [[-9.04, 31.84], [-7.38, 31.84], [-7.38, 38.96], [-9.04, 38.96]]
  .map(([u, v]) => on(gate, u, v)) };
export const eastSupportLandscapeFootprints = [rackBase, ...arumFootprints, vergeFootprint, { points: educationBed }, { points: rockBed }];
export const eastSupportLandscapeFixtures = [
  { ...bluePanel, radius: 0.19 },
  ...[-2.02, 2.02].map(u => ({ ...on(noticeFace, u, 0), radius: 0.075 })),
  ...educationStreetTrees, ...shelterPosts, ...rackPosts, ...gardenPosts,
];

const gateAngle = 250 * Math.PI / 180;
const gateBoardRight: [number, number] = [Math.cos(gateAngle), -Math.sin(gateAngle)];
export const eastSupportLandscapeLabels: WorldLabel[] = [
  { text: "운영시간", center: gate(0, 1.66, 19.625), right: gateBoardRight, width: 0.43, height: 0.11, color: "#fff1ae" },
  { text: "24시간", center: gate(0, 1.45, 19.625), right: gateBoardRight, width: 0.35, height: 0.14, color: "#f6f3ee" },
];

type Crown = {
  at: Frame; u: number; y: number; v: number; width: number; depth: number; height: number;
  color: number; rotation: number; floating?: boolean;
};

function crown(mesh: WorldMesh, { at, u, y, v, width, depth, height, color, rotation, floating }: Crown) {
  const edges = Array.from({ length: 5 }, (_, i) => {
    const a = i * 2 * Math.PI / 5 + rotation;
    const r = 0.85 + 0.15 * Math.sin(rotation + i * 2.8) ** 2;
    return at(u + width * r * Math.cos(a), y + height * (0.35 + 0.13 * Math.cos(i * 1.7)), v + depth * r * Math.sin(a));
  });
  const top = at(u - width * 0.09, y + height, v + depth * 0.09);
  const base = at(u + width * 0.11, floating ? y - height * 0.36 : y, v);
  for (const [i, a] of edges.entries()) {
    const b = edges[(i + 1) % edges.length];
    mesh.triangle(a, top, b, color);
    mesh.triangle(a, b, base, color, floating ? 0.88 : 1);
  }
}

function grass(mesh: WorldMesh, at: Frame, u: number, v: number, y: number, size: number, index: number) {
  const green = [0x849947, 0x739745, 0x8da54d][index % 3];
  mesh.triangle(at(u - size * 0.39, y, v), at(u - size * 0.11, y + size, v + 0.11), at(u + size * 0.23, y, v), green);
  mesh.triangle(at(u + size * 0.14, y, v - size * 0.41), at(u + size * 0.36, y + size * 0.88, v),
    at(u + size * 0.13, y, v + size * 0.41), green);
}

function drawAlleyBeds(mesh: WorldMesh) {
  const soil = 0x7b9151, brick = 0x9a6250, joint = 0xb68875;
  for (const [i, { points }] of arumFootprints.entries()) {
    mesh.batch("solid", points[0]);
    mesh.floor(points, 0.386, soil);
    for (const [j, a] of points.entries()) {
      const b = points[(j + 1) % points.length];
      mesh.quad(vertical(a, 0.06), vertical(a, 0.405), vertical(b, 0.405), vertical(b, 0.06), brick);
      // The long faces are segmented by the brick courses visible at the lane edge.
      for (const y of [0.14, 0.22, 0.30]) {
        const away = { x: a.x + 0.008, z: a.z + 0.006 }, other = { x: b.x + 0.008, z: b.z + 0.006 };
        mesh.quad(vertical(away, y), vertical(away, y + 0.014), vertical(other, y + 0.014), vertical(other, y), joint);
      }
    }
    const [from, to] = i === 0 ? [0.68, 11.59] : [18.72, 21.38];
    for (let u = from, j = 0; u < to; u += 0.57, j++) {
      crown(mesh, { at: arum, u, v: 0.78, y: 0.377, width: 0.51, depth: 0.61,
        height: 0.32 + 0.04 * (j % 3), color: j % 2 ? 0x8ba74a : 0x719041, rotation: j * 1.3 });
      grass(mesh, arum, u + 0.18, 1.37, 0.388, 0.21 + 0.05 * (j % 4), j + i);
    }
  }
  // Fill the smaller existing planter beside the counseling stairs with
  // narrow leaf tufts. The raised brick wall and rails belong to its entrance.
  mesh.batch("solid", on(counseling, -0.8, -1.56));
  for (let i = 0; i < 8; i++) {
    const u = -1.58 + i * 0.22;
    grass(mesh, counseling, u, -1.92 + (i % 3) * 0.22, 0.81, 0.30 + (i % 3) * 0.046, i);
  }
}

function drawDaeumVerge(mesh: WorldMesh) {
  mesh.batch("solid", vergeFootprint.points[0]);
  const soil = vergeFootprint.points;
  mesh.floor(soil, 0.15, 0x87925d);
  for (const [i, p] of soil.entries()) {
    const q = soil[(i + 1) % soil.length];
    mesh.quad(vertical(p, 0.045), vertical(p, 0.15), vertical(q, 0.15), vertical(q, 0.045), 0x9d9784);
  }
  for (const [i, u] of [0.92, 2.36, 3.89, 5.65, 6.95, 8.38, 9.85, 11.4, 12.9, 14.38].entries()) {
    crown(mesh, { at: daeum, u, y: 0.14, v: 0.83 + 0.13 * Math.sin(i * 2.6), width: 0.65 + 0.16 * (i % 3), depth: 0.48,
      height: 0.43 + 0.12 * (i % 3), color: [0x8b8d83, 0x777d73, 0x9c9b89][i % 3], rotation: i * 0.55 });
    crown(mesh, { at: daeum, u: u + 0.28, y: 0.23, v: 1.47 + 0.17 * (i % 3), width: 0.89, depth: 0.62,
      height: 0.59 + 0.10 * (i % 4), color: [0x678145, 0x789346, 0x597748][i % 3], rotation: i * 0.9 });
  }
  for (const [i, u] of [2.7, 4.2, 6.0, 8.1, 10.4, 12.8, 14.3].entries()) {
    crown(mesh, { at: daeum, u, y: 0.30, v: 2.65, width: 1.12, depth: 0.73, height: 0.77 + (i % 3) * 0.1,
      color: [0x577945, 0x628148, 0x6d8d4d][i % 3], rotation: 0.4 + i * 0.59 });
  }
  const pine = on(daeum, 5.2, 2.79);
  mesh.column(vertical(pine, 0.20), daeum(5.48, 3.17, 2.82), 0.145, 0.078, 0x76664e, 5, false);
  for (const [i, u] of [4.23, 5.57, 6.42].entries()) {
    const y = 2.13 + (i % 2) * 0.37;
    mesh.column(daeum(5.33, y - 0.34, 2.81), daeum(u, y + 0.10, 2.83), 0.072, 0.033, 0x786950, 4, false);
    crown(mesh, { at: daeum, u, y, v: 2.83, width: 0.98, depth: 0.70, height: 0.59,
      color: [0x547648, 0x739555, 0x63834d][i], rotation: i * 0.56, floating: true });
  }
  const panel = frame(bluePanel.x, bluePanel.z, -0.55);
  mesh.batch("solid", bluePanel);
  for (const u of [-0.18, 0.18]) mesh.box(panel, u, 0.11, 0, 0.04, 0.55, 0.045, 0xa5aaac);
  mesh.box(panel, 0, 0.40, 0, 0.53, 0.72, 0.062, 0x2b4d84);
}

function drawRotaryBed(mesh: WorldMesh) {
  mesh.batch("solid", rockBed[0]);
  mesh.floor(rockBed, 0.43, 0x647747);
  let index = 0;
  for (let j = 1; j < stoneEdge.length; j++) {
    const a = stoneEdge[j - 1], b = stoneEdge[j];
    const start = a(1.42), end = b(1.42);
    const span = Math.hypot(end.x - start.x, end.z - start.z);
    const at = frame(start.x, start.z, -Math.atan2(end.z - start.z, end.x - start.x));
    mesh.quad(vertical(a(0.11), 0), vertical(a(0.11), 0.43), vertical(b(0.11), 0.43), vertical(b(0.11), 0), 0x858374);
    for (const h of [0.68, 1.20])
      mesh.quad(at(0, h, 0), at(0, h + 0.06, 0), at(span, h + 0.06, 0), at(span, h, 0), 0xf5f3e8);
    for (let u = 0; u < span; u += 0.22) {
      mesh.quad(at(u, 0.46, -0.015), at(u, 1.37, -0.015),
        at(u + 0.093, 1.37, -0.015), at(u + 0.093, 0.46, -0.015), 0xfaf9ee);
    }
    const n = Math.ceil(span / 1.2);
    for (let i = 0; i < n; i++, index++) {
      const t = (i + 0.5) / n;
      const pos = (depth: number) => {
        const p = a(depth), q = b(depth);
        return frame(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t);
      };
      crown(mesh, { at: pos(0.55), u: 0, y: 0.09, v: 0, width: 0.71, depth: 0.67, height: 0.64 + index % 3 * 0.1,
        color: index % 2 ? 0x948e7b : 0xa4a08b, rotation: i });
      crown(mesh, { at: pos(0.94), u: 0, y: 0.39, v: 0, width: 0.83, depth: 0.74, height: 0.51 + index % 3 * 0.09,
        color: index % 2 ? 0x567a43 : 0x618349, rotation: i });
      if (index % 5 !== 1) continue;
      const tree = pos(0.89), h = 4.42 + 0.26 * (index % 4);
      mesh.column(tree(0, 0.34, 0), tree(0.25, h, 0.16), 0.17, 0.094, 0x6a5944, 5, false);
      for (const side of [-1, 1]) crown(mesh, {
        at: tree, u: side * 0.79, y: h + side * 0.44, v: -side * 0.63, width: 3.53, depth: 3.62, height: 2.63,
        color: side < 0 ? 0x507543 : 0x6c8d4e, rotation: i + side, floating: true,
      });
    }
  }
}

function drawEducationPlanting(mesh: WorldMesh) {
  drawRotaryBed(mesh);
  mesh.batch("solid", on(education, 25, -0.8));
  // Rounded stone bed inside the fence at the rotary in 1212020896/0942.
  mesh.floor(educationBed, 0.39, 0x73844a);
  for (let i = 0; i < educationBed.length; i++) {
    const a = educationBed[i], b = educationBed[(i + 1) % educationBed.length];
    mesh.quad(vertical(a, 0.045), vertical(a, 0.39), vertical(b, 0.39), vertical(b, 0.045), 0x928c79);
  }
  for (let i = 0; i < 10; i++) {
    crown(mesh, { at: education, u: 41.25 + i * 1.05, y: 0.22, v: -8.89, width: 0.79, depth: 0.46,
      height: 0.41 + (i % 3) * 0.06, color: i % 2 ? 0x948f7e : 0xa6a393, rotation: 0.4 * i });
    crown(mesh, { at: education, u: 41.45 + i * 1.05, y: 0.41, v: -8.26, width: 0.95, depth: 0.72,
      height: 0.75 + (i % 3) * 0.11, color: i % 2 ? 0x678946 : 0x5a7848, rotation: i });
  }
  // The west steps and both curved-porch ramps are gaps in the green edge.
  for (const [from, to, v] of [[1.8, 16.0, -0.69], [30.5, 38.0, -0.65]]) {
    for (let u = from, i = 0; u < to; u += 1.04, i++) {
      crown(mesh, { at: education, u, y: 0.065, v, width: 0.74, depth: 0.47,
        height: 0.35 + 0.12 * (i % 3), color: i % 2 ? 0x4d6844 : 0x5b7748, rotation: 0.3 + i * 0.49 });
    }
  }
  for (const [u, h, width] of [[3.9, 2.45, 1.05], [10.7, 2.0, 0.86], [15.2, 1.55, 0.71]]) {
    crown(mesh, { at: education, u, y: 0.075, v: -7.96, width, depth: width * 0.74, height: h, color: 0x688644, rotation: u * 0.63 });
  }
  for (const [i, tree] of educationStreetTrees.entries()) {
    const at = frame(tree.x, tree.z);
    const { height: h, radius } = tree;
    mesh.batch("solid", tree);
    mesh.column(at(0, 0.13, 0), at(0.28, h * 0.76, 0.09), radius, radius * 0.54, 0x72624f, 5, false);
    crown(mesh, { at, u: -0.38, y: h * 0.68, v: 0.40, width: 2.0, depth: 1.76,
      height: h * 0.25, color: i ? 0x60824f : 0x55794a, rotation: 0.66 + i, floating: true });
    crown(mesh, { at, u: 0.79, y: h * 0.74, v: -0.62, width: 1.64, depth: 1.44,
      height: h * 0.26, color: i ? 0x6d8a53 : 0x64844d, rotation: 0.47 + i, floating: true });
  }

  // 1212020954/0946. Sumac-like silhouettes left gaps at the school
  // fence. Keep the trunks and the gate opening, fill out the rounded crowns.
  mesh.withFinish("greenery", () => {
    for (const [i, tree] of educationStreetTrees.entries()) {
      const local = frame(tree.x, tree.z);
      mesh.batch("solid", tree);
      roundedCrown(mesh, local, [0, tree.height * 0.62, 0], 2.38, 2.11, 2.23, i);
      roundedCrown(mesh, local, [0.22, tree.height * 0.85, 0.18], 2.02, 2.17, 1.95, i + 0.46);
    }
    for (const [u, v] of [[0.2, 1.32], [2.6, 1.79], [7.85, 2.32], [11.32, 2.1], [14.2, 1.69]]) {
      roundedCrown(mesh, daeum, [u, 1.08, v], 1.42, 1.1, 1.29, u, true);
    }
  });

  // Pale panels photographed in June 2026. Avoid inventing banner text.
  mesh.batch("solid", noticeCenter);
  for (const u of [-2.02, 2.02]) mesh.box(noticeFace, u, 0.12, 0, 0.078, 3.02, 0.078, 0x65736d);
  mesh.box(noticeFace, 0, 2.78, -0.028, 4.10, 0.29, 0.078, 0x41628e);
  for (let i = 0; i < 4; i++) {
    const y = 0.46 + 0.515 * i;
    mesh.quad(noticeFace(-1.95, y, 0), noticeFace(-1.95, y + 0.43, 0),
      noticeFace(1.95, y + 0.43, 0), noticeFace(1.95, y, 0), i % 2 ? 0xeaeae7 : 0xdbe7e7);
  }
  for (const y of [0.42, 0.91, 1.42, 1.93, 2.46])
    mesh.box(noticeFace, 0, y, 0, 4.04, 0.046, 0.065, 0xb5b9aa);
}

function drawEastGateRacks(mesh: WorldMesh) {
  // Fixed bicycle canopy on the inside sidewalk, visible behind the pine
  // in June 2026. Keep the opening along the walking edge clear.
  const center = on(gate, -8.12, 35.4);
  mesh.batch("solid", center);
  // 1212020972 / 0964. Low stainless wheel slots beneath the green
  // vault. Parked bicycles vary, so render just the fixed frame.
  mesh.box(gate, -8.21, 0.04, 35.4, 1.66, 0.132, 7.13, 0x9b978a);
  for (const u of [-8.72, -8.13]) mesh.box(gate, u, 0.18, 35.4, 0.06, 0.061, 6.78, 0x505b57);
  for (let i = 0; i < 10; i++) {
    const v = 32.46 + i * 0.66;
    for (const z of [v, v + 0.085]) {
      mesh.column(gate(-8.72, 0.23, z), gate(-8.67, 0.66, z), 0.023, 0.023, 0xb7bdb7, 4, false);
      mesh.column(gate(-8.67, 0.66, z), gate(-8.13, 0.23, z), 0.023, 0.023, 0x949e9c, 4, false);
    }
  }
  for (const side of [-1, 1]) {
    const u = -8.15 + side * 0.8;
    mesh.box(gate, u, 1.94, 35.45, 0.082, 0.1, 7.34, 0x577270);
  }
  const cross = [-8.95, -8.58, -8.15, -7.74, -7.33];
  const ridge = [1.98, 2.18, 2.24, 2.17, 1.98];
  for (const [i, u] of cross.slice(0, -1).entries())
    mesh.quad(gate(u, ridge[i], 31.8), gate(u, ridge[i], 39.1),
      gate(cross[i + 1], ridge[i + 1], 39.1), gate(cross[i + 1], ridge[i + 1], 31.8),
      i % 2 ? 0x82927d : 0x8f9c86);
  for (const p of shelterPosts) mesh.column(vertical(p, 0.12), vertical(p, 2.11), 0.038, 0.038, 0x788e7c, 4, false);
  for (const v of [32.25, 34.31, 36.42, 38.82]) {
    for (const [i, u] of cross.slice(0, -1).entries())
      mesh.column(gate(u, ridge[i] - 0.02, v), gate(cross[i + 1], ridge[i + 1] - 0.02, v), 0.027, 0.027, 0x718677, 4, false);
  }
}

export function drawEastSupportLandscape(mesh: WorldMesh) {
  drawAlleyBeds(mesh);
  drawDaeumVerge(mesh);
  drawEducationPlanting(mesh);
  drawEastGateRacks(mesh);
  // The short barriers by the garden and bicycle canopy east of the
  // Science 2 porch are separate from the gate racks (1212020907/0911).
  mesh.batch("solid", gardenPosts[0]);
  for (const p of gardenPosts) {
    mesh.column(vertical(p, 0.04), vertical(p, 0.66), 0.086, 0.058, 0xbc5e35, 5);
    mesh.column(vertical(p, 0.43), vertical(p, 0.51), 0.073, 0.071, 0xe0d7c7, 5, false);
  }
  mesh.batch("solid", rackPosts[0]);
  for (const p of rackPosts) mesh.column(vertical(p, 0.09), vertical(p, 2.24), 0.055, 0.055, 0x687f77, 4);
  const roof = (u: number, v: number) => scienceRack(u, 2.47 - v * v * 0.34, v);
  for (let i = 0; i < 4; i++) {
    const v = -1 + i / 2;
    mesh.quad(roof(-2.62, v), roof(-2.62, v + 0.5), roof(2.62, v + 0.5), roof(2.62, v), 0x58936c);
  }
  for (let i = 0; i < 8; i++) mesh.box(scienceRack, -2.1 + i * 0.6, 0.12, 0, 0.065, 0.32, 1.02, 0x74867c);
}
