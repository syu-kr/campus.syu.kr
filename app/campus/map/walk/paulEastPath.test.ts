import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { paulEastApproach, paulEastPathHeight } from "./paulEastPath";
import { terrainHeight } from "./terrain";
import { pavementHeightAt, walkingGroundHeight } from "./walkSurface";

it("keeps the planted strip separate from the two paved walks", () => {
  expect(paulEastPathHeight(3.6, 467.6)).toBeCloseTo(0.055);
  expect(paulEastPathHeight(12.3, 463.5)).toBeCloseTo(0.058);
  expect(paulEastPathHeight(16.7, 465.2)).toBe(0);
  expect(paulEastPathHeight(12, 472)).toBe(0);
  expect(paulEastPathHeight(-4.2, 473.3)).toBe(0);
});

it("connects Paul to Daniel around the parking opening", () => {
  const route = [
    { x: 3.7, z: 465.4 },
    { x: 8.9, z: 460.9 },
    { x: 12.3, z: 463.5 },
    { x: 12.2, z: 466.05 },
    { x: 15.15, z: 470.5 },
    { x: 17.8, z: 471.3 },
  ];
  let walker = route[0];
  for (let i = 1; i < route.length; i++) {
    const from = route[i - 1], to = route[i];
    for (let step = 1; step <= 10; step++) {
      const t = step / 10;
      const x = from.x + t * (to.x - from.x), z = from.z + t * (to.z - from.z);
      walker = moveOnCampus(walker, x - walker.x, z - walker.z);
      expect(walker.x).toBeCloseTo(x);
      expect(walker.z).toBeCloseTo(z);
      expect(pavementHeightAt(x, z), `walk at ${x}, ${z}`).toBeGreaterThanOrEqual(0.055);
    }
  }
});

it("lowers the east spur to the road and supports movement up to the hall", () => {
  const at = (v: number) => {
    const [x, , z] = paulEastApproach.at(0, 0, v);
    return { x, z };
  };
  const { x: roadX, z: roadZ } = at(paulEastApproach.roadRun - 0.05);
  expect(paulEastPathHeight(roadX, roadZ)).toBeCloseTo(0.023, 2);
  let walker = { x: roadX, z: roadZ };
  for (const v of [39, 26, 13, 5, 1.4]) {
    const { x, z } = at(v);
    expect(paulEastPathHeight(x, z)).toBeCloseTo(0.055);
    walker = moveOnCampus(walker, x - walker.x, z - walker.z);
    expect(walker.x).toBeCloseTo(x);
    expect(walker.z).toBeCloseTo(z);
  }
  for (const [v, height] of [[1.20, 0.17], [0.84, 0.29]]) {
    const { x, z } = at(v);
    walker = moveOnCampus(walker, x - walker.x, z - walker.z);
    expect(walker.x).toBeCloseTo(x);
    expect(walker.z).toBeCloseTo(z);
    expect(pavementHeightAt(walker.x, walker.z)).toBeCloseTo(height);
  }
  const behindDoor = at(-0.30);
  const blocked = moveOnCampus(walker, behindDoor.x - walker.x, behindDoor.z - walker.z);
  expect(blocked.x).toBeGreaterThan(at(0.34).x);
  expect(pavementHeightAt(blocked.x, blocked.z)).toBeCloseTo(0.29);
});

it("keeps the south apron connected to the east walk at walking height", () => {
  const route = [
    { x: -2.8, z: 457.97 },
    { x: -1.95, z: 458.23 },
    { x: 1.6, z: 461 },
    { x: 3.6, z: 467.6 },
    { x: 1.2, z: 474 },
    { x: -0.25, z: 481 },
  ];
  let walker = route[0];
  for (let i = 1; i < route.length; i++) {
    const from = route[i - 1], to = route[i];
    for (let step = 0; step <= 10; step++) {
      const t = step / 10;
      const x = from.x + t * (to.x - from.x), z = from.z + t * (to.z - from.z);
      walker = moveOnCampus(walker, x - walker.x, z - walker.z);
      expect(walker.x).toBeCloseTo(x);
      expect(walker.z).toBeCloseTo(z);
      expect(walkingGroundHeight(x, z) - terrainHeight(x, z)).toBeCloseTo(0.055, 3);
    }
  }
});
