import { expect, it } from "vitest";
import { bounds, buildings, roads, walkableBoundary } from "./campusWorld";
import { createGroundMovement, distanceToEdge, insideRing } from "./groundMovement";
import { drawPlazaGrove, plazaGroveFootprints } from "./plazaGrove";
import { WorldMesh } from "./worldMesh";

it("keeps the circular inlay, service lanes and adjacent buildings clear of grove furniture", () => {
  for (const footprint of plazaGroveFootprints) {
    for (const p of footprint.points) {
      expect(Math.hypot(p.x + 80, p.z - 454)).toBeGreaterThan(9.5 + 0.35);
      expect(buildings.some(b => insideRing(p.x, p.z, b.points))).toBe(false);
      for (const road of roads) {
        const closest = Math.min(...road.points.slice(1).map((end, i) =>
          distanceToEdge(p, road.points[i], end)));
        expect(closest).toBeGreaterThan(road.width / 2);
      }
    }
  }
});

it("allows the walk from the Paul Hall side across the square and blocks a visible trunk", () => {
  const move = createGroundMovement(bounds, walkableBoundary, plazaGroveFootprints, []);
  const from = { x: -68, z: 446 }, to = { x: -89.3, z: 461.0 };
  const across = move(from, to.x - from.x, to.z - from.z);
  expect(across.x).toBeCloseTo(to.x);
  expect(across.z).toBeCloseTo(to.z);
  const hit = move({ x: -68, z: 448.7 }, 5.2, 0);
  expect(hit.x).toBeLessThan(-64);
  expect(hit.x).toBeGreaterThan(-65);
});

it("blocks entry to the west planted island and leaves the adjacent grove path clear", () => {
  const move = createGroundMovement(bounds, walkableBoundary, plazaGroveFootprints, []);
  const blocked = move({ x: -121, z: 434.1 }, 8, 0);
  const island = plazaGroveFootprints.find(({ points }) => insideRing(-114.08, 433.88, points))!;
  expect(insideRing(blocked.x, blocked.z, island.points)).toBe(false);
  expect(Math.hypot(blocked.x + 113, blocked.z - 434.1)).toBeGreaterThan(3);
  const from = { x: -108.9, z: 430 }, to = { x: -108.9, z: 440 };
  expect(move(from, 0, 10)).toEqual({ x: expect.closeTo(to.x), z: expect.closeTo(to.z) });
});

it("matches both tree seats' blocking outlines to the square and polygonal seats", () => {
  const move = createGroundMovement(bounds, walkableBoundary, plazaGroveFootprints, []);
  for (const [x, z, sides] of [[-93.2, 457.9, 8], [-96.8, 463.7, 4]]) {
    expect(plazaGroveFootprints.some(({ points }) => points.length === sides && insideRing(x, z, points) &&
      Math.max(...points.map(p => Math.hypot(p.x - x, p.z - z))) > 1.4)).toBe(true);
    expect(move({ x: x + 3, z }, -3, 0).x).toBeGreaterThan(x + 1.2);
  }
});

it("renders mature crowns on the west side, lower trees on the east side and ground shadows", () => {
  const mesh = new WorldMesh();
  drawPlazaGrove(mesh);
  const drawn = mesh.finish();
  const maxHeight = (lowX: number, highX: number) => {
    let max = 0;
    for (let i = 0; i < drawn.positions.length; i += 3) {
      const x = drawn.positions[i];
      if (x > lowX && x < highX) max = Math.max(max, drawn.positions[i + 1]);
    }
    return max;
  };
  expect(drawn.ranges.some(r => r.layer === "shadow")).toBe(true);
  expect(drawn.positions.every(Number.isFinite)).toBe(true);
  expect(maxHeight(-120, -88)).toBeGreaterThan(9);
  expect(maxHeight(-78, -62)).toBeGreaterThan(3);
  expect(maxHeight(-78, -62)).toBeLessThan(6);
});
