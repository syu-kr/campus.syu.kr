import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { insideRing } from "./groundMovement";
import { sayEntrance, sayEntranceFootprints, sayEntranceHeight } from "./sayEntrance";
import { pavementHeightAt } from "./walkSurface";

it("joins Samuel Hall's paved court to the photographed SAY door without crossing the building", () => {
  const { start, approach, door } = sayEntrance;
  let current = { x: start.x, z: start.z };
  for (const target of approach.slice(1)) {
    current = moveOnCampus(current, target.x - current.x, target.z - current.z);
    expect(Math.hypot(current.x - target.x, current.z - target.z), `approach to ${target.x}, ${target.z}`).toBeLessThan(0.065);
  }
  const before = approach.at(-2)!;
  const intoDoor = moveOnCampus(current, door.x - before.x, door.z - before.z);
  expect(Math.hypot(current.x - intoDoor.x, current.z - intoDoor.z)).toBeLessThan(0.12);
  expect(insideRing(current.x, current.z, sayEntranceFootprints[0].points)).toBe(false);
});

it("follows a shallow continuous rise from the open path to the outside sill", () => {
  const { approach, door } = sayEntrance;
  const from = approach.at(-2)!;
  const foot = sayEntranceHeight(from.x, from.z)!;
  const top = pavementHeightAt(door.x, door.z);
  expect(top - foot).toBeGreaterThan(0.07);
  expect(top - foot).toBeLessThan(0.15);
  let previous = foot;
  for (let i = 1; i <= 12; i++) {
    const sample = sayEntranceHeight(from.x + (door.x - from.x) * i / 12, from.z + (door.z - from.z) * i / 12)!;
    expect(sample - previous).toBeGreaterThan(0);
    expect(sample - previous).toBeLessThan(0.015);
    previous = sample;
  }
});
