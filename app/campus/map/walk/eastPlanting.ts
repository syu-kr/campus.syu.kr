import type { Frame, Vertex, WorldMesh } from "./worldMesh";

// Rounded summer foliage along the track and clipped tiers by Science III.
// Share the lighting at adjacent rim vertices for a softer underside.
export function roundedCrown(mesh: WorldMesh, at: Frame, [x, y, z]: Vertex,
  rx: number, ry: number, rz: number, phase: number, clipped = false) {
  const sides = clipped ? 6 : 8;
  const ring = (rise: number, scale: number) => Array.from({ length: sides }, (_, i) => {
    const a = phase + i * Math.PI * 2 / sides + 0.19 * rise;
    const radius = scale * (1 + 0.074 * Math.sin(i * 4.3 + phase));
    return at(x + radius * rx * Math.cos(a), y + rise * ry, z + radius * rz * Math.sin(a));
  });
  const bottom = at(x, y - ry, z), top = at(x, y + ry, z);
  const lower = ring(-0.53, 0.83), middle = ring(0, 1), upper = ring(0.65, 0.76);
  const dark = clipped ? 0x355337 : 0x2b4c32, light = clipped ? 0x799245 : 0x72984e;
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const mid = i % 3 ? 0x4a713c : 0x547643;
    mesh.painted(bottom, lower[i], lower[j], [0x29422f, dark, dark]);
    mesh.painted(lower[i], middle[i], middle[j], [dark, mid, mid]);
    mesh.painted(lower[i], middle[j], lower[j], [dark, mid, dark]);
    mesh.painted(middle[i], upper[i], upper[j], [mid, light, light]);
    mesh.painted(middle[i], upper[j], middle[j], [mid, light, mid]);
    mesh.painted(upper[i], top, upper[j], [light, 0x88a55d, light]);
  }
}

export function drawShadeTree(mesh: WorldMesh, at: Frame, height: number, spread: number, lean: number) {
  const bark = 0x70624f, r = height * 0.025, fork = at(lean * 0.4, height * 0.35, 0);
  mesh.column(at(0, 0, 0), fork, r, r * 0.67, bark, 5, false);
  for (const [offset, h, depth, radius] of [[-0.46, 0.55, 0.13, 0.76], [0.43, 0.59, -0.17, 0.82], [0, 0.78, 0.22, 0.84]]) {
    const center: Vertex = [lean + spread * offset, height * h, spread * depth];
    mesh.column(fork, at(...center), r * 0.56, r * 0.13, bark, 4, false);
    roundedCrown(mesh, at, center, radius * spread, 0.28 * height, spread * 0.79, h + lean);
  }
}
