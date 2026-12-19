import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { esraEastEntrance, esraEntrance, esraRampApproach } from "./esraEntrance";
import { scienceOneCourtyardEntrance, scienceOneEntrance } from "./scienceOneEntrance";

it.each([
  ["Esra west stairs", esraEntrance.approach],
  ["Esra west ramp", esraRampApproach],
  ["Esra east ramp", esraEastEntrance.approach],
  ["First Science main stairs", scienceOneEntrance.approach],
  ["First Science courtyard entrance", scienceOneCourtyardEntrance.approach],
])("keeps the %s approach clear beside the planting beds", (_, [start, ...route]) => {
  let at = start;
  for (const next of route) {
    at = moveOnCampus(at, next.x - at.x, next.z - at.z);
    expect(Math.hypot(at.x - next.x, at.z - next.z)).toBeLessThan(0.04);
  }
});
