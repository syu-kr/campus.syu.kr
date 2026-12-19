import { frame, type WorldMesh } from "./worldMesh";

// Bases are fitted inside the raised lawn between its two lane edges. The
// three clipped shrubs next to the greenhouse entrance are drawn with the porch.
const shrubs = [
  { x: -79.65, z: 639.0, width: 1.06, depth: 0.88, height: 0.72, cone: false },
  { x: -77.5, z: 641.8, width: 1.62, depth: 1.17, height: 1.02, cone: false },
  { x: -80.40, z: 642.37, width: 0.84, depth: 0.67, height: 1.46, cone: true },
  { x: -79.32, z: 640.59, width: 0.68, depth: 0.64, height: 0.55, cone: false },
  { x: -78.23, z: 643.06, width: 1.22, depth: 0.89, height: 0.96, cone: false },
  { x: -77.46, z: 644.46, width: 1.21, depth: 1.03, height: 1.07, cone: false },
  { x: -76.54, z: 645.69, width: 1.08, depth: 0.91, height: 0.92, cone: false },
  { x: -75.72, z: 646.8, width: 1.18, depth: 0.88, height: 1.04, cone: false },
  { x: -71.92, z: 648.23, width: 0.90, depth: 0.78, height: 1.65, cone: true },
  { x: -63.2, z: 650.08, width: 0.93, depth: 0.81, height: 1.74, cone: true },
  { x: -55.8, z: 651.19, width: 1.09, depth: 0.87, height: 2.02, cone: true },
  { x: -46.35, z: 653.04, width: 0.67, depth: 0.53, height: 1.36, cone: true },
];
const lawnY = 0.13;
const sign = { x: -75.6, z: 639.81 };
const signYaw = 0.14;
const signFrame = frame(sign.x, sign.z, signYaw);
const bay = { x: -78.63, z: 618.44 }, disc = { x: -76.65, z: 630.04 };
const lawnLight = { x: -49.52, z: 652.97 };

export const practiceGreenhouseLandscapeFootprints = [
  ...[bay, disc, lawnLight].map(({ x, z }) => ({ points: [
    { x: x - 0.05, z: z - 0.05 }, { x: x - 0.05, z: z + 0.05 },
    { x: x + 0.05, z: z + 0.05 }, { x: x + 0.05, z: z - 0.05 },
  ] })),
  ...[-0.43, 0.43].map(u => ({ points: [[u - 0.05, -0.055], [u + 0.05, -0.055],
    [u + 0.05, 0.055], [u - 0.05, 0.055]].map(([a, b]) => {
    const [x, , z] = signFrame(a, 0, b);
    return { x, z };
  }) })),
  ...shrubs.map(({ x, z, width, depth }) => ({
    points: Array.from({ length: 7 }, (_, i) => {
      const a = i * 2 * Math.PI / 7;
      return { x: x + 0.88 * width * Math.cos(a), z: z + 0.88 * depth * Math.sin(a) };
    }),
  })),
];

// 1212021161 and 1153. Keep the parking sign and the red roundel
// distinct from the two-post board on the planted island.
function drawForkSigns(mesh: WorldMesh) {
  const white = 0xf8f6e9;
  for (const p of [bay, disc]) {
    mesh.batch("solid", p);
    mesh.column([p.x, 0, p.z], [p.x, 1.85, p.z], 0.055, 0.042, 0x9ea9a7, 5, false);
  }
  const red = frame(disc.x, disc.z, 0.99);
  const rim = (i: number) => red(0.365 * Math.cos(i * Math.PI / 8), 1.88 + 0.365 * Math.sin(i * Math.PI / 8), -0.058);
  for (let i = 0; i < 16; i++) mesh.triangle(red(0, 1.88, -0.058), rim(i + 1), rim(i), 0xc73331);
  mesh.quad(red(-0.28, 1.83, -0.07), red(-0.28, 1.93, -0.07), red(0.28, 1.93, -0.07), red(0.28, 1.83, -0.07), white);

  mesh.batch("solid", bay);
  const at = frame(bay.x, bay.z, 1.52);
  mesh.box(at, 0, 1.41, -0.06, 1.08, 0.73, 0.08, 0xf5f4ed);
  mesh.quad(at(-0.51, 1.45, -0.11), at(-0.51, 2.10, -0.11), at(0.51, 2.10, -0.11), at(0.51, 1.45, -0.11), 0x27669f);
  function stroke(x: number, y: number, u: number, v: number, width = 0.028) {
    const scale = width / Math.hypot(x - u, y - v), dx = (v - y) * scale, dy = (x - u) * scale;
    mesh.quad(at(x - dx, y - dy, -0.12), at(x + dx, y + dy, -0.12),
      at(u + dx, v + dy, -0.12), at(u - dx, v - dy, -0.12), white);
  }
  stroke(-0.36, 1.55, -0.36, 1.98, 0.044);
  stroke(-0.39, 1.98, -0.16, 1.98, 0.042);
  stroke(-0.16, 1.98, -0.16, 1.78, 0.04);
  stroke(-0.16, 1.78, -0.36, 1.78, 0.04);
  for (let i = 0; i < 9; i++) {
    const a = 2 + i * 0.48, b = a + 0.48;
    stroke(0.15 + Math.cos(a) * 0.14, 1.66 + Math.sin(a) * 0.14,
      0.15 + Math.cos(b) * 0.14, 1.66 + Math.sin(b) * 0.14);
  }
  stroke(0.09, 2.02, 0.09, 1.95, 0.05);
  stroke(0.09, 1.92, 0.15, 1.73);
  stroke(0.14, 1.73, 0.33, 1.73);
  stroke(0.33, 1.73, 0.40, 1.57);
}

export function drawPracticeGreenhouseLandscape(mesh: WorldMesh) {
  drawForkSigns(mesh);
  // 1212021149 / 1141. The disc lamp is on the verge before the blue post.
  mesh.batch("solid", lawnLight);
  const lamp = frame(lawnLight.x, lawnLight.z);
  mesh.box(lamp, 0, 0, 0, 0.32, 0.21, 0.32, 0xb8b5ab);
  mesh.column(lamp(0, 0.21, 0), lamp(0, 3.91, 0), 0.083, 0.059, 0x566369);
  mesh.column(lamp(0, 3.8, 0), lamp(0, 3.93, 0), 0.16, 0.34, 0xf6e7bd, 12);
  mesh.column(lamp(0, 3.93, 0), lamp(0, 4.01, 0), 0.39, 0.36, 0x515d61, 12);
  mesh.withFinish("greenery", () => drawShrubs(mesh));

  mesh.batch("solid", sign);
  for (const u of [-0.43, 0.43]) mesh.box(signFrame, u, lawnY, 0, 0.085, 1.77, 0.085, 0x999f95);
  mesh.box(signFrame, 0, lawnY + 1.33, 0, 1.28, 0.60, 0.082, 0xb2b5ad);
  for (const [left, right] of [[-0.60, -0.015], [0.015, 0.60]]) {
    mesh.quad(signFrame(left, 1.50, 0.043), signFrame(left, 2.01, 0.043),
      signFrame(right, 2.01, 0.043), signFrame(right, 1.50, 0.043), 0x405c81);
  }
}

function drawShrubs(mesh: WorldMesh) {
  for (const [index, shrub] of shrubs.entries()) {
    const { x, z, width, depth, height, cone } = shrub;
    const at = frame(x, z);
    mesh.batch("solid", shrub);
    const sides = 7;
    const profiles = cone ? [[0.035, 0.83], [0.33, 1], [0.78, 0.48]] :
      [[0.03, 0.71], [0.43, 1], [0.82, 0.82]];
    const tiers = profiles.map(([y, r]) => Array.from({ length: sides }, (_, i) => {
      const a = 2 * Math.PI * i / sides;
      return at(width * r * Math.cos(a), lawnY + height * y, depth * r * Math.sin(a));
    }));
    const top = tiers[tiers.length - 1], tip = at(0, lawnY + height, -0.04);
    const colors = cone ? [0x354e32, 0x42663a] : [0x3d5c2e, 0x587d35];
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      for (let level = 1; level < tiers.length; level++) {
        const shade = (i + index) % 2;
        mesh.quad(tiers[level - 1][i], tiers[level][i], tiers[level][j], tiers[level - 1][j],
          colors[level - 1], shade ? 1 : 0.94);
      }
      mesh.triangle(top[i], tip, top[j], cone ? 0x5d8049 : 0x789846);
    }
  }
}
