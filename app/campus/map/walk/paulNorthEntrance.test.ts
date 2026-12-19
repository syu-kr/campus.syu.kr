import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { paulNorthEastRampApproach, paulNorthEntrance, paulNorthFrame, paulNorthRampApproach } from "./paulNorthEntrance";
import { pavementHeightAt } from "./walkSurface";

function walk(path: readonly WorldPoint[]) {
  let position = path[0];
  for (const target of path.slice(1)) {
    position = moveOnCampus(position, target.x - position.x, target.z - position.z);
    expect(Math.hypot(target.x - position.x, target.z - position.z), JSON.stringify({ target, position })).toBeLessThan(0.05);
  }
  return position;
}

it("separates the clipped east shrub and library tree from the north crossing and ramp", () => {
  function point(u: number, v: number) {
    const [x, , z] = paulNorthFrame(u, 0, v);
    return { x, z };
  }
  const side = [point(-12, -9.29), point(-4, -9.29)];
  const path = [...side, ...paulNorthEastRampApproach.slice(1)];
  walk(path);
  walk(path.slice().reverse());
  // Approach across the planting beds, away from rails and the low hedge.
  // A tree at the old position would stop us before we reached the shrub.
  for (const [u, v, clearance] of [[-6.7, -5.92, 1.06], [-8.78, -17.75, 0.56]]) {
    const start = point(-12, v), centre = point(u, v);
    const stopped = moveOnCampus(start, centre.x - start.x, centre.z - start.z);
    const gap = Math.hypot(stopped.x - centre.x, stopped.z - centre.z);
    expect(gap).toBeGreaterThanOrEqual(clearance - 1e-6);
    expect(gap).toBeLessThan(clearance + 0.23);
  }
});

it("connects the north steps and both ramps to the same raised Paul Hall door", () => {
  const { start, door, approach } = paulNorthEntrance;
  for (const path of [approach, paulNorthRampApproach, paulNorthEastRampApproach]) {
    const reached = walk(path);
    expect(reached).toEqual({ x: expect.closeTo(door.x), z: expect.closeTo(door.z) });
    expect(pavementHeightAt(reached.x, reached.z)).toBeCloseTo(0.493);
    const back = walk(path.slice().reverse());
    expect(back).toEqual({ x: expect.closeTo(start.x), z: expect.closeTo(start.z) });
  }
  const rampMid = paulNorthRampApproach[4];
  expect(pavementHeightAt(rampMid.x, rampMid.z)).toBeGreaterThan(0.30);
  expect(pavementHeightAt(rampMid.x, rampMid.z)).toBeLessThan(0.38);
  const eastMid = paulNorthEastRampApproach[2];
  expect(pavementHeightAt(eastMid.x, eastMid.z)).toBeCloseTo(0.303, 2);
  const blocked = moveOnCampus(door, 2 * Math.sin(start.yaw), 2 * Math.cos(start.yaw));
  expect(Math.hypot(blocked.x - door.x, blocked.z - door.z)).toBeLessThan(0.34);
});
