import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { counselingEntrance, counselingRampApproach } from "./counselingEntrance";
import { pavementHeightAt } from "./walkSurface";

function walk(path: readonly WorldPoint[]) {
  let position = path[0];
  for (const target of path.slice(1)) {
    position = moveOnCampus(position, target.x - position.x, target.z - position.z);
    expect(Math.hypot(target.x - position.x, target.z - position.z), JSON.stringify({ target, position })).toBeLessThan(0.04);
  }
  return position;
}

it("reaches the counseling threshold from the alley by the main steps or side ramp", () => {
  const { start, door, approach } = counselingEntrance;
  for (const path of [approach, counselingRampApproach]) {
    const arrived = walk(path);
    expect(pavementHeightAt(arrived.x, arrived.z)).toBeCloseTo(0.798);
    expect(arrived).toEqual({ x: expect.closeTo(door.x), z: expect.closeTo(door.z) });
    const returned = walk(path.slice().reverse());
    expect(returned).toEqual({ x: expect.closeTo(start.x), z: expect.closeTo(start.z) });
  }
  const rampMid = counselingRampApproach[4];
  expect(pavementHeightAt(rampMid.x, rampMid.z)).toBeGreaterThan(0.26);
  expect(pavementHeightAt(rampMid.x, rampMid.z)).toBeLessThan(0.45);
  const blocked = moveOnCampus(door, -1, 1.30);
  expect(Math.hypot(blocked.x - door.x, blocked.z - door.z)).toBeLessThan(0.28);
});
