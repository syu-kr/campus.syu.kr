import { pineVergeTrunks } from "./pineVerge";
import { terrainHeight } from "./terrain";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

type Segment = { point: { x: number; z: number }; yaw: number; length: number };
type Pine = { x: number; z: number; height: number; lean: number[] };
// The hedge is backed by a second, staggered row in 1212020097.
// Keep the roots outside the footway, short of the playing-field mesh.
export const fieldEdgeTrees = [{ x: 11.45, z: 34.5 }, { x: 12.2, z: 45 }];

// Interlocking masses of leaves. The uneven rim, shaded underside, and
// sunlit tips share vertex colours to keep each cluster indexable.
const leaf = [0x395d37, 0x54813b, 0x436d3c, 0x558249, 0x294f35, 0x416c37];
const needle = [0x305441, 0x4a7555, 0x436946, 0x335c42, 0x35553b, 0x456f4c];
function foliage(mesh: WorldMesh, center: Vertex, width: number, depth: number, height: number,
  seed: number, pine = false) {
  const [x, y, z] = center;
  const palette = pine ? needle : leaf;
  const at = frame(x, z, seed * 2.399);
  const ring = palette.map((_, i) => {
    const angle = i * Math.PI / 3, r = 1 + 0.16 * Math.sin(seed + i * 2.4);
    return at(width * r * Math.cos(angle), y + height * 0.23 * Math.cos(i * 2.3 + seed),
      depth * r * Math.sin(angle));
  });
  const top = at(0.21 * width, y + height, -0.18 * depth);
  const bottom = at(-0.18 * width, y - height * 0.8, 0.13 * depth);
  const light = pine ? 0x6a9569 : [0x89aa54, 0x729349, 0x679355][seed % 3];
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    const a = palette[(i + seed) % palette.length], b = palette[(j + seed) % palette.length];
    mesh.painted(ring[i], top, ring[j], [a, light, b]);
    mesh.painted(ring[i], bottom, ring[j], [a, 0x1d382b, b]);
  }
}

// A broken grass margin under the lower rail, rising into the clipped
// shrubs by the upper bend. Sample the ground as the grade changes.
function grass(mesh: WorldMesh, segment: Segment, rail: Frame) {
  const { point, length } = segment;
  mesh.batch("solid", point);
  const base = terrainHeight(point.x, point.z);
  const count = Math.ceil(length * 1.12);
  const sample = (i: number) => {
    const d = i * length / count;
    const [x, , z] = rail(0, 0, d);
    const ground = terrainHeight(x, z) - base;
    const top = (z > 300 ? 0.43 : 0.22) + 0.067 * Math.sin(2.3 * z) + 0.07 * Math.cos(x + z);
    return {
      foot: rail(0.4 + 0.12 * Math.sin(5 * z), ground - 0.05, d),
      crest: rail(0.13, ground + top, d),
      rear: rail(-0.82, ground + 0.06, d),
      light: [0x628534, 0x779846, 0x557532, 0x8a9f47][i % 4],
    };
  };
  let a = sample(0);
  for (let i = 1; i <= count; i++) {
    const b = sample(i);
    mesh.painted(a.foot, b.foot, a.crest, [0x454524, 0x454524, a.light]);
    mesh.painted(a.crest, b.foot, b.crest, [a.light, 0x454524, b.light]);
    mesh.painted(a.rear, b.rear, a.crest, [0x314521, 0x314521, a.light]);
    mesh.painted(a.crest, b.rear, b.crest, [a.light, 0x314521, b.light]);
    const [x, y, z] = a.crest;
    const tip: Vertex = [x + 0.09 * Math.sin(z), y + 0.08 + 0.11 * Math.cos(z * 3), z + 0.24];
    mesh.painted(a.crest, b.crest, tip, [a.light, b.light, 0x99ae51]);
    a = b;
  }
}

// June 2026, 1212020111, 0132, 0183, 0203 and 0244. The dark woodland
// behind the railing has a low grassy edge and a much higher broken skyline.
// Sample inside each fence run so that the two junctions keep their openings.
function woodlandEdge(mesh: WorldMesh, segments: readonly Segment[]) {
  let seed = 0;
  for (const segment of segments) {
    const { point, yaw, length } = segment;
    const rail = frame(point.x, point.z, yaw);
    grass(mesh, segment, rail);
    const count = Math.ceil(length / 6.4);
    for (let i = 0; i < count; i++, seed++) {
      const d = (i + 0.5) * length / count;
      const [x, , z] = rail(-2.25 - 0.56 * Math.sin(seed * 4), 0, d);
      const at = frame(x, z, yaw);
      mesh.batch("solid", { x, z });
      const h = 7.6 + 1.36 * Math.sin(seed * 1.45);
      const fork = at(0.3 * Math.cos(seed), h * 0.41, 0.23);
      mesh.column(at(0, -0.4, 0), fork, 0.21, 0.13, 0x594c3b, 4, false);
      mesh.column(fork, at(1.28, h, -1.2), 0.14, 0.055, 0x574733, 3, false);
      mesh.column(fork, at(-0.52, h * 0.76, 1.44), 0.12, 0.06, 0x67553f, 3, false);
      foliage(mesh, at(-0.72, h * 0.7, 1.54), 3.4, 3.05, 2.51, seed);
      foliage(mesh, at(1.24, h, -1.24), 3.84, 3.34, 3.5, seed + 2);
      foliage(mesh, at(2.2, h * 0.73, -0.81), 2, 2.5, 1.22, seed + 3);
      foliage(mesh, at(0.3, h + 2.4, 1.45), 3.1, 3.87, 2.8, seed + 4);
      // The road-facing branch tips break up the outline above the fence.
      // Keep the undersides clear of the pavement and low-level signs.
      const tip = 0.62 * Math.sin(seed * 2.71);
      foliage(mesh, at(2.63, h * 0.66 + tip, -1.8), 1.23, 1.66, 0.92, seed + 7);
      foliage(mesh, at(1.91, h * 0.62 - tip, 1.35), 1.32, 1.75, 1.06, seed + 8);
      foliage(mesh, at(0.04, 0.72, -0.5), 1.54, 2.24, 0.94, seed + 5);

      // Anchor the back row separately so it follows the high ground west
      // of the avenue instead of sinking into the slope near the gym.
      const [u, , v] = rail(-16 - 4 * Math.sin(seed * 1.35), 0, d);
      mesh.batch("solid", { x: u, z: v });
      foliage(mesh, [u, 16.1 + 3.2 * Math.cos(seed * 2.3), v], 6.37, 6.1, 5.72, seed + 6);

      // The existing ground shadow is buried below the 15 cm raised
      // sidewalk. Let the overhanging crowns shade short stretches of it.
      if (seed % 3 !== 1) {
        mesh.batch("shadow", { x, z });
        const reach = 2.45 + 0.66 * Math.sin(seed * 3.54);
        mesh.floor(Array.from({ length: 9 }, (_, j) => {
          const angle = 2 * Math.PI * j / 9;
          const radius = 1 + 0.26 * Math.sin(j * 4.4 + seed);
          const [sx, , sz] = rail(reach + radius * 2.32 * Math.cos(angle), 0, d + radius * 3.35 * Math.sin(angle));
          return { x: sx, z: sz };
        }), 0.19, 0x223420);
      }
    }
  }
}

// 1212020089 and 0097. The tilted pines at the main sign have a clear
// lower stem, then forks with small flat sprays above the west pavement.
function pineForks(mesh: WorldMesh, trees: readonly Pine[]) {
  for (const { x, z, height, lean: [dx, dz] } of trees) {
    const h = height * 1.1;
    const at = frame(x, z);
    mesh.batch("solid", { x, z });
    const fork = at(dx * 0.43, h * 0.50, dz * 0.37);
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + z, u = Math.cos(a), v = Math.sin(a);
      const joint = at(dx * 0.57 + u, h * (0.54 + j * 0.062), dz * 0.62 + v);
      const end = at(dx + 2.95 * u, h * (0.6 + j * 0.068), dz + 3.18 * v);
      mesh.column(fork, joint, 0.1, 0.065, 0x744d36, 4, false);
      mesh.column(joint, end, 0.072, 0.03, 0x714b36, 3, false);
      foliage(mesh, end, 1.8, 1.25, 0.72, j, true);
      foliage(mesh, [end[0] + v, end[1] + 0.34, end[2] - u], 1.1, 0.96, 0.46, j + 2, true);
    }
  }
}

// 1212020103, 0111 and 0128. The field fence shows through the trunks,
// with smaller broadleaf crowns spreading over the clipped hedge.
function fieldTrees(mesh: WorldMesh) {
  const trees = [...fieldEdgeTrees, ...pineVergeTrunks.filter(t => t.z <= 117)];
  for (const [i, t] of trees.entries()) {
    const at = frame(t.x, t.z);
    mesh.batch("solid", t);
    if (i < fieldEdgeTrees.length) {
      mesh.column(at(0, -0.18, 0), at(0, 6, 0), 0.21, 0.11, 0x5a503c, 5, false);
      foliage(mesh, at(-0.3, 6.26, 0), 4.15, 3.65, 3.82, i + 1);
      foliage(mesh, at(1.8, 5.2, 0.8), 2.77, 2.78, 2.03, i + 2);
    }
    for (const side of [-1, 1]) {
      const end = at(-1.65, 5 + Math.sin(i + side), 2.75 * side);
      mesh.column(at(0, 2.65, 0), end, 0.13, 0.07, 0x60523e, 4, false);
      foliage(mesh, end, 3.05, 2.56, 1.9, i + 1 + side);
      foliage(mesh, at(-2.64, end[1] + 1, 3.4 * side), 2.65, 2.24, 1.52, i + 3 + side);
    }
  }
}

export function drawGateWoodland(mesh: WorldMesh, segments: readonly Segment[], pines: readonly Pine[]) {
  woodlandEdge(mesh, segments);
  pineForks(mesh, pines);
  fieldTrees(mesh);
}
