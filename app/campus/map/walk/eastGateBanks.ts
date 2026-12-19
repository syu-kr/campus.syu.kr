import { roundedCrown } from "./eastPlanting";
import { drawPlazaTree } from "./plazaGrove";
import { speedPostSite } from "./eastGateFrontage";
import { eastGateRoadFrame } from "./eastGate";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// The June 2026 westward street views show irregular retaining stones on both
// sides. Stations run inward from the pillars. Dimensions are photo estimates.
type Bank = { side: number; edge: number; from: number; to: number; width: number; rise: number };
const banks: Bank[] = [
  { side: -1, edge: 7.45, from: 2.8, to: 24, width: 4.1, rise: 2.45 },
  { side: 1, edge: 8.15, from: 6.8, to: 30.5, width: 3.7, rise: 1.15 },
];
const at = eastGateRoadFrame;
const leaves = [0x687e48, 0x688649, 0x527247, 0x718b4d];
function point(bank: Bank, offset: number, y: number, station: number): Vertex {
  return at(bank.side * (bank.edge + offset), y, station);
}
export const eastGateBankFootprints = banks.map(b => ({
  points: [[0, b.from], [0, b.to], [b.width, b.to], [b.width, b.from]].map(([offset, station]) => {
    const [x, , z] = point(b, offset, 0, station);
    return { x, z };
  }),
}));

// The taller pines behind the guardhouse already belong to the campus tree
// layer. These are the trunks in pavement cutouts, leaving room to pass behind.
const pineSites = [
  [-3.7, -10, 6.7], [3.99, -3.94, 6.4], [-4.02, 7.6, 7.2], [4.26, 9.7, 6.8],
  [-4.9, 17.2, 6.6], [-4.85, 29.3, 6.3],
] as const;
export const eastGateStreetTrees = pineSites.map(([offset, station, height]) => {
  const [x, , z] = at(offset, 0, station);
  return { x, z, height, radius: height * 0.024, pine: true };
});

// Keep the extra pines outside the seeded campus tree sequence.
const gatePines = [[-4.08, -4.22, 6.76], [4.17, -10.92, 6.35]] as const;
const approachPines = [
  ...gatePines, [-3.56, -18.74, 7.9], [4.45, -17.45, 7.1], [-3.16, -27.4, 7.15], [5.02, -26.8, 6.74],
  [5.49, -34.3, 7.1], [-1.76, -42.1, 7.8], [6.66, -42.6, 6.4],
].map(([u, v, height]) => {
  const [x, , z] = at(u, 0, v);
  return { x, z, height, radius: height * 0.027, yaw: u, lean: 0.64, pine: true, color: 0x4e7049 };
});

// Draw a low irregular crown. The same rings describe the exposed boulders
// and the clipped evergreen shrubs, with different proportions and finishes.
function crown(mesh: WorldMesh, anchor: Frame, along: number, outward: number, base: number,
  length: number, width: number, rise: number, color: number, phase: number, stone = false) {
  const bottom: Vertex[] = [], shoulder: Vertex[] = [];
  const sides = 5;
  for (let i = 0; i < sides; i++) {
    const angle = phase + 2 * i * Math.PI / sides;
    const size = 0.93 + 0.09 * Math.sin(phase + i * 3.7);
    const x = width * size * Math.cos(angle), z = length * size * Math.sin(angle);
    bottom.push(anchor(outward + x, base, along + z));
    shoulder.push(anchor(outward + x * 0.85 + width * 0.07, base + rise * (0.7 + 0.1 * Math.sin(i + phase)),
      along + z * 0.88));
  }
  // Shade the plant as a whole so adjacent faces share the same packed
  // vertices. Only the irregular exposed rock needs a hard edge per face.
  const value = (f: number) => (Math.round((color >> 16) * f) << 16)
    | (Math.round(((color >> 8) & 255) * f) << 8) | Math.round((color & 255) * f);
  const shade = value(0.59);
  const rim = shoulder.map((_, i) => value(0.81 + 0.09 * Math.cos(phase + i * 2 * Math.PI / sides)));
  const top = anchor(outward - width * 0.16, base + rise, along + length * 0.13);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    if (stone) {
      mesh.quad(bottom[i], shoulder[i], shoulder[j], bottom[j], color);
      mesh.triangle(shoulder[i], top, shoulder[j], color);
    } else {
      mesh.painted(bottom[i], shoulder[i], shoulder[j], [shade, rim[i], rim[j]]);
      mesh.painted(bottom[i], shoulder[j], bottom[j], [shade, rim[j], shade]);
      mesh.painted(shoulder[i], top, shoulder[j], [rim[i], color, rim[j]]);
    }
  }
}

// June 2026, 1212020996 → 0979 → 0972 → 0968. Crown envelopes, not a
// surveyed tree count. Keep the lower stems on the banks or behind the racks.
const woodland = [
  [-11.3, -38, 11, 5.6], [-11, -32, 13, 5.7], [-11.8, -26, 12, 5.4],
  [-11.2, -1, 12, 5.3], [-10.2, 5, 13.4, 6.1], [-11.1, 12, 14.8, 6.4],
  [-10.7, 18.8, 13.2, 6.1], [-11.5, 24, 12.8, 5.7], [-11.7, 30, 10.9, 5.4],
  [-11.2, 37, 12.8, 6.3], [-10.7, 43, 13, 6.1],
  [12.5, -1, 11.6, 5.2], [10.6, 5.3, 11.5, 5.3], [11.7, 11.8, 9.6, 5.2],
] as const;

const [poleX, , poleZ] = at(speedPostSite.u, 0, speedPostSite.v);
export const approachFixtures = [...approachPines, { x: poleX, z: poleZ, radius: 0.18 },
  ...woodland.map(([u, v]) => {
    const [x, , z] = at(u, 0, v);
    return { x, z, radius: 0.32 };
  })];

function drawWoodland(mesh: WorldMesh) {
  for (const [i, [u, v, height, radius]] of woodland.entries()) {
    const [x, , z] = at(u, 0, v);
    mesh.batch("shadow", { x, z });
    const center = at(u * 0.64, 0.089, v + 1.2);
    const rim = (j: number) => {
      const theta = j * Math.PI / 5, r = radius * (1 + 0.13 * Math.sin(j * 1.7 + i));
      return at(u * 0.64 + r * Math.cos(theta), 0.089, v + 1.2 + r * Math.sin(theta));
    };
    for (let j = 0; j < 10; j++) mesh.triangle(center, rim(j + 1), rim(j), 0x354837);
    mesh.batch("solid", { x, z });
    const bend = Math.sin(v) * 0.55, fork = at(u + bend, 3.65, v);
    mesh.column(at(u, 0, v), fork, 0.32, 0.24, 0x675443, 5, false);
    for (const side of [-1, 1]) {
      const spread = side * radius * 0.4;
      const center: Vertex = [u + spread, height * (0.52 + 0.06 * side), v + spread * 0.53];
      mesh.column(fork, at(...center), 0.17, 0.085, 0x685745, 4, false);
      roundedCrown(mesh, at, center, radius * 0.78, height * 0.29, radius * 0.76, i + side);
    }
    roundedCrown(mesh, at, [u + bend, height * 0.75, v], radius * 0.82, height * 0.26, radius * 0.79, v);
    if (v < 24) roundedCrown(mesh, at, [u, 2.35, v], 3.3, 2.18, 4.2, i);
  }

  // Hedge between the stone bank and the shelter. Stop behind the posts.
  for (let i = 0; i < 10; i++) {
    const v = 24.4 + i * 2.31;
    roundedCrown(mesh, at, [-10.94, 1.32, v], 1.75, 1.64, 1.76, i);
  }
  // The low mound on the right breaks at the masonry stairs opposite the
  // bicycle shelter. Keep sightlines to the brick building above the hedge.
  for (let i = 0; i < 6; i++) {
    const v = 14.4 + 2.26 * i;
    roundedCrown(mesh, at, [10.42, 1.65 + 0.17 * Math.cos(i), v], 1.63, 1.18, 1.88, i, true);
    roundedCrown(mesh, at, [9.14, 0.74, v - 0.38], 0.85, 0.73, 1.19, i + 1, true);
  }
  // Broad hedge with a cut bank beneath it, not a second retaining wall.
  for (let i = 0; i < 11; i++) {
    const v = 2.6 + i * 2.08;
    roundedCrown(mesh, at, [-9.53, 2.16 + 0.27 * Math.sin(i), v], 1.6, 0.98, 1.86, i, true);
  }
  for (const { x, z, height } of eastGateStreetTrees) {
    roundedCrown(mesh, frame(x, z), [0, height * 0.61, 0], 1.84, 1.42, 2.07, x);
  }
}

function drawBankSteps(mesh: WorldMesh) {
  // Seen across the island at 1212020972. The landing beyond the treads is
  // obscured. Preserve the existing non-walkable garden boundary behind them.
  mesh.box(at, 11.15, 0.01, 28.82, 1.32, 1.12, 2.92, 0xb8ac92);
  mesh.box(at, 7.8, 0.04, 28.82, 0.7, 0.13, 2.92, 0xb8ac92);
  for (let i = 0; i < 6; i++) {
    const u = 8.15 + i * 0.39, y = 0.17 + i * 0.16;
    mesh.quad(at(u, y, 27.36), at(u, y + 0.16, 27.36), at(u, y + 0.16, 30.28), at(u, y, 30.28), 0xa69170);
    mesh.quad(at(u, y + 0.16, 27.36), at(u, y + 0.16, 30.28),
      at(u + 0.39, y + 0.16, 30.28), at(u + 0.39, y + 0.16, 27.36), 0xb5aa90);
    for (const v of [27.36, 30.28]) mesh.quad(at(u, 0, v), at(u, y + 0.16, v),
      at(u + 0.39, y + 0.16, v), at(u + 0.39, 0, v), 0x998b75);
  }
}

function drawApproachPlanting(mesh: WorldMesh) {
  for (const tree of approachPines) drawPlazaTree(mesh, tree);
  // The street cameras outside the gate look into dense mixed growth.
  // Keep the low bright hedge on the right and the taller canopy on the left.
  for (const side of [-1, 1]) {
    const [x, , z] = at(side * 9, 0, -12);
    mesh.batch("solid", { x, z });
    const outer = side * 11.6, inner = side * 7.49;
    mesh.quad(at(inner, 0.05, -24.8), at(inner, 0.05, -2.12), at(outer, 1.12, -2.12),
      at(outer, 1.12, -24.8), side > 0 ? 0x728849 : 0x675d45);
    for (let i = 0; i < 9; i++) {
      const v = side > 0 ? -20.62 + i * 2.33 : -24.3 + i * 2.76;
      const height = 2.4 + 0.7 * Math.sin(i * 3.74);
      crown(mesh, at, v, side * 9.35, 0, 2.48, 1.72, height, side > 0 ? leaves[i % 4] : 0x485e37, i);
      for (let j = 0; j < 3; j++) {
        crown(mesh, at, v + (j - 1) * 0.98, side * 8.47, 0.36, 1.14, 0.97, height * (0.49 + 0.13 * j),
          side > 0 ? [0x92a949, 0x78993c, 0x87a342][j] : [0x496a36, 0x55763b, 0x5c7845][j], i + j * 3.26);
      }
      const u = side * (12 + i % 3);
      const y = 5.4 + 1.6 * Math.sin(i * 4.5) + (side < 0 ? 2.4 : 0);
      mesh.column(at(u, 0, v), at(u - 0.4, y, v), 0.29, 0.12, 0x625142, 5, false);
      crown(mesh, at, v, u, y * 0.47, 4.45, 4.1, y * 0.72, [0x426443, 0x365937, 0x517346][i % 3], i * 0.68);
      crown(mesh, at, v + 1.27, u - side * 1.75, y * 0.69, 3.48, 3, y * 0.66,
        [0x578243, 0x618348, 0x466c39][i % 3], i * 0.51);
    }
  }
}

export function drawEastGateBanks(mesh: WorldMesh) {
  mesh.withFinish("greenery", () => {
    drawApproachPlanting(mesh);
    drawWoodland(mesh);
  });
  // The original pit on the plaza tree is below the raised paving.
  // Clip the soil patch at the curb, especially on the guardhouse side.
  mesh.batch("solid", eastGateStreetTrees[0]);
  for (const [u, v] of [...pineSites, ...gatePines]) {
    const inward = u - Math.sign(u) * Math.min(0.31, Math.abs(u) - 3.59), outward = u + Math.sign(u) * 0.52;
    const p = (offset: number, depth: number) => at(offset, 0.174, v + depth);
    mesh.quad(p(inward, -0.56), p(inward, 0.56), p(outward, 0.56), p(outward, -0.56), 0x706049);
  }
  const stone = [0x8b897b, 0x77796e, 0x999787, 0x797770, 0x89857d];
  for (const bank of banks) {
    const [cx, , cz] = point(bank, 0, 0, (bank.from + bank.to) / 2);
    mesh.batch("solid", { x: cx, z: cz });
    if (bank.side > 0) drawBankSteps(mesh);
    const height = (v: number) => bank.rise * Math.max(0, Math.min(1, (v - bank.from) / 3.5, (bank.to - v) / 3.5));
    const anchors = [bank.from, bank.from + 3.5, bank.to - 3.5];
    if (bank.side < 0) anchors.push(bank.to);
    for (let i = 1; i < anchors.length; i++) {
      const a = anchors[i - 1], b = anchors[i];
      const A = point(bank, bank.width, 0.04 + height(a), a), B = point(bank, bank.width, 0.04 + height(b), b);
      const C = point(bank, 0.1, 0.09, b), D = point(bank, 0.1, 0.09, a);
      if (bank.side > 0) mesh.quad(D, C, B, A, 0x888469);
      else mesh.quad(A, B, C, D, 0x8d856d);
      mesh.quad(A, B, point(bank, bank.width, 0, b), point(bank, bank.width, 0, a), 0x827b61);
    }
    const bankEdge = bank.side * bank.edge;
    const bankFrame: Frame = (out, y, forward) => at(bankEdge + out, y, forward);
    for (let i = 0, station = bank.from + 0.9; station < bank.to - 0.4; i++) {
      if (bank.side > 0 && station > 26.45) break;
      const length = 0.87 + 0.21 * Math.cos(i * 2.6);
      const rise = height(station);
      crown(mesh, bankFrame, station, bank.side * 0.85, 0.05, length, 0.81, 0.28 + rise * 0.51,
        stone[i % stone.length], i * 0.71, true);
      crown(mesh, bankFrame, station - 0.12, bank.side * 1.87, rise * 0.28, length, 0.93, 0.18 + rise * 0.51,
        stone[(i + 2) % stone.length], i + 0.4, true);
      crown(mesh, bankFrame, station, bank.side * 2.63, rise * 0.70, length + 0.25, 1.03, 0.43 + rise * 0.21,
        leaves[i % leaves.length], i + 0.2);
      if (rise > 0.7) {
        crown(mesh, bankFrame, station + 0.59, bank.side * 2.08, rise * 0.58, length * 0.94, 0.79,
          0.61 + 0.13 * Math.sin(station), leaves[(i + 2) % leaves.length], i - 0.32);
      }
      station += length * 1.88;
    }
  }
}
