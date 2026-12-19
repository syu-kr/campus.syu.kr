import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { samuelRearRamp } from "./samuelRearRamp";
import { walkingGroundHeight } from "./walkSurface";

it("walks from the roadside to the observed Samuel Hall ramp landing and back", () => {
  const { approach, landing } = samuelRearRamp;
  let position = approach[0];
  for (const goal of [...approach.slice(1), ...approach.slice(0, -1).reverse()]) {
    position = moveOnCampus(position, goal.x - position.x, goal.z - position.z);
    expect(Math.hypot(position.x - goal.x, position.z - goal.z)).toBeLessThan(0.05);
  }
  const toe = approach[4];
  const midpoint = { x: (toe.x + landing.x) / 2, z: (toe.z + landing.z) / 2 };
  const base = walkingGroundHeight(toe.x, toe.z);
  expect(walkingGroundHeight(approach[3].x, approach[3].z)).toBeCloseTo(base);
  const slope = walkingGroundHeight(midpoint.x, midpoint.z);
  const top = walkingGroundHeight(landing.x, landing.z);
  expect(base).toBeLessThan(slope);
  expect(slope).toBeLessThan(top);
  expect(top).toBeCloseTo(0.92);

  const yaw = Math.atan2(landing.x - toe.x, landing.z - toe.z);
  const edge = moveOnCampus(midpoint, 4 * Math.cos(yaw), -4 * Math.sin(yaw));
  expect(Math.hypot(edge.x - midpoint.x, edge.z - midpoint.z)).toBeLessThan(0.75);
  const end = moveOnCampus(landing, 4 * Math.sin(yaw), 4 * Math.cos(yaw));
  expect(Math.hypot(end.x - landing.x, end.z - landing.z)).toBeLessThan(0.75);
});
