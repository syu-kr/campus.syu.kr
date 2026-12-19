import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { insideRing } from "./groundMovement";
import { solomonFixtureFootprints, solomonFixturePosts } from "./plazaFixtures";
import { plazaGroveFootprints } from "./plazaGrove";

it("blocks the six bollards but leaves each gap passable in both directions", () => {
  const posts = solomonFixturePosts.filter(p => p.radius === 0.084);
  const west = posts.filter(p => p.x < -100), east = posts.filter(p => p.x > -65);
  expect(west).toHaveLength(4);
  expect(east).toHaveLength(2);
  for (const row of [west, east]) {
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1], b = row[i];
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      const dx = (a.z - b.z) / 2, dz = (b.x - a.x) / 2;
      for (const side of [-1, 1]) {
        const from = { x: x - side * dx, z: z - side * dz };
        const to = moveOnCampus(from, side * 2 * dx, side * 2 * dz);
        expect(Math.hypot(to.x - x - side * dx, to.z - z - side * dz)).toBeLessThan(0.005);
      }
    }
  }
  for (const post of solomonFixturePosts) {
    const hit = moveOnCampus({ x: post.x + 0.72, z: post.z }, -0.72, 0);
    expect(hit.x - post.x).toBeGreaterThanOrEqual(post.radius + 0.35 - 1e-5);
  }
});

it("allows the approach to the bin and tree seat while keeping their footprints solid", () => {
  for (const [x, z, footprints] of [
    [-94.26, 429.65, solomonFixtureFootprints],
    [-71.72, 437.93, plazaGroveFootprints],
  ] as const) {
    const inside = (px: number, pz: number) => footprints.some(f => insideRing(px, pz, f.points));
    expect(inside(x, z)).toBe(true);
    const start = { x: x + 1.8, z };
    const hit = moveOnCampus(start, -1.8, 0);
    expect(hit.x).toBeLessThan(start.x);
    expect(inside(hit.x, hit.z)).toBe(false);
    expect(Math.hypot(hit.x - x, hit.z - z)).toBeGreaterThan(0.35);
  }
});
