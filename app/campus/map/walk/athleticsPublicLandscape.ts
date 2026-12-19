import type { WorldPoint } from "./campusWorld";
import { drawShadeTree } from "./eastPlanting";
import { drawFieldShelter, fieldFenceFootprint, fieldShelterFixtures } from "./fieldShelter";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

type Tree = WorldPoint & { height: number; spread: number; lean: number; pine?: boolean };

// June 2026 1212020743/0756/0665 show high, leaning pines on the gym side
// of the parking loop and rounder crowns at the field crossing. The October
// 2025 orthophoto resolves separated planting pockets around the existing bays.
const trees: Tree[] = [
  { x: -114.2, z: 395.0, height: 11.3, spread: 4.3, lean: 1.95, pine: true },
  { x: -105.6, z: 398.3, height: 10.0, spread: 3.71, lean: 1.31, pine: true },
  { x: -97.2, z: 400.4, height: 10.8, spread: 3.55, lean: -1.70, pine: true },
  { x: -87.7, z: 383.55, height: 10.65, spread: 4.95, lean: 0.33 },
  { x: -77.5, z: 386.45, height: 9.45, spread: 4.12, lean: -0.29 },
  { x: -46.3, z: 366.75, height: 10.5, spread: 4.49, lean: 0.58 },
  { x: -39.1, z: 368.1, height: 8.9, spread: 3.42, lean: 0.54 },
  { x: -32.1, z: 369.95, height: 8.6, spread: 3.56, lean: -0.55 },
  { x: -118.4, z: 355.0, height: 11.3, spread: 4.5, lean: 1.22, pine: true },
  { x: -106.2, z: 354.3, height: 10.8, spread: 4.2, lean: -1.45, pine: true },
  { x: -101.8, z: 359.1, height: 11.1, spread: 4.4, lean: 0.88, pine: true },
  { x: -93.5, z: 357.4, height: 10.7, spread: 4.3, lean: 1.19, pine: true },
  { x: -72.8, z: 387.1, height: 9.6, spread: 4.3, lean: 0.39 },
  { x: -24.3, z: 372.72, height: 8.4, spread: 4.45, lean: -1.48 },
];
const islands: WorldPoint[][] = [
  [{ x: -91.4, z: 382.35 }, { x: -89.8, z: 380.5 }, { x: -85.3, z: 381.3 },
    { x: -84.6, z: 384.1 }, { x: -86.8, z: 386.05 }, { x: -90.35, z: 385.4 }],
  [{ x: -80.45, z: 384.0 }, { x: -75.5, z: 384.65 }, { x: -74.1, z: 386.1 },
    { x: -75.8, z: 388.6 }, { x: -79.65, z: 388.5 }, { x: -81.1, z: 386.0 }],
];

// Court-side edge only: the 1212020831/0822 reverse views show a green fence
// behind a slope with a lower layer of stone and clipped groundcover. Stop
// above the photographed stair; its landing, access and gate are unchanged.
const banks = [
  { x: 92.55, z: 390.0, rise: 0.34 }, { x: 94.15, z: 384.7, rise: 0.66 },
  { x: 96.05, z: 379.0, rise: 1.12 }, { x: 97.95, z: 373.45, rise: 1.28 },
  { x: 99.80, z: 367.9, rise: 1.34 }, { x: 101.48, z: 362.8, rise: 1.20 },
  { x: 103.1, z: 357.75, rise: 1.40 }, { x: 104.95, z: 352.35, rise: 1.29 },
  { x: 106.70, z: 347.1, rise: 0.86 }, { x: 108.2, z: 342.85, rise: 0.31 },
];
const bankNormal = { x: -0.949, z: -0.315 };
const bankPosition = (p: WorldPoint, distance: number): WorldPoint => ({ x: p.x + distance * bankNormal.x, z: p.z + distance * bankNormal.z });
const groundcover = [
  { x: 93.3, z: 385.1, radius: 0.95, y: 0.26 }, { x: 94.7, z: 381.7, radius: 1.27, y: 0.46 },
  { x: 94.5, z: 379.0, radius: 1.18, y: 0.71 }, { x: 96.5, z: 375.7, radius: 1.89, y: 0.61 },
  { x: 97.2, z: 372.4, radius: 1.57, y: 0.72 }, { x: 98.3, z: 369.12, radius: 1.30, y: 0.62 },
  { x: 98.4, z: 365.78, radius: 1.72, y: 0.89 }, { x: 99.9, z: 362.7, radius: 1.61, y: 0.82 },
  { x: 101.9, z: 358.1, radius: 1.38, y: 0.63 }, { x: 102.0, z: 355.6, radius: 1.51, y: 0.96 },
  { x: 103.9, z: 352.7, radius: 1.37, y: 0.56 }, { x: 105.1, z: 348.65, radius: 1.69, y: 0.56 },
  { x: 106.1, z: 345.7, radius: 1.27, y: 0.52 },
];
const rocks = [
  { x: 94.4, z: 382.75, radius: 0.66, height: 0.47 }, { x: 94.64, z: 381.48, radius: 0.74, height: 0.46 },
  { x: 96.4, z: 377.36, radius: 0.84, height: 0.59 }, { x: 97.46, z: 374.7, radius: 0.79, height: 0.43 },
  { x: 98.3, z: 372.46, radius: 0.72, height: 0.49 }, { x: 99.13, z: 370.70, radius: 0.95, height: 0.71 },
  { x: 100.32, z: 367.27, radius: 0.72, height: 0.45 }, { x: 102.0, z: 361.4, radius: 0.82, height: 0.64 },
  { x: 103.14, z: 357.26, radius: 0.81, height: 0.48 }, { x: 105.03, z: 351.6, radius: 0.72, height: 0.47 },
  { x: 105.89, z: 348.8, radius: 0.86, height: 0.62 }, { x: 107.0, z: 345.43, radius: 0.65, height: 0.56 },
];
// Recessed field-side panels leave the previously represented courts and access
// in place. Width and upright spacing are visually estimated from 1212020831.
const courtFence = [
  { x: 91.6, z: 379.2, y: 1.1 }, { x: 93.0, z: 375.0, y: 1.28 },
  { x: 94.2, z: 370.9, y: 1.34 }, { x: 95.55, z: 366.75, y: 1.31 },
];
// 1212020743 and 1212020673. The two open bicycle shelters sit away from
// the stair and ramp approaches. Only their posts block the walking line.
const shelters = [
  { x: -98.3, z: 355.2, yaw: -0.24, half: 2.62 },
  { x: -56.1, z: 399.24, yaw: 1.255, half: 2.07 },
].map(s => {
  const at = frame(s.x, s.z, s.yaw);
  const posts = [-1, 1].flatMap(sign => [-0.79, 0.79].map(v => {
    const [x, , z] = at(sign * (s.half - 0.2), 0, v);
    return { x, z, radius: 0.056 };
  }));
  return { ...s, at, posts };
});
const booth = { x: -110.6, z: 359.34 };
const boothFrame = frame(booth.x, booth.z, -0.216);
const boothOutline = [[-3.26, -1.46], [-3.26, 1.46], [3.26, 1.46], [3.26, -1.46]].map(([u, v]) => {
  const [x, , z] = boothFrame(u, 0, v);
  return { x, z };
});
const floodlights = [
  { x: 92.5, z: 375.6 }, { x: 98.35, z: 357.6 }, { x: 104.45, z: 339.8 },
];

export const athleticsPublicLandscapeFixtures = [
  ...fieldShelterFixtures,
  ...shelters.flatMap(s => s.posts),
  ...floodlights.map(p => ({ ...p, radius: 0.15 })),
  ...trees.map(tree => ({ x: tree.x, z: tree.z, radius: tree.height * 0.025 })),
  ...rocks.map(rock => ({ x: rock.x, z: rock.z, radius: rock.radius * 0.64 })),
];

function position(a: WorldPoint, b: WorldPoint) {
  return frame(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
}

const courtFenceFootprints = courtFence.slice(1).map((b, i) => {
  const a = courtFence[i], length = Math.hypot(b.x - a.x, b.z - a.z), at = position(a, b);
  const points = [at(-0.05, 0, 0), at(-0.05, 0, length), at(0.05, 0, length), at(0.05, 0, 0)]
    .map(([x, , z]) => ({ x, z }));
  return { points };
});
export const athleticsPublicLandscapeFootprints = [...courtFenceFootprints, { points: boothOutline }, fieldFenceFootprint];

function crown(mesh: WorldMesh, at: Frame, [x, y, z]: Vertex, radius: number, rise: number, color: number, turn: number, layered: boolean, foot?: number) {
  const sides = layered ? 5 : 6;
  const rim = (i: number): Vertex => {
    const a = turn + Math.PI * 2 * i / sides;
    return at(x + radius * Math.cos(a) * (i % 2 ? 0.79 : 1), y + rise * 0.08 * Math.sin(i * 1.9), z + radius * 0.82 * Math.sin(a));
  };
  const tip = at(x + 0.18 * radius, y + rise, z - 0.13 * radius);
  const bottom = at(x, foot ?? y - rise * 0.47, z);
  for (let i = 0; i < sides; i++) {
    mesh.triangle(rim(i), tip, rim((i + 1) % sides), color);
    if (layered) mesh.triangle(rim((i + 1) % sides), bottom, rim(i), color, 0.84);
  }
}

function drawTree(mesh: WorldMesh, tree: Tree, index: number) {
  const { x, z, height: h, spread, lean, pine } = tree;
  const at = frame(x, z, index * 0.23), radius = h * 0.025;
  const fork = at(lean * 0.57, h * 0.59, 0.18), tip = at(lean, h * 0.88, -0.28);
  const bark = pine ? 0x815b47 : 0x746951;
  mesh.batch("solid", tree);
  if (x >= -47 && z < 375) {
    drawShadeTree(mesh, frame(x, z, -0.28), h, spread * 1.26, lean);
    return;
  }
  mesh.column(at(0, 0, 0), fork, radius, radius * 0.65, bark, 5, false);
  mesh.column(fork, tip, radius * 0.65, radius * 0.19, bark, 4, false);
  const paint = pine ? [0x456844, 0x4d704b, 0x598053] : [0x456640, 0x537747, 0x688749];
  for (const [i, [dx, depth, level, scale]] of [[-0.47, 0.22, 0.74, 0.75], [0.45, -0.36, 0.79, 0.78], [0.10, 0.17, 0.88, 0.73]].entries()) {
    const center: Vertex = [lean + spread * dx, h * level, spread * depth];
    mesh.column(fork, at(...center), radius * 0.42, radius * 0.14, bark, 3, false);
    crown(mesh, at, center, spread * scale, h * (pine ? 0.105 : 0.20), paint[i], index * 0.6 + i, true);
  }
}

function lowEdges(mesh: WorldMesh, ring: WorldPoint[], height: number) {
  mesh.floor(ring, height, 0x8f985f);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    mesh.quad([a.x, 0.028, a.z], [a.x, height, a.z], [b.x, height, b.z], [b.x, 0.028, b.z], 0xa5a096);
  }
}

function plantingBank(mesh: WorldMesh) {
  const ground = ({ x, z }: WorldPoint, y: number): Vertex => [x, y, z];
  mesh.batch("solid", banks[4]);
  for (let i = 1; i < banks.length; i++) {
    const a = banks[i - 1], b = banks[i];
    mesh.quad(ground(a, 0.08), ground(bankPosition(a, 2.58), a.rise),
      ground(bankPosition(b, 2.58), b.rise), ground(b, 0.08), i % 2 ? 0x796e54 : 0x817356);
    mesh.quad(ground(bankPosition(a, 2.58), a.rise), ground(bankPosition(a, 4.6), a.rise * 0.74),
      ground(bankPosition(b, 4.6), b.rise * 0.74), ground(bankPosition(b, 2.58), b.rise), i % 2 ? 0x8a8857 : 0x857c53);
  }
  for (const [i, p] of groundcover.entries()) {
    mesh.batch("solid", p);
    crown(mesh, frame(p.x, p.z), [0, p.y, 0], p.radius, 0.37, i % 3 ? 0x657d3c : 0x829345, i * 0.45, false);
  }
  for (const [i, rock] of rocks.entries()) {
    mesh.batch("solid", rock);
    const at = frame(rock.x, rock.z, i * 0.67), r = rock.radius, y = rock.height;
    const base: Vertex[] = [at(-r, 0.06, -r * 0.51), at(r * 0.60, 0.08, -r * 0.59), at(r * 0.83, 0.16, r * 0.42), at(-r * 0.42, 0.22, r * 0.57)];
    const top: Vertex[] = [at(-r * 0.46, y * 0.84, -r * 0.26), at(r * 0.53, y, -r * 0.37),
      at(r * 0.44, y * 0.75, r * 0.35), at(-r * 0.30, y * 0.89, r * 0.34)];
    const color = i % 3 === 0 ? 0x918c7e : i % 3 === 1 ? 0x848378 : 0x9a988e;
    for (let j = 0; j < 4; j++) mesh.quad(base[j], top[j], top[(j + 1) % 4], base[(j + 1) % 4], color);
    mesh.quad(top[0], top[3], top[2], top[1], color, 1.08);
  }
}

function drawCourtFence(mesh: WorldMesh) {
  mesh.batch("solid", courtFence[0]);
  const height = 2.0, beam = 0x739c72;
  for (const { x, z, y } of courtFence) mesh.column([x, y, z], [x, y + height, z], 0.048, 0.045, 0x52895d, 4);
  for (const [i, b] of courtFence.slice(1).entries()) {
    const a = courtFence[i], run = Math.hypot(b.x - a.x, b.z - a.z), at = position(a, b);
    const y = (along: number) => a.y + (b.y - a.y) * along / run;
    const p = (along: number, above: number) => at(0, y(along) + above, along);
    for (const bar of [0.13, height - 0.08]) {
      mesh.quad(p(0, bar), p(0, bar + 0.036), p(run, bar + 0.036), p(run, bar), beam);
    }
    for (let z = 0.25; z < run - 0.08; z += 0.26) {
      mesh.quad(p(z, 0.13), p(z, height - 0.08), p(z + 0.015, height - 0.08), p(z + 0.015, 0.13), beam);
    }
  }
}

// The curved shelters already have individual vertical stands. Add their
// return rails and arched wheel guides, leaving the aisle open (B07).
function cycleStands(mesh: WorldMesh, at: Frame, half: number) {
  for (const side of [-1, 1]) {
    mesh.box(at, 0, 0.12, side * 0.52, half * 2, 0.038, 0.043, 0x455456);
  }
  for (let u = 0.32 - half; u < half; u += 0.65) {
    for (const sign of [-1, 1]) {
      const x = u + sign * 0.057;
      mesh.column(at(x, 0.085, -0.58), at(x, 0.51, -0.33), 0.021, 0.021, 0x89aaa7, 4, false);
      mesh.column(at(x, 0.51, -0.33), at(x, 0.14, 0.26), 0.021, 0.021, 0x50665f, 4, false);
    }
  }
}

function drawParkingShelters(mesh: WorldMesh) {
  mesh.batch("solid", booth);
  const at = boothFrame;
  mesh.box(at, 0, -0.58, 0, 6.52, 3.28, 2.92, 0xd1c7b9);
  mesh.box(at, 0, 0.78, 1.48, 5.69, 1.32, 0.1, 0x5a5250);
  mesh.box(at, 0, 0.75, 1.58, 5.86, 0.09, 0.38, 0x80604d);
  for (const side of [-1, 1]) {
    mesh.quad(at(-3.55, 2.56, side * 1.76), at(-3.55, 3.65, 0),
      at(3.55, 3.65, 0), at(3.55, 2.56, side * 1.76), 0x635d58);
    const u = side * 3.26;
    mesh.triangle(at(u, 2.7, -1.46), at(u, 3.65, 0), at(u, 2.7, 1.46), 0xc9c3b0);
    mesh.box(at, side * 3.07, 0, 1.48, 0.29, 2.22, 0.22, 0x923647);
  }
  mesh.quad(at(-3.33, 2.42, 1.46), at(-3.33, 2.17, 2.41), at(3.33, 2.17, 2.41), at(3.33, 2.42, 1.46), 0xb94055);
  mesh.box(at, 0, 2.03, 2.41, 6.66, 0.14, 0.06, 0x95283f);

  for (const shelter of shelters) {
    const { at, half, posts } = shelter;
    mesh.batch("solid", shelter);
    cycleStands(mesh, at, half);
    const roof = (u: number, v: number) => at(u, 2.44 - 0.33 * v * v, v);
    for (let i = 0; i < 4; i++) {
      const v = -1.08 + i * 0.54;
      mesh.quad(roof(-half, v), roof(-half, v + 0.54), roof(half, v + 0.54), roof(half, v), 0x609882);
    }
    for (const { x, z } of posts) mesh.column([x, -0.42, z], [x, 2.25, z], 0.056, 0.056, 0x95a9a1, 4);
    for (const side of [-1, 1]) mesh.box(at, 0, 2.04, side * 1.08, 2 * half, 0.07, 0.065, 0x9eb0a3);
    for (let u = 0.32 - half; u < half; u += 0.65) {
      mesh.box(at, u, -0.06, 0, 0.05, 0.38, 1.12, 0x667d74);
    }
  }
}

export function drawAthleticsPublicLandscape(mesh: WorldMesh) {
  drawParkingShelters(mesh);
  drawFieldShelter(mesh);
  // Tall court lights and the stone line at the foot of the planted slope
  // (1212020831/0822). The southern stair opening remains clear.
  for (const { x, z } of floodlights) {
    mesh.batch("solid", { x, z });
    const mast = frame(x, z, -0.285);
    mesh.column(mast(0, 0, 0), mast(0, 11.6, 0), 0.15, 0.086, 0x747f7e, 6);
    mesh.box(mast, 0, 11.4, 0, 0.14, 0.12, 2.1, 0x657476);
    for (const v of [-0.82, 0, 0.82]) {
      mesh.box(mast, -0.17, 11.34, v, 0.31, 0.49, 0.57, 0x505959);
      mesh.box(mast, -0.33, 11.39, v, 0.025, 0.39, 0.47, 0xdedecf);
    }
  }
  mesh.batch("solid", banks[4]);
  for (let i = 1; i < banks.length; i++) {
    const a = banks[i - 1], b = banks[i];
    const s = bankPosition(a, 0.22), t = bankPosition(b, 0.22);
    mesh.quad([a.x, 0, a.z], [a.x, 0.2, a.z], [b.x, 0.2, b.z], [b.x, 0, b.z], 0x9f9d8e);
    mesh.quad([a.x, 0.2, a.z], [s.x, 0.2, s.z], [t.x, 0.2, t.z], [b.x, 0.2, b.z], 0xb4ad9e);
  }
  for (const [i, tree] of trees.entries()) drawTree(mesh, tree, i);
  for (const island of islands) {
    mesh.batch("solid", island[0]);
    lowEdges(mesh, island, 0.126);
  }
  plantingBank(mesh);
  drawCourtFence(mesh);
}
