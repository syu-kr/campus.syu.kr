import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { salemRearSeam } from "./salemEntrance";
import { facultyLaneLevel, facultyLaneSeam } from "./tennisLandscape";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// SYU road improvement plan C-02 (May 2025), registered to Zion Hall.
// The wide paved apron is on the north side only. Kakao 1212021467–1427
// follows its southern curb before narrowing to the wooded bend at 1439.
const edge = [
  salemRearSeam[1], { x: -360.76, z: 647.47 }, { x: -352.3, z: 653.4 },
  { x: -345.4, z: 658.2 }, { x: -336.4, z: 665.26 }, { x: -331.7, z: 669.41 },
  { x: -327.3, z: 672.95 }, { x: -322.07, z: 676.72 }, { x: -319.98, z: 677.48 },
  { x: -312.2, z: 681.58 }, { x: -306.05, z: 684.85 }, facultyLaneSeam[1],
];
const rearPaving = [
  ...edge, facultyLaneSeam[0], { x: -308.8, z: 688.8 }, { x: -319.1, z: 683.71 },
  { x: -322.02, z: 682.57 }, { x: -331.84, z: 681.47 }, { x: -337.24, z: 684.07 },
  { x: -343.08, z: 682.99 }, { x: -369.6, z: 662.94 }, { x: -364.0, z: 656.4 },
  salemRearSeam[0],
];
export function rearLaneHeight(x: number, z: number) {
  if (z < 642 || z > 694 || x < -371 || x > -301) return;
  if (insideRing(x, z, rearPaving)) return facultyLaneLevel;
}

const normals = edge.map((_, i) => {
  const a = edge[Math.max(0, i - 1)], b = edge[Math.min(edge.length - 1, i + 1)];
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: (b.z - a.z) / length, z: (a.x - b.x) / length };
});
const vergePoint = (i: number, distance: number): WorldPoint => ({
  x: edge[i].x + normals[i].x * distance, z: edge[i].z + normals[i].z * distance,
});
const vergeTop = 0.13;
const callPost = { x: -322.54, z: 675.94, radius: 0.20 };
const lamp = { x: -356.6, z: 649.84, radius: 0.14 };
const callYaw = -2.67;
const call = frame(callPost.x, callPost.z, callYaw);

// February 2026 Naver confirms the large stones, exposed earth and distinct
// trunk bases. June Kakao shows the leafy layers in front of those trunks.
const trees = [
  { x: -359.8, z: 645.7, y: 2.0, height: 9.6, radius: 0.28, width: 2.9, lean: -0.6 },
  { x: -354.0, z: 648.1, y: 2.4, height: 10.7, radius: 0.35, width: 3.7, lean: 0.72 },
  { x: -347.1, z: 652.0, y: 2.7, height: 9.8, radius: 0.30, width: 3.3, lean: -0.75 },
  { ...vergePoint(4, 3.6), y: 2.65, height: 11.2, radius: 0.39, width: 3.9, lean: 0.45 },
  { ...vergePoint(5, 3.1), y: 2.1, height: 8.2, radius: 0.22, width: 3.2, lean: 0.6 },
  { ...vergePoint(7, 3.3), y: 2.3, height: 9.7, radius: 0.28, width: 3.45, lean: -0.48 },
  { ...vergePoint(9, 3.5), y: 2.0, height: 8.5, radius: 0.25, width: 3.15, lean: 0.5 },
];
const stones = [
  { x: -360.75, z: 646.95, width: 0.79, height: 0.46 },
  { x: -359.45, z: 647.7, width: 0.85, height: 0.57 },
  { x: -357.9, z: 648.7, width: 0.88, height: 0.63 },
  { x: -354.78, z: 650.79, width: 0.79, height: 0.62 },
  { x: -352.98, z: 652.05, width: 0.69, height: 0.55 },
  { x: -349.8, z: 654.16, width: 0.76, height: 0.47 },
  { x: -347.95, z: 655.38, width: 0.97, height: 0.68 },
  { x: -346.20, z: 656.55, width: 0.80, height: 0.53 },
  { x: -344.48, z: 657.65, width: 0.92, height: 0.55 },
  { x: -342.81, z: 658.74, width: 0.76, height: 0.46 },
  { ...vergePoint(4, 0.68), width: 0.88, height: 0.72 },
  { ...vergePoint(5, 0.7), width: 0.84, height: 0.58 },
  { ...vergePoint(6, 0.71), width: 0.79, height: 0.45 },
];
const lowGrowth = [
  [-361.0,647.15,0.58,1.20],[-357.6,648.9,0.67,1.04],[-355.0,649.8,0.78,1.38],
  [-351.45,652.2,0.70,1.10],[-349.8,653.55,1.02,1.45],[-347.7,653.9,1.45,1.57],
  [-345.25,656.12,0.94,1.12],[-343.6,657.35,1.35,1.64],[-341.8,658.65,0.92,1.31],
  [-338.35,660.45,1.04,1.57],[-336.2,661.6,1.35,1.68],[-333.2,664.0,0.89,1.25],
  [-331.0,668.15,1.10,1.34],[-329.75,669.3,0.92,1.42],[-327.3,671.1,0.98,1.42],
  [-325.2,672.9,0.75,1.28],[-319.1,676.0,0.73,1.52],[-316.0,677.55,0.91,1.23],
] as const;

// The 1212020546 and February 2026 road views distinguish the low hedge
// from the rounded pruned plants beside the red blocks. Stop at the crossing.
const diningHedge = [
  { x: -343.9, z: 602.0 }, { x: -339.6, z: 602.2 }, { x: -335.1, z: 602.58 },
  { x: -330.3, z: 602.96 }, { x: -325.2, z: 603.15 },
];
const topiaries = [
  { x: -325.2, z: 602.85, height: 0.94, width: 0.63 },
  { x: -328.5, z: 602.61, height: 0.62, width: 0.51 },
  { x: -333.45, z: 602.14, height: 0.82, width: 0.47 },
];

const bankSections = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const slopeFoot = bankSections.map(i => vergePoint(i, 0.66));
const slopeBack = bankSections.map(i => vergePoint(i, 5.8));
// The lamp in 1212021463 stands below the crest. Even in the leaf-off
// view the bank is already high behind the westernmost group of rocks.
const crest = [1.84, 2.33, 2.28, 2.85, 2.95, 2.40, 2.68, 2.1, 1.94, 1.55];
const slopeMiddle = bankSections.map(i => vergePoint(i, 2.35));
const slopePeak = bankSections.map(i => vergePoint(i, 3.68));

export const diningZionLandscapeFootprints = [{ points: [...slopeFoot, ...slopeBack.slice().reverse()] }];
export const diningZionLandscapeFixtures = [lamp, callPost, ...stones.map(({ x, z, width }) => ({ x, z, radius: width * 0.44 }))];
export const diningZionLandscapeLabels: WorldLabel[] = Array.from("EMERGENCY", (text, i) => ({
  text, center: call(0, 1.79 - i * 0.115, -0.095), groundAnchor: callPost,
  right: [Math.cos(callYaw), -Math.sin(callYaw)], width: 0.104, height: 0.096, color: "#edf5f4",
}));

const point = ({ x, z }: WorldPoint, y: number): Vertex => [x, y, z];
const soil = [0x82745b, 0x7c705a, 0x9d8a6a, 0x8e7e65, 0x736c54, 0x8b7a61, 0x867965];
const foliage = [0x476c38, 0x527741, 0x355a32, 0x426c3e, 0x658648];

function crown(mesh: WorldMesh, at: Frame, x: number, y: number, z: number,
  width: number, depth: number, height: number, color: number, turn: number, grounded = false) {
  const top = at(x - width * 0.22, y + height, z + depth * 0.12);
  const low = at(x + width * 0.12, y - height * 0.68, z);
  const sides = grounded ? 5 : 7;
  const edges = Array.from({ length: sides }, (_, i) => {
    const angle = turn + i * Math.PI * 2 / sides;
    const scale = i % 2 ? 0.84 : 1;
    return at(x + width * Math.cos(angle) * scale, y + ((i % 3) * 0.24 - 0.08) * height, z + depth * Math.sin(angle) * scale);
  });
  // Shared rim colours allow the indexed mesh to reuse the edges
  // between the lit top and the shaded underside of each crown.
  const shade = color - 0x122010;
  const light = color + 0x14210c;
  for (let i = 0; i < edges.length; i++) {
    const a = edges[i], b = edges[(i + 1) % edges.length];
    mesh.painted(a, top, b, [color, light, color]);
    if (!grounded) mesh.painted(b, low, a, [color, shade, color]);
  }
}

export function drawDiningZionRearRoadBackdrop(mesh: WorldMesh) {
  const roadY = facultyLaneLevel;
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", edge[0], edge[1]),
    () => mesh.floor(rearPaving, roadY, 0x797871));
  for (let i = 0; i + 1 < edge.length; i++) {
    const a = edge[i], b = edge[i + 1];
    const outerA = vergePoint(i, 0.22), outerB = vergePoint(i + 1, 0.22);
    mesh.quad(point(a, vergeTop), point(b, vergeTop), point(outerB, vergeTop), point(outerA, vergeTop), 0xa7a498);
    mesh.quad(point(a, roadY), point(b, roadY), point(b, vergeTop), point(a, vergeTop), 0x929184);
  }
}

function drawWoodlandBank(mesh: WorldMesh) {
  const strip = (a: readonly WorldPoint[], b: readonly WorldPoint[], h1: readonly number[], h2: readonly number[], tone: number) => {
    for (let i = 0; i + 1 < a.length; i++) {
      mesh.quad(point(a[i], h1[i]), point(a[i + 1], h1[i + 1]), point(b[i + 1], h2[i + 1]), point(b[i], h2[i]), soil[i % soil.length], tone);
    }
  };
  mesh.batch("solid", slopeFoot[2]);
  strip(slopeFoot, slopeMiddle, crest.map(() => 0.07), crest.map((y, i) => y * (i % 2 ? 0.61 : 0.71)), 0.95);
  strip(slopeMiddle, slopePeak, crest.map((y, i) => y * (i % 2 ? 0.61 : 0.71)), crest, 1.02);
  strip(slopePeak, slopeBack, crest, crest.map(() => 0.03), 0.87);
  // Close both ends within the existing bank footprint. The west end is
  // directly visible when facing the lamp from the Salem approach.
  for (const i of [0, slopePeak.length - 1]) {
    mesh.quad(point(slopeFoot[i], 0.07), point(slopeMiddle[i], crest[i] * (i % 2 ? 0.61 : 0.71)),
      point(slopePeak[i], crest[i]), point(slopeBack[i], 0.03), soil[0]);
  }
  for (const [i, stone] of stones.entries()) {
    const { x, z, width, height } = stone;
    mesh.batch("solid", stone);
    const at = frame(x, z, -0.52 + (i % 4 - 1.5) * 0.19);
    const color = [0x898b81, 0x75786e, 0x9a9789][i % 3];
    const rim = [
      [-0.60, -0.27], [-0.06, -0.43], [0.52, -0.30], [0.60, 0.22], [-0.23, 0.40],
    ];
    for (let j = 0; j < rim.length; j++) {
      const [u, v] = rim[j], [a, b] = rim[(j + 1) % rim.length];
      const shoulder = at(u * width * 0.85, height * (0.42 + 0.08 * (j % 3)), v * width * 0.85);
      const next = at(a * width * 0.85, height * (0.42 + 0.08 * ((j + 1) % rim.length % 3)), b * width * 0.85);
      mesh.triangle(shoulder, at(-width * 0.12, height, 0.04), next, color);
      if (j < 3) {
        mesh.quad(at(u * width, 0.025, v * width), shoulder, next, at(a * width, 0.025, b * width), color, 0.88);
      }
    }
  }
}

function drawWoodlandFoliage(mesh: WorldMesh) {
  // 1463: leave soil visible by the lamp. 1449 and 1439: dense lower
  // growth on the bank with a deeper layer of crowns behind the crest.
  mesh.batch("solid", slopeFoot[2]);
  const west = frame(slopePeak[0].x, slopePeak[0].z, -0.57);
  crown(mesh, west, 0.5, 0.95, 1.5, 1.55, 1.35, 1.40, foliage[3], 0.46);
  crown(mesh, west, 0.15, 2.14, -0.65, 1.68, 1.76, 1.58, foliage[0], 1.25);
  crown(mesh, west, -1.48, 4.94, -2.57, 3.75, 2.94, 3.44, foliage[2], 0.91);
  for (let i = 0; i + 1 < slopePeak.length; i++) {
    const a = slopePeak[i], b = slopePeak[i + 1];
    const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
    for (const t of [0.19, 0.54, 0.85]) {
      const at = frame(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, yaw);
      const base = crest[i] + (crest[i + 1] - crest[i]) * t;
      const color = foliage[(i + Math.floor(t * 5)) % foliage.length];
      crown(mesh, at, 0, base + 0.52, 0, 2.15, 1.57, 1.14 + t * 0.87, color, i + t);
      if (t < 0.8) {
        crown(mesh, at, 0, base + 3.23, -2.8, 3.98, 3.12, 2.8 + t * 1.62, color, i - t);
      }
      if (i >= 2 && i <= 5) {
        crown(mesh, at, -0.32, base * 0.58, 1.74, 1.97, 1.25, 1.12 + t * 1.22, color, i + t);
        crown(mesh, at, 0.54, base * 0.31, 2.12, 1.74, 0.91, 0.8 + t, foliage[(i + 1) % 5], i - t);
      }
    }
  }
  for (const [i, [x, z, base, width]] of lowGrowth.entries()) {
    const at = frame(x, z, i * 0.46);
    mesh.batch("solid", { x, z });
    crown(mesh, at, 0, base, 0, width, width * 0.74, 0.94, foliage[i % 5], 0.29);
    if (i % 3 === 1) {
      crown(mesh, at, 0.44, base - 0.44, 0.19, width * 0.61, width * 0.53, 0.37, foliage[(i + 2) % 5], 0.61, true);
    }
  }
  for (const [i, tree] of trees.entries()) {
    const { x, z, y, height, radius, width, lean } = tree;
    const at = frame(x, z, i * 1.27);
    mesh.batch("solid", tree);
    const fork = at(lean * 0.53, y + height * 0.50, 0.19);
    const tip = at(lean, y + height * 0.89, -0.04);
    mesh.column(at(0, -0.05, 0), fork, radius, radius * 0.62, 0x675542, 5, false);
    mesh.column(fork, tip, radius * 0.62, radius * 0.14, 0x6f5c47, 4, false);
    mesh.column(fork, at(width * 0.67, y + height * 0.68, 0.44), radius * 0.49, radius * 0.18, 0x695844, 3, false);
    crown(mesh, at, width * 0.63, y + height * 0.71, 0.44, width * 0.70, width * 0.57, height * 0.20, foliage[i % 5], 0.26);
    crown(mesh, at, lean, y + height * 0.82, -0.24, width * 0.90, width * 0.75, height * 0.18, foliage[(i + 2) % 5], 0.72);
    crown(mesh, at, -width * 0.64, y + height * 0.55, -0.58, width, width * 0.92, height * 0.29, foliage[(i + 4) % 5], 0.31);
  }
}

export function drawDiningZionLandscape(mesh: WorldMesh) {
  // The soil needs granular ground detail. The greenery finish treats
  // brown facets as vertical bark, stretching the grain across the bank.
  mesh.withFinish("lawn", () => drawWoodlandBank(mesh));
  mesh.withFinish("greenery", () => drawWoodlandFoliage(mesh));
  for (let i = 0; i + 1 < diningHedge.length; i++) {
    const a = diningHedge[i], b = diningHedge[i + 1];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const at = frame((a.x + b.x) / 2, (a.z + b.z) / 2, -Math.atan2(b.z - a.z, b.x - a.x));
    mesh.batch("solid", a);
    crown(mesh, at, 0, 0.37, 0, length * 0.62, 0.53, 0.28, i % 2 ? 0x69834b : 0x718b4f, 0.31, true);
  }
  for (const shrub of topiaries) {
    const { x, z, height, width } = shrub;
    const at = frame(x, z);
    mesh.batch("solid", shrub);
    crown(mesh, at, 0, height * 0.40, 0, width, width * 0.86, height * 0.60, 0x5e753f, 0.51, true);
  }

  const light = frame(lamp.x, lamp.z, 0.57);
  mesh.batch("solid", lamp);
  mesh.column(light(0, 0.06, 0), light(0, 2.86, 0), 0.09, 0.045, 0x818884, 6, false);
  mesh.column(light(0, 2.80, 0), light(0, 3.29, 0), 0.055, 0.23, 0xdedfd4, 5, false);
  mesh.column(light(0, 3.29, 0), light(0, 3.39, 0), 0.30, 0.25, 0x636d68, 6);

  // The blue column and vertical English text are readable in 1212021439.
  mesh.batch("solid", callPost);
  mesh.box(call, 0, 0.05, 0, 0.29, 2.18, 0.18, 0x244b81);
  mesh.box(call, 0, 2.15, 0, 0.25, 0.23, 0.154, 0x4a718f);
  mesh.box(call, 0, 2.18, -0.078, 0.13, 0.14, 0.009, 0xddded0);
  mesh.box(call, 0.131, 0.51, -0.004, 0.009, 1.46, 0.134, 0xaab8c0);
  mesh.box(call, 0, 0.53, -0.092, 0.16, 0.14, 0.009, 0x943b37);
}
