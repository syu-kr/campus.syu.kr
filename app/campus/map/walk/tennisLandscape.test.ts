import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { startingView } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { studentTennisHedge } from "./tennisLandscape";

it.each([
  ["faculty south lane", startingView("facultyTennisEdge"), [
    { x: -251.8, z: 688.1 }, { x: -272.5, z: 690.1 }, { x: -282.5, z: 691.3 }, { x: -300.8, z: 690.17 },
  ]],
  ["student west lane", { x: 4.68, z: 597.58 }, [
    { x: 7.7, z: 601.2 }, { x: 8.7, z: 606.3 }, { x: 4.87, z: 618.3 }, { x: 3.5, z: 624.3 }, { x: -2.8, z: 634.4 },
  ]],
] as const)("keeps the %s clear of the confirmed exterior planting", (_, start, route) => {
  let at: { x: number; z: number } = start;
  for (const next of route) {
    at = moveOnCampus(at, next.x - at.x, next.z - at.z);
    expect(Math.hypot(at.x - next.x, at.z - next.z)).toBeLessThan(0.04);
  }
});

it("stops at the visible west screen beyond the student court bank", () => {
  const at = moveOnCampus({ x: 18, z: 611 }, 6, 0);
  expect(at.x).toBeGreaterThan(18.5);
  expect(at.x).toBeLessThan(19.9);
});

it("keeps walkers on the road side of the student hedge", () => {
  const road = { x: 7.0, z: 613.8 };
  const hedge = { x: 11.0, z: 614.4 };
  expect(insideRing(hedge.x, hedge.z, studentTennisHedge.points)).toBe(true);
  const at = moveOnCampus(road, hedge.x - road.x, hedge.z - road.z);
  expect(insideRing(at.x, at.z, studentTennisHedge.points)).toBe(false);
  expect(at.x).toBeLessThan(hedge.x - 0.5);
});
