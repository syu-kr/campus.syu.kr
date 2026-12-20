import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { gardenBedFootprints, gardenCenter } from "./churchPenielLandscape";
import { distanceToEdge, insideRing } from "./groundMovement";
import { outdoorPaths, outdoorSurfaceHeight } from "./walkOutdoor";

const distance = (a: WorldPoint, b: WorldPoint) => Math.hypot(a.x - b.x, a.z - b.z);
const go = (a: WorldPoint, b: WorldPoint) => moveOnCampus(a, b.x - a.x, b.z - a.z);

it("rejects all former centreline samples inside the beds from both sides", () => {
  // Retain the old survey independently of the realigned S3 and S4 paths.
  const oldPaths = [
    [[-397, 597], [-380, 599], [-370.5, 599], [-353, 607]],
    [[-374, 609], [-370.5, 599], [-365, 587]],
  ];
  const inBed = ({ x, z }: WorldPoint) => gardenBedFootprints.some(b => insideRing(x, z, b.points));
  const counts = oldPaths.map(path => {
    let count = 0;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1], dx = path[i][0] - x, dz = path[i][1] - z;
      const samples = Math.ceil(Math.hypot(dx, dz) / 0.25);
      for (let j = 0; j < samples; j++) {
        const t = (j + 0.5) / samples, target = { x: x + t * dx, z: z + t * dz };
        if (!inBed(target)) continue;
        count++;
        const scale = 4.6 / distance(gardenCenter, target);
        const apron = { x: gardenCenter.x + scale * (target.x - gardenCenter.x), z: gardenCenter.z + scale * (target.z - gardenCenter.z) };
        for (const from of [apron, gardenCenter]) expect(inBed(go(from, target))).toBe(false);
      }
    }
    return count;
  });
  // The old >50 mm scan missed seven additional S3 hits with smaller gaps.
  expect(counts).toEqual([19, 21]);
});

it("blocks all four brick beds from the inner crossing and the outer apron", () => {
  expect(gardenBedFootprints).toHaveLength(4);
  for (const { points } of gardenBedFootprints) {
    const center = {
      x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
      z: points.reduce((sum, p) => sum + p.z, 0) / points.length,
    };
    expect(insideRing(center.x, center.z, points)).toBe(true);
    const outside = { x: 2 * center.x - gardenCenter.x, z: 2 * center.z - gardenCenter.z };
    for (const start of [gardenCenter, outside]) {
      const stop = go(start, center);
      expect(distance(stop, start)).toBeGreaterThan(0.25);
      expect(insideRing(stop.x, stop.z, points)).toBe(false);
      const gap = Math.min(...points.map((p, i) => distanceToEdge(stop, p, points[(i + 1) % points.length])));
      expect(gap).toBeGreaterThanOrEqual(0.349);
      expect(gap).toBeLessThan(0.58);
    }
  }
});

it("keeps both paths open in both directions through the paved gaps and around the beds", () => {
  for (const path of [outdoorPaths.S3, outdoorPaths.S4]) {
    const route = path.points.map(([x, z]) => ({ x, z }));
    expect(route.some((p, i) => i && distanceToEdge(gardenCenter, route[i - 1], p) < 0.001)).toBe(true);
    let at = route[0];
    for (const point of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
      at = go(at, point);
      expect(distance(at, point)).toBeLessThan(0.001);
    }
  }
  expect(outdoorSurfaceHeight(gardenCenter.x, gardenCenter.z)).toBe(0.077);
  expect(outdoorSurfaceHeight(gardenCenter.x + 5.25, gardenCenter.z)).toBe(0.067);
  const circle = Array.from({ length: 25 }, (_, i) => ({
    x: gardenCenter.x + 4.6 * Math.cos(i * Math.PI / 12), z: gardenCenter.z + 4.6 * Math.sin(i * Math.PI / 12),
  }));
  let at = circle[0];
  for (const point of circle.slice(1)) {
    at = go(at, point);
    expect(distance(at, point)).toBeLessThan(0.001);
  }
});
