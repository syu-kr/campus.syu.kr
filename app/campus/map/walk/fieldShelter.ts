import { frame, type WorldMesh } from "./worldMesh";

// Kakao 1212020657, 0661, 0653 (June 2026). These flared supports are on the
// field side of S7, separate from both the timber deck and the light mast.
// Span, column spacing and light height are estimates from the two directions.
const roof = { x: -5.4, z: 372.55 };
const yaw = -0.28;
const at = frame(roof.x, roof.z, yaw);
function point(u: number, v: number) {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}
const lamp = point(-11.16, 1.74);
const posts = [-3.7, 0, 3.7];
const fenceLeft = -13, fenceRight = 5.8, fenceV = 2.05;
export const fieldShelterFixtures = [
  ...posts.map(u => ({ ...point(u, 0), radius: 0.55 })),
  { ...lamp, radius: 0.16 },
];
export const fieldFenceFootprint = {
  points: [point(fenceLeft, fenceV), point(fenceRight, fenceV)],
};

export function drawFieldShelter(mesh: WorldMesh) {
  mesh.batch("solid", roof);
  const white = 0xfafbf7;
  const left = -5.55, right = 5.55, front = 3.12, rear = -3.38;
  const soffit = 4.62;
  mesh.box(at, 0, soffit, (front + rear) / 2, right - left, 0.15, front - rear, white);
  mesh.quad(at(left, soffit, rear), at(right, soffit, rear), at(right, soffit, front), at(left, soffit, front), white, 1.22);
  for (const u of posts) {
    // Square stems curve outward to meet the continuous white soffit.
    const sections = [[0, 0.42, 0.52], [2.75, 0.43, 0.55], [3.55, 0.58, 0.83],
      [4.02, 0.95, 1.46], [4.41, 1.48, 2.40], [soffit, 1.85, 3.11]];
    const loop = ([y, w, d]: number[]) => [at(u - w, y, -d), at(u + w, y, -d), at(u + w, y, d), at(u - w, y, d)];
    let low = loop(sections[0]);
    for (const section of sections.slice(1)) {
      const high = loop(section);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        mesh.quad(low[i], high[i], high[j], low[j], white, 1.14);
      }
      low = high;
    }
  }
  for (let i = 0; i <= 8; i++) {
    const u = fenceLeft + (fenceRight - fenceLeft) * i / 8;
    mesh.column(at(u, 0, fenceV), at(u, 1.96, fenceV), 0.047, 0.047, 0x628677, 4, false);
  }
  for (const y of [0.13, 1.89]) mesh.box(at, (fenceLeft + fenceRight) / 2, y, fenceV,
    fenceRight - fenceLeft, 0.05, 0.05, 0x739680);
  for (let u = fenceLeft; u < fenceRight; u += 0.23) {
    mesh.quad(at(u, 0.13, fenceV), at(u, 1.89, fenceV), at(u + 0.018, 1.89, fenceV), at(u + 0.018, 0.13, fenceV), 0x709672);
  }
  const mast = frame(lamp.x, lamp.z, yaw);
  mesh.column(mast(0, 0, 0), mast(0, 6.23, 0), 0.16, 0.092, 0x7c898d, 6);
  for (const y of [1.98, 4.12]) mesh.column(mast(0, y, 0), mast(0, y + 0.095, 0), 0.16, 0.16, 0x435562, 5);
  for (const y of [5.63, 6.09]) {
    mesh.box(mast, 0, y, 0, 1.94, 0.08, 0.08, 0x3c535c);
    for (const u of [-0.75, -0.25, 0.25, 0.75]) {
      mesh.box(mast, u, y - 0.15, -0.12, 0.41, 0.36, 0.34, 0x425463);
      mesh.quad(mast(u - 0.16, y - 0.10, -0.30), mast(u - 0.16, y + 0.17, -0.30),
        mast(u + 0.16, y + 0.17, -0.30), mast(u + 0.16, y - 0.10, -0.30), 0xece9d4);
    }
  }
}
