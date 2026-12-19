import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { internationalEntrance, internationalEntranceHeight } from "./internationalEntrance";
import { pavementHeightAt } from "./walkSurface";

const { start, approach, door } = internationalEntrance;
const forward = { x: Math.sin(start.yaw), z: Math.cos(start.yaw) };

it("connects the auditorium-side road to the signed door and stops at the glass", () => {
  let current = start;
  for (const next of approach.slice(1)) {
    const moved = moveOnCampus(current, next.x - current.x, next.z - current.z);
    expect(Math.hypot(next.x - moved.x, next.z - moved.z)).toBeLessThan(0.04);
    current = { ...current, ...moved };
  }
  const stopped = moveOnCampus(door, 3 * forward.x, 3 * forward.z);
  expect(Math.hypot(stopped.x - door.x, stopped.z - door.z)).toBeLessThan(0.1);
});

it("walks up the brick ramp, turns at the frontage and climbs four distinct steps", () => {
  const [, foot, head, turn] = approach;
  const lower = pavementHeightAt(foot.x, foot.z), upper = pavementHeightAt(head.x, head.z);
  expect(upper - lower).toBeGreaterThan(0.6);
  expect(pavementHeightAt(turn.x, turn.z)).toBeCloseTo(upper);
  let previous = lower;
  for (let i = 1; i <= 20; i++) {
    const fraction = i / 20;
    const sampled = pavementHeightAt(foot.x + (head.x - foot.x) * fraction, foot.z + (head.z - foot.z) * fraction);
    expect(sampled - previous).toBeGreaterThanOrEqual(-1e-8);
    expect(sampled - previous).toBeLessThan(0.05);
    previous = sampled;
  }
  for (let i = 0; i < 4; i++) {
    const distance = 0.7 + (i + 0.5) * 0.29;
    const height = internationalEntranceHeight(turn.x + forward.x * distance, turn.z + forward.z * distance);
    expect(height).toBeCloseTo(upper + (i + 1) * 0.151);
  }
  expect(pavementHeightAt(door.x, door.z)).toBeCloseTo(upper + 4 * 0.151);
});
