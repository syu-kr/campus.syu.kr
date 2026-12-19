import type { WorldPoint } from "./campusWorld";

const patterns = {
  asphalt: 1, concrete: 2, brick: 3, slab: 4, tactileDots: 5, tactileBars: 6,
  radialBrick: 7, gravel: 8, squareBlock: 9, interlockingBlock: 10,
} as const;

export type Paving = { pattern: number; frame: readonly [number, number, number, number] };

export function pavingAlong(kind: keyof typeof patterns, origin: WorldPoint, end?: WorldPoint): Paving {
  const dx = end ? end.x - origin.x : 0, dz = end ? end.z - origin.z : 1;
  const length = Math.hypot(dx, dz);
  return { pattern: patterns[kind], frame: [origin.x, origin.z, length ? dz / length : 1, length ? -dx / length : 0] };
}
