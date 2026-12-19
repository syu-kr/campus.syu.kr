import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { penielEntrance, penielEntranceHeight, penielNorthApproach, penielParkingApproach } from "./penielEntrance";
import { walkingGroundHeight } from "./walkSurface";

function walk(path: readonly WorldPoint[]) {
  let position = path[0];
  for (const target of path.slice(1)) {
    position = moveOnCampus(position, target.x - position.x, target.z - position.z);
    expect(Math.hypot(position.x - target.x, position.z - target.z), JSON.stringify({ position, target })).toBeLessThan(0.05);
  }
  return position;
}

it("connects the Peniel parking crossing and northern lane to the right-hand glass door", () => {
  const { door, approach } = penielEntrance;
  const reached = walk([...penielNorthApproach, ...penielParkingApproach]);
  expect(reached).toEqual({ x: expect.closeTo(door.x), z: expect.closeTo(door.z) });
  expect(penielEntranceHeight(reached.x, reached.z)).toBeCloseTo(0.37);
  const landing = approach.at(-2)!;
  const blocked = moveOnCampus(reached, 2 * (door.x - landing.x), 2 * (door.z - landing.z));
  expect(Math.hypot(blocked.x - reached.x, blocked.z - reached.z)).toBeLessThan(0.15);
});

it("climbs the tactile sidewalk from the church forecourt to the Peniel entry without a step", () => {
  const { start, approach, door } = penielEntrance;
  const reached = walk([start, ...approach]);
  expect(reached).toEqual({ x: expect.closeTo(door.x), z: expect.closeTo(door.z) });
  expect(walkingGroundHeight(start.x, start.z)).toBeLessThan(walkingGroundHeight(door.x, door.z));
  walk([...approach].reverse());
  for (let i = 1; i < approach.length; i++) {
    const a = approach[i - 1], b = approach[i];
    let previous = walkingGroundHeight(a.x, a.z);
    for (let step = 1; step <= 18; step++) {
      const t = step / 18;
      const next = walkingGroundHeight(a.x + t * (b.x - a.x), a.z + t * (b.z - a.z));
      expect(Math.abs(next - previous)).toBeLessThan(0.07);
      expect(next).toBeGreaterThanOrEqual(previous - 0.005);
      previous = next;
    }
  }
});
