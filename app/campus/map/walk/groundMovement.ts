import type { WorldPoint } from "./campusWorld";

const bodyRadius = 0.35;

export function distanceToEdge(p: WorldPoint, a: WorldPoint, b: WorldPoint) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}

export function insideRing(x: number, z: number, points: readonly WorldPoint[]) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[j], b = points[i];
    if ((a.z > z) !== (b.z > z) && x < a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z)) inside = !inside;
  }
  return inside;
}

/** The camera starts outside all footprints. Substeps shorter than its radius keep it on that side of each wall. */
export function createGroundMovement(
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  boundary: readonly WorldPoint[],
  buildings: readonly { points: readonly WorldPoint[] }[],
  trees: readonly (WorldPoint & { radius: number })[],
  canStep?: (x: number, z: number, nextX: number, nextZ: number) => boolean,
) {
  const barriers = [boundary, ...buildings.map(building => building.points)].map(points => ({
    points,
    minX: Math.min(...points.map(p => p.x)) - bodyRadius,
    maxX: Math.max(...points.map(p => p.x)) + bodyRadius,
    minZ: Math.min(...points.map(p => p.z)) - bodyRadius,
    maxZ: Math.max(...points.map(p => p.z)) + bodyRadius,
  }));

  function contact(x: number, z: number) {
    for (const polygon of barriers) {
      if (x < polygon.minX || x > polygon.maxX || z < polygon.minZ || z > polygon.maxZ) continue;
      const { points } = polygon;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[j], b = points[i];
        const dx = b.x - a.x, dz = b.z - a.z;
        const length2 = dx * dx + dz * dz;
        if (!length2) continue;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length2));
        const nx = x - (a.x + t * dx), nz = z - (a.z + t * dz);
        if (nx * nx + nz * nz < bodyRadius * bodyRadius) return { x: nx, z: nz };
      }
    }
    for (const trunk of trees) {
      const dx = x - trunk.x, dz = z - trunk.z;
      const trunkClearance = bodyRadius + trunk.radius;
      if (dx * dx + dz * dz < trunkClearance * trunkClearance) return { x: dx, z: dz };
    }
    return null;
  }

  return function move(from: WorldPoint, dx: number, dz: number): WorldPoint {
    let { x, z } = from;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.22));
    for (let i = 0; i < steps; i++) {
      let sx = dx / steps, sz = dz / steps;
      for (let attempt = 0; attempt < 3; attempt++) {
        const nextX = Math.max(bounds.minX + bodyRadius, Math.min(bounds.maxX - bodyRadius, x + sx));
        const nextZ = Math.max(bounds.minZ + bodyRadius, Math.min(bounds.maxZ - bodyRadius, z + sz));
        const normal = contact(nextX, nextZ);
        if (!normal) {
          if (insideRing(nextX, nextZ, boundary) && (canStep?.(x, z, nextX, nextZ) ?? true)) {
            x = nextX;
            z = nextZ;
          }
          break;
        }
        // Keep only the component along the wall or around the trunk.
        const length2 = normal.x * normal.x + normal.z * normal.z;
        if (length2 < 1e-10) break;
        const inward = (sx * normal.x + sz * normal.z) / length2;
        if (inward >= 0) break;
        sx -= inward * normal.x;
        sz -= inward * normal.z;
      }
    }
    return { x, z };
  };
}
