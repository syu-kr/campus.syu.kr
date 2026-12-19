import { frame, type WorldMesh } from "./worldMesh";
import { drawScienceSlopes } from "./scienceOneSlopes";

// Register the June 2026 roadviews 1212021130 and 1212021138 to the October
// 2025 ortho. The broad inner crowns sit behind the parking kerb, and the
// smaller outer crowns follow the foot of the fenced bank past the greenhouse.
const innerTrees = [
  { x: -52.1, z: 641.1, radius: 0.24, height: 7.1, spread: 3.95, yaw: -0.3 },
  { x: -41.2, z: 644.0, radius: 0.27, height: 7.9, spread: 4.55, yaw: 0.8 },
  { x: -29.0, z: 647.1, radius: 0.34, height: 9.0, spread: 5.15, yaw: 0.35 },
  { x: -19.7, z: 640.9, radius: 0.25, height: 7.5, spread: 4.1, yaw: 0.9 },
] as const;

const outerTrees = [
  { x: -26.6, z: 659.0, radius: 0.17, height: 6.8, spread: 3.10, yaw: 2.6 },
  { x: -18.8, z: 656.6, radius: 0.19, height: 7.5, spread: 3.45, yaw: 2.1 },
  { x: -11.7, z: 650.6, radius: 0.16, height: 6.7, spread: 2.85, yaw: 2.8 },
  { x: -5.1, z: 644.6, radius: 0.19, height: 7.2, spread: 3.30, yaw: 2.2 },
] as const;

export const scienceOneBendTrees = [...innerTrees, ...outerTrees];

export function drawScienceOneBendLandscape(mesh: WorldMesh) {
  drawScienceSlopes(mesh);
  mesh.withFinish("greenery", () => drawBendPlanting(mesh));
}

function drawBendPlanting(mesh: WorldMesh) {
  // 1212021141 / 1134. Stop where the hedge disappears behind the trees.
  mesh.batch("solid", outerTrees[0]);
  const bend = [[-30.5, 658.54], [-26.8, 658.72], [-20.38, 656.27], [-13.1, 650.36]];
  for (let j = 1; j < bend.length; j++) {
    const [x, z] = bend[j - 1], [u, v] = bend[j];
    const pieces = Math.ceil(Math.hypot(u - x, v - z) / 1.28);
    for (let k = 0; k < pieces; k++) {
      const t = (k + 0.5) / pieces, a = x + (u - x) * t, b = z + (v - z) * t;
      mesh.column([a, 0, b], [a, 0.86 + 0.05 * Math.sin(k + j), b], 0.99, 0.75,
        (j + k) % 2 ? 0x50723d : 0x648341, 7);
    }
  }
  for (const [index, tree] of scienceOneBendTrees.entries()) {
    const at = frame(tree.x, tree.z, tree.yaw);
    const { height, radius, spread } = tree;
    const inner = index < innerTrees.length;
    if (inner) {
      mesh.batch("shadow", tree);
      mesh.quad(at(-spread * 0.64, 0.054, 0), at(0.4, 0.054, spread * 0.94),
        at(spread * 0.82, 0.054, spread * 0.42), at(0.6, 0.054, -spread * 0.37), 0x324a39);
    }
    mesh.batch("solid", tree);
    const trunk = [at(radius * 0.9, 0, -radius * 0.54), at(0, 0, radius), at(-radius * 0.9, 0, -radius * 0.54)];
    const fork = at(-spread * 0.15, height * 0.72, spread * 0.10);
    // The broadleaf crowns have irregular shoulders and a rounded underside.
    const sides = 7;
    const tier = (wide: number, rise: number, skew: number) => Array.from({ length: sides }, (_, i) => {
      const angle = i * 2 * Math.PI / sides;
      const width = wide * spread * (0.92 + 0.12 * Math.sin(i * 2.3 + index));
      const y = height * (rise + 0.035 * Math.sin(i * 1.8 + index));
      return at(Math.cos(angle) * width + spread * skew, y, Math.sin(angle) * width * 0.84 + spread * 0.18);
    });
    const lower = tier(0.56, inner ? 0.53 : 0.57, 0.09);
    const crown = tier(1, 0.70, 0);
    const upper = tier(0.60, 0.89, -0.09);
    const leader = at(-spread * 0.15, height, spread * 0.08);
    const underside = at(spread * 0.10, height * (inner ? 0.48 : 0.54), spread * 0.21);
    for (let i = 0; i < trunk.length; i++) mesh.triangle(trunk[i], fork, trunk[(i + 1) % trunk.length], 0x6c604e);
    mesh.column(at(-spread * 0.08, height * 0.42, spread * 0.055), at(spread * 0.38, height * 0.64, -spread * 0.10),
      radius * 0.52, radius * 0.17, 0x746650, 3, false);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const color = inner ? (i % 2 ? 0x526d42 : 0x5d7c48) : (i % 2 ? 0x6d9755 : 0x79a05c);
      mesh.quad(lower[i], crown[i], crown[next], lower[next], color, 0.88);
      mesh.quad(crown[i], upper[i], upper[next], crown[next], color);
      mesh.triangle(upper[i], leader, upper[next], color);
      mesh.triangle(lower[next], underside, lower[i], color, 0.78);
    }
  }
}
