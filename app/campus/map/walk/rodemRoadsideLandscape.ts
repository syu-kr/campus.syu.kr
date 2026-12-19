import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// June 2026 Kakao 1212021543, 1212021602, 1212021606 and 1212021611 show
// the pines on both sides of the road. Fit their bases to the existing road
// using the October 2025 Vantor orthophoto and the grade visible in both views.
const pines = [
  { x: -466.7, z: 508.3, radius: 0.26, height: 7.6, spread: 2.03, lean: 0.44, turn: -0.32, tone: 0x45663b },
  { x: -465.65, z: 518.1, radius: 0.30, height: 9.3, spread: 2.61, lean: -0.63, turn: 0.28, tone: 0x3f5c33 },
  { x: -463.5, z: 526.6, radius: 0.24, height: 7.6, spread: 2.25, lean: 0.56, turn: 0.74, tone: 0x4b6938 },
  { x: -458.1, z: 500.2, radius: 0.33, height: 9.5, spread: 2.84, lean: -2.32, turn: -0.17, tone: 0x3d5e37 },
];
const shapedPines = [
  { x: -468.70, z: 499.6, radius: 0.13, height: 3.17, spread: 1.23, lean: 0.21, turn: 0.18, tone: 0x6a8d42 },
  { x: -466.85, z: 505.8, radius: 0.09, height: 1.33, spread: 0.70, lean: -0.19, turn: -0.43, tone: 0x426a38 },
  { x: -464.85, z: 523.0, radius: 0.10, height: 1.38, spread: 0.77, lean: 0.16, turn: 0.31, tone: 0x4b6f3a },
];

// Broken stone edging and three larger granite pieces at the south end.
const stones = [
  { x: -470.2, z: 496.8, radius: 0.62, height: 0.56 },
  { x: -469.82, z: 497.62, radius: 0.56, height: 0.65 },
  { x: -469.61, z: 498.62, radius: 0.55, height: 0.41 },
  { x: -468.25, z: 500.55, radius: 0.39, height: 0.22 },
  { x: -467.76, z: 501.43, radius: 0.34, height: 0.20 },
  { x: -467.50, z: 505.70, radius: 0.32, height: 0.19 },
  { x: -467.14, z: 506.64, radius: 0.37, height: 0.25 },
  { x: -466.30, z: 516.44, radius: 0.38, height: 0.23 },
  { x: -465.98, z: 519.6, radius: 0.37, height: 0.20 },
  { x: -465.65, z: 521.12, radius: 0.33, height: 0.19 },
];
const clippedShrubs = [
  { x: -461.5, z: 503.62, width: 0.63, depth: 0.99, height: 0.51, color: 0x7c9b43 },
  { x: -461.3, z: 505.06, width: 0.73, depth: 1.08, height: 0.64, color: 0x809d48 },
  { x: -461.1, z: 506.54, width: 0.75, depth: 1.16, height: 0.57, color: 0x749442 },
  { x: -459.9, z: 508.47, width: 0.91, depth: 1.22, height: 0.89, color: 0x526f3a },
  { x: -459.75, z: 510.55, width: 0.95, depth: 1.24, height: 1.03, color: 0x496638 },
  { x: -459.66, z: 512.59, width: 0.87, depth: 1.36, height: 0.95, color: 0x4c6b38 },
  { x: -459.9, z: 514.7, width: 0.86, depth: 1.31, height: 1.05, color: 0x4b6536 },
  { x: -459.95, z: 516.75, width: 0.97, depth: 1.19, height: 0.93, color: 0x516f37 },
];
const lamp = { x: -457.6, z: 518.8, radius: 0.075 };
const rail = { x: -469.0, z: 497.96 };

export const rodemRoadsideLandscapeFixtures = [...pines, ...shapedPines, ...stones.slice(0, 3), lamp]
  .map(({ x, z, radius }) => ({ x, z, radius }));

function crown(mesh: WorldMesh, at: Frame, x: number, y: number, z: number,
  width: number, depth: number, rise: number, underside: number, color: number, phase: number) {
  const rim = (i: number): Vertex => {
    const angle = i * Math.PI * 0.4 + phase;
    const scale = i === 1 ? 0.88 : 1;
    return at(x + Math.cos(angle) * width * scale, y - (i % 2) * rise * 0.08, z + Math.sin(angle) * depth * scale);
  };
  const peak = at(x - width * 0.15, y + rise, z + depth * 0.11);
  const low = at(x + width * 0.09, y - underside, z);
  for (let i = 0; i < 5; i++) {
    const a = rim(i), b = rim((i + 1) % 5);
    mesh.triangle(a, peak, b, color);
    if (underside > 0) mesh.triangle(a, b, low, color, 0.86);
  }
}

function drawPine(mesh: WorldMesh, tree: (typeof pines)[number], shaped: boolean) {
  const { x, z, radius, height, spread, lean, turn, tone } = tree;
  const at = frame(x, z, turn);
  const fork = at(lean * 0.49, height * 0.41, -0.12);
  const bend = at(lean * 1.07, height * 0.69, 0.15);
  const upper = at(lean + 0.16, height * 0.91, 0.22);
  mesh.batch("solid", tree);
  mesh.column(at(0, -0.07, 0), fork, radius, radius * 0.77, 0x6f5944, 5, false);
  mesh.column(fork, bend, radius * 0.77, radius * 0.45, 0x725e48, 4, false);
  mesh.column(bend, upper, radius * 0.45, radius * 0.15, 0x705842, 4, false);
  mesh.column(fork, at(lean + spread * 0.73, height * 0.65, -0.28), radius * 0.54, radius * 0.15, 0x76624c, 3, false);
  crown(mesh, at, lean + spread * 0.71, height * 0.68, -0.40, spread * 0.74, spread * 0.56,
    height * 0.12, height * 0.07, tone, 0.20);
  crown(mesh, at, lean - spread * 0.15, height * 0.89, 0.22, spread * 0.84, spread * 0.69,
    height * 0.11, height * 0.10, tone + 0x080b05, 0.41);
  if (shaped) {
    // June 2026. The clipped canopy by the west door has a low left fork.
    if (height > 2.5) {
      mesh.column(fork, at(-0.62, height * 0.72, 0.2), 0.065, 0.032, 0x635442, 4, false);
      crown(mesh, at, -0.58, height * 0.75, 0.13, 0.83, 0.73, 0.47, 0.34, 0x67853e, 0.44);
    }
    return;
  }
  crown(mesh, at, lean - spread * 0.74, height * 0.77, 0.14, spread * 0.65, spread * 0.62,
    height * 0.14, height * 0.08, tone + 0x020503, 0.35);
}

function drawRoadsideFixtures(mesh: WorldMesh) {
  // 1212021602 facing east shows the fork of two shallow lamp heads.
  const light = frame(lamp.x, lamp.z, 0.78);
  mesh.batch("solid", lamp);
  mesh.column(light(0, 0, 0), light(0, 3.35, 0), 0.075, 0.038, 0x7c8983, 5, false);
  for (const direction of [-1, 1]) {
    const offset = direction * 0.45;
    mesh.column(light(0, 3.14, 0), light(offset, 3.46, 0), 0.035, 0.030, 0x8c9590, 4, false);
    mesh.column(light(offset, 3.46, 0), light(offset, 3.54, 0), 0.090, 0.19, 0xe9e5d1, 6, false);
    mesh.column(light(offset, 3.54, 0), light(offset, 3.58, 0), 0.19, 0.17, 0x667c71, 6, true);
  }

  // The short yellow-and-black rail is above the granite bank at the bend.
  const gate = frame(rail.x, rail.z, -1.10);
  mesh.batch("solid", rail);
  mesh.box(gate, -0.60, 0, 0, 0.07, 0.49, 0.075, 0xc59c27);
  mesh.box(gate, 0.60, 0, 0, 0.07, 0.49, 0.075, 0xc59c27);
  mesh.box(gate, 0, 0.42, 0, 1.27, 0.07, 0.082, 0xe0b332);
  for (const x of [-0.37, 0.11]) {
    const left = x - 0.10, right = x + 0.10, front = -0.042, back = 0.042;
    mesh.quad(gate(left, 0.42, front), gate(left, 0.49, front),
      gate(right, 0.49, front), gate(right, 0.42, front), 0x363832);
    mesh.quad(gate(right, 0.42, back), gate(right, 0.49, back),
      gate(left, 0.49, back), gate(left, 0.42, back), 0x363832);
    mesh.quad(gate(left, 0.491, front), gate(left, 0.491, back),
      gate(right, 0.491, back), gate(right, 0.491, front), 0x363832);
  }
}

export function drawRodemRoadsideLandscape(mesh: WorldMesh) {
  const northPine = pines[2];
  mesh.batch("solid", northPine);
  for (const [r, height, color] of [[0.72, 0.11, 0xbcb8a7], [0.59, 0.115, 0x958061]]) {
    mesh.column([northPine.x, 0.035, northPine.z], [northPine.x, height, northPine.z], r, r, color, 9);
  }
  for (const pine of pines) drawPine(mesh, pine, false);
  for (const pine of shapedPines) drawPine(mesh, pine, true);
  for (const [i, stone] of stones.entries()) {
    mesh.batch("solid", stone);
    crown(mesh, frame(stone.x, stone.z), 0, stone.height * 0.43, 0, stone.radius, stone.radius * 0.76,
      stone.height * 0.57, stone.height * 0.45, i % 2 ? 0xa3a69d : 0x858b83, i * 0.56);
  }
  for (const { x, z, width, depth, height, color } of clippedShrubs) {
    mesh.batch("solid", { x, z });
    crown(mesh, frame(x, z), 0, height * 0.61, 0, width, depth, height * 0.39, height * 0.63, color, 0.29);
  }
  drawRoadsideFixtures(mesh);
}
