import type { Frame, Vertex, WorldMesh } from "./worldMesh";

// June 2026 Kakao shows two separate beds at the south face of the east wing.
// Keep the recessed opening between them clear. The bounds and plant sizes
// are estimates from the facade bays and the registered 2025 orthophoto.
const wingBeds = [[0.55, 5.88], [8.18, 13.73]] as const;
const wingFront = -3.18, wingBack = -0.18;

function bedOutline(left: number, right: number, front: number, back: number) {
  return [[left + 0.34, front], [right - 0.34, front], [right, front + 0.30],
    [right, back], [left, back], [left, front + 0.30]];
}

export function scienceOneWingBedFootprints(at: Frame) {
  return wingBeds.map(([left, right]) => ({
    points: bedOutline(left, right, wingFront, wingBack).map(([u, v]) => {
      const [x, , z] = at(u, 0, v);
      return { x, z };
    }),
  }));
}

function clippedBelt(mesh: WorldMesh, at: Frame, x: number, z: number, span: number, depth: number,
  y: number, height: number, color: number, slope = 0) {
  const lower = bedOutline(-span / 2, span / 2, -depth / 2, depth / 2);
  const p = (u: number, v: number, level: number, inset: number) =>
    at(x + u * inset, level, z + v * inset + u * slope);
  const top = lower.map(([u, v]) => p(u, v, y + height, 0.92));
  for (const [index, [u, v]] of lower.entries()) {
    const next = (index + 1) % lower.length;
    const [nextU, nextV] = lower[next];
    mesh.quad(p(u, v, y, 1), top[index], top[next], p(nextU, nextV, y, 1), color, 0.90);
  }
  for (let index = 1; index < top.length - 1; index++)
    mesh.triangle(top[0], top[index + 1], top[index], color);
}

// A thin, rounded pad keeps the individual shelves in silhouette when the
// trees are seen from either approach. Broader ellipses form the garden trees.
function crown(mesh: WorldMesh, at: Frame, center: Vertex, width: number, depth: number,
  below: number, above: number, color: number, phase: number, sides: number) {
  const [u, y, v] = center;
  const rim = Array.from({ length: sides }, (_, i) => {
    const angle = i * Math.PI * 2 / sides + phase;
    const edge = 0.96 + 0.12 * Math.sin(i * 2.24 + phase);
    return at(u + Math.cos(angle) * width * edge, y + above * 0.13 * Math.sin(i * 1.9),
      v + Math.sin(angle) * depth * edge);
  });
  const top = at(u - width * 0.08, y + above, v + depth * 0.11);
  const bottom = at(u + width * 0.09, y - below, v);
  for (const [i, p] of rim.entries()) {
    const next = rim[(i + 1) % sides];
    mesh.triangle(top, next, p, color, i % 2 ? 0.95 : 1);
    mesh.triangle(bottom, p, next, color, 0.84);
  }
}

function topiary(mesh: WorldMesh, at: Frame, u: number, v: number, y: number, spread: number, height: number, skew: number) {
  mesh.column(at(u, y, v), at(u + skew * spread * 0.15, y + height * 0.88, v + spread * 0.12),
    spread * 0.134, spread * 0.046, 0x716650, 3, false);
  crown(mesh, at, [u - skew * spread * 0.24, y + height * 0.37, v], spread, spread * 0.73,
    height * 0.12, height * 0.16, 0x4e843a, 0.22, 6);
  crown(mesh, at, [u + skew * spread * 0.30, y + height * 0.64, v + spread * 0.08], spread * 0.82, spread * 0.65,
    height * 0.12, height * 0.13, 0x598f3d, 0.57, 5);
  crown(mesh, at, [u + skew * spread * 0.12, y + height * 0.87, v + spread * 0.16], spread * 0.56, spread * 0.53,
    height * 0.085, height * 0.13, 0x679a42, 0.21, 5);
}

function gardenTree(mesh: WorldMesh, at: Frame, u: number, v: number, spread: number, height: number, lean: number) {
  const ground = at(u, 0.64, v), fork = at(u + lean * 0.16, 0.64 + height * 0.26, v + 0.11);
  mesh.column(ground, fork, 0.19, 0.14, 0x685744, 4, false);
  for (const [side, crownColor] of [[-1, 0x648a48], [1, 0x71974d]] as const) {
    const x = u + side * spread * 0.48 + lean * 0.21, z = v + side * 0.31;
    const level = 0.64 + height * (side === 1 ? 0.77 : 0.70);
    mesh.column(fork, at(x, level, z), 0.13, 0.034, 0x6f604a, 3, false);
    crown(mesh, at, [x, level, z], spread * (side === 1 ? 0.80 : 0.93), spread * 0.73,
      height * 0.12, height * 0.23, crownColor, side * 0.61, 7);
  }
}

export function drawScienceOneCourtyardLandscape(mesh: WorldMesh, court: Frame, wing: Frame) {
  // The University VR and winter frontage show a clipped outer belt, taller
  // shrubs one level back, and two forked trees behind them on the stair-right bed.
  clippedBelt(mesh, court, 23.10, -12.74, 8.55, 0.70, 0.08, 0.48, 0x5f923d, -0.46);
  clippedBelt(mesh, court, 23.24, -11.79, 8.15, 1.37, 0.46, 0.63, 0x83a143, -0.45);
  topiary(mesh, court, 0.22, -9.62, 0.39, 1.05, 2.75, -1);
  topiary(mesh, court, 20.19, -10.43, 0.64, 0.94, 2.72, 1);
  topiary(mesh, court, 24.13, -12.18, 0.64, 0.66, 1.63, -1);
  gardenTree(mesh, court, 21.76, -9.43, 1.89, 4.63, -1);
  gardenTree(mesh, court, 25.72, -10.65, 2.15, 5.65, 1);

  const wingFootprints = scienceOneWingBedFootprints(wing);
  for (const [i, [left, right]] of wingBeds.entries()) {
    const center = (left + right) / 2;
    mesh.floor(wingFootprints[i].points, 0.13, 0x7c8b48);
    // The hedge follows the low curb, with the topiary set behind its shoulder.
    clippedBelt(mesh, wing, center, -2.56, right - left - 0.39, 1.02, 0.10, 0.56,
      i ? 0x6d973b : 0x76a13c);
    topiary(mesh, wing, i ? 10.88 : 2.91, -1.24, 0.13, i ? 1.11 : 1.18, i ? 3.16 : 3.41, i ? 1 : -1);
  }
}
