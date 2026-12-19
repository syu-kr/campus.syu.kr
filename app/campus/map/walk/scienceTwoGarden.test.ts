import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { insideRing } from "./groundMovement";
import { scienceTwoBasin, scienceTwoClock, scienceTwoGardenFootprints, scienceTwoGardenLabels } from "./scienceTwoGarden";
import { pavementHeightAt } from "./walkSurface";

it("keeps the rotary-side approach open and blocks both garden fixtures", () => {
  const path = [{ x: 3.85, z: 519.7 }, { x: 5.9, z: 516.45 }, { x: 6.38, z: 512.05 },
    { x: 6.2, z: 509.75 }, { x: 4.65, z: 507.5 }, { x: 2.8, z: 505.25 }];
  let at = path[0];
  for (const point of path.slice(1)) {
    at = moveOnCampus(at, point.x - at.x, point.z - at.z);
    expect(Math.hypot(at.x - point.x, at.z - point.z)).toBeLessThan(0.04);
  }
  const step = { x: 6.38, z: 512.05 };
  const basin = moveOnCampus(step, scienceTwoBasin.x - step.x, 0);
  expect(basin.x).toBeLessThan(step.x - 0.9);
  expect(basin.x).toBeGreaterThan(4.8);
  expect(pavementHeightAt(basin.x, basin.z)).toBeCloseTo(0.056);

  const north = { x: scienceTwoClock.x, z: 521.4 };
  const clock = moveOnCampus(north, 0, scienceTwoClock.z - north.z);
  expect(clock.z).toBeLessThan(north.z - 0.75);
  expect(clock.z).toBeGreaterThan(scienceTwoClock.z + 0.7);
  const clockBase = scienceTwoGardenFootprints[1].points;
  expect(insideRing(clock.x, clock.z, clockBase)).toBe(false);
});

it("sets the two dial plaques in opposite directions on the same pedestal", () => {
  const [front, back] = scienceTwoGardenLabels;
  expect(front.surface).toBe("clockFace");
  expect(back.surface).toBe("clockFace");
  expect(front.groundAnchor).toEqual(scienceTwoClock);
  expect(back.groundAnchor).toEqual(scienceTwoClock);
  expect(front.right[0]).toBeCloseTo(-back.right[0]);
  expect(front.right[1]).toBeCloseTo(-back.right[1]);
});
