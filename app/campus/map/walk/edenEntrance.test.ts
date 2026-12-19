import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { edenEntrance, edenRampApproach, edenSouthApproach } from "./edenEntrance";
import { pavementHeightAt } from "./walkSurface";

function walk(points: readonly WorldPoint[]) {
  let position = points[0];
  for (const target of points.slice(1)) {
    position = moveOnCampus(position, target.x - position.x, target.z - position.z);
    expect(Math.hypot(position.x - target.x, position.z - target.z), JSON.stringify({ target, position })).toBeLessThan(0.07);
  }
  return position;
}

it("walks from the roadway across the paved forecourt and up to the Eden door", () => {
  const arrived = walk(edenEntrance.approach);
  expect(pavementHeightAt(arrived.x, arrived.z)).toBeCloseTo(0.925);
  const lastWay = edenEntrance.approach.at(-2)!;
  const blocked = moveOnCampus(arrived, arrived.x - lastWay.x, arrived.z - lastWay.z);
  expect(Math.hypot(blocked.x - arrived.x, blocked.z - arrived.z)).toBeLessThan(0.25);
});

it("turns on the left ramp and joins the same upper entry without a ledge", () => {
  const arrived = walk(edenRampApproach);
  expect(arrived.x).toBeCloseTo(edenEntrance.door.x);
  expect(arrived.z).toBeCloseTo(edenEntrance.door.z);
  expect(edenRampApproach.slice(4, 10).map(({ x, z }) => pavementHeightAt(x, z)))
    .toEqual([0.055, 0.212, 0.49, 0.49, 0.748, 0.925].map(y => expect.closeTo(y, 2)));
  walk(edenRampApproach.slice().reverse());
});

it("follows the separate southern side passage and climbs to its closed door", () => {
  const arrived = walk(edenSouthApproach);
  expect(pavementHeightAt(arrived.x, arrived.z)).toBeCloseTo(0.835);
  const toe = edenSouthApproach.at(-3)!;
  const through = moveOnCampus(arrived, arrived.x - toe.x, arrived.z - toe.z);
  expect(Math.hypot(through.x - arrived.x, through.z - arrived.z)).toBeLessThan(0.18);
  walk(edenSouthApproach.slice().reverse());
});
