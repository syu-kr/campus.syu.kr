import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";

it("keeps the existing west ramp approach and both service road curves open", () => {
  const paths = [
    [[-196.52, 628.11], [-195.8, 635.3], [-194.4, 641.44]],
    [[-84, 651.4], [-87.82, 647.57], [-89.6, 643.7], [-86, 639], [-79.7, 635.3], [-70.2, 638.1], [-60, 641]],
    [[-53.6, 647.6], [-34.2, 653.7], [-27.2, 654.2], [-13.7, 645.1]],
  ];
  for (const [[x, z], ...waypoints] of paths) {
    let at = { x, z };
    for (const [nextX, nextZ] of waypoints) {
      at = moveOnCampus(at, nextX - at.x, nextZ - at.z);
      expect(Math.hypot(at.x - nextX, at.z - nextZ)).toBeLessThan(0.04);
    }
  }
});
