import { buildings, greenery, roads, trees, type WorldPoint } from "./campusWorld";
import { distanceToEdge, insideRing } from "./groundMovement";

function clearGround(p: WorldPoint) {
  return !greenery.some(a => ["water", "fountain", "parking", "emergency_parking", "pitch", "basketball"].includes(a.kind) &&
    insideRing(p.x, p.z, a.points)) &&
    !roads.some(r => r.points.some((b, i) => i > 0 && distanceToEdge(p, r.points[i - 1], b) < r.width / 2 + 0.55)) &&
    !buildings.some(b => insideRing(p.x, p.z, b.points) ||
      b.points.some((a, i) => distanceToEdge(p, a, b.points[(i + 1) % b.points.length]) < 1.25));
}

export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function plantCampus() {
  const planted: (WorldPoint & { height: number; radius: number; pine: boolean })[] = [];
  const random = seededRandom(367);
  function add(p: WorldPoint, pine: boolean, lakeside = false) {
    // Place the foreground canopy at the east bend separately, after the generated belt.
    if ((p.x > -704 && p.x < -665 && p.z > 293 && p.z < 345) ||
      Math.hypot(p.x + 769.97, p.z - 329.96) < 8) return;
    if (!clearGround(p) || planted.some(t => Math.hypot(t.x - p.x, t.z - p.z) < 3)) return;
    const height = pine ? 9.8 + random() * 5.1 : lakeside ? 9.5 + random() * 6 : 5.9 + random() * 4.6;
    planted.push({ ...p, pine, height, radius: height * (pine ? 0.022 : 0.027) });
  }
  for (const p of trees) add(p, true);
  for (const [x, z] of [[122, 582], [128, 587], [137, 590], [147, 597], [156, 603],
    [-224, 618], [-220, 648], [-221, 661], [-193, 678]]) add({ x, z }, true);
  // VR B shows mature trees on both sides of the eastern approach. Keep the trail and water clear.
  const shore = roads.find(r => r.id === 478968062);
  for (const [i, p] of (shore?.points ?? []).entries()) {
    if (p.x > -540 || !i) continue;
    const a = shore!.points[i - 1], length = Math.hypot(p.x - a.x, p.z - a.z);
    for (const side of [-1, 1]) {
      const offset = side * (4.5 + random() * 2);
      add({ x: (p.x + a.x) / 2 + offset * (p.z - a.z) / length,
        z: (p.z + a.z) / 2 - offset * (p.x - a.x) / length }, false);
    }
  }
  // The university's summer aerials show a broadleaf belt around the lake, continuing
  // up the western hillside. Individual trunks are representative, not surveyed.
  const lake = greenery.find(a => a.kind === "water");
  if (lake) {
    // The mapped lake ring is counterclockwise; its right normal points inland.
    for (const [i, a] of lake.points.entries()) {
      const b = lake.points[(i + 1) % lake.points.length];
      const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
      for (const band of [5, 13, 22]) {
        for (let along = 2 + random() * 5; along < length; along += 5.5 + random() * 3.5) {
          const inland = band + (random() - 0.5) * 4;
          add({ x: a.x + (dx * along + dz * inland) / length,
            z: a.z + (dz * along - dx * inland) / length }, false, true);
        }
      }
    }
  }
  const woods = greenery.filter(a => ["wood", "forest", "scrub"].includes(a.kind));
  for (let z = 226; z < 389; z += 11) {
    for (let x = -842; x < -777; x += 10) {
      const p = { x: x + random() * 7, z: z + random() * 8 };
      if (woods.some(a => insideRing(p.x, p.z, a.points))) add(p, false, true);
    }
  }
  // Sample the whole mapped forest even where it extends far west of the original scene.
  for (const feature of woods) {
    if (!feature.points.length) continue;
    const xs = feature.points.map(p => p.x), zs = feature.points.map(p => p.z);
    const minX = Math.min(...xs), minZ = Math.min(...zs);
    const width = Math.max(...xs) - minX, depth = Math.max(...zs) - minZ;
    for (let i = 0; i < 5000 && planted.length < 360; i++) {
      const p = { x: minX + random() * width, z: minZ + random() * depth };
      if (insideRing(p.x, p.z, feature.points)) add(p, false);
    }
  }
  // Visible crown centres along the strip between the two courts and the
  // public lane (October 2025 orthophoto, June 2026 roadside panoramas).
  for (const [x, z] of [[90.9, 394], [94.1, 382.3], [96.7, 372.6], [98.9, 364.8],
    [101, 355.5], [103.2, 348.8]]) add({ x, z }, false);
  return planted;
}

// Move the entrance-side row into the planting strip behind the green walk.
// The June views of the playing field place these trunks behind the hedge.
export const sceneTrees = plantCampus().map(tree => {
  // The first tree is behind the guide and hedge in 1212020089/0097.
  // Keep the red parking bay clear for the entire width of the board.
  if (tree.pine && tree.x > 4 && tree.z === 17.6) return { ...tree, x: 12.8, z: 26.25 };
  if (tree.pine && tree.x > 4 && tree.z > 16 && tree.z < 119) return { ...tree, x: tree.x + 2.1 };
  // 1212020111 / 0132. The mapped west pair fell inside the widened
  // outbound asphalt. Put both roots between the R34 path and its rail.
  if (tree.pine && tree.x < -7 && tree.x > -9 && tree.z >= 72 && tree.z < 83) {
    return { ...tree, x: -12.08 + (tree.z - 72) * 0.032 };
  }
  return tree;
});

// VR B1 looks between trunks on the water side of the rope. B2 and the
// 2026-08-06 drone photograph also show open water from the stone bank.
// These samples follow the eastern crown strip in the north-up orthophoto;
// individual species, trunk centres and heights are not surveyed.
export const eastShoreTrees = [
  { x: -680.2, z: 316.1, height: 8.8, radius: 0.24, pine: false },
  { x: -682.9, z: 324.2, height: 7.2, radius: 0.21, pine: false },
  { x: -686.0, z: 331.3, height: 9.1, radius: 0.25, pine: false },
];
