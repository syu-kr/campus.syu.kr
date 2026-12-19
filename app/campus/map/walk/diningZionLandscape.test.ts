import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { canopyGrid, canopyHeights } from "./canopyHeights";
import { drawDiningZionLandscape, rearLaneHeight } from "./diningZionLandscape";
import { pavementHeightAt } from "./walkSurface";
import { terrainHeight } from "./terrain";
import { WorldMesh } from "./worldMesh";

it("shows a raised canopy over the bank but keeps the public road clear at eye level", () => {
  const mesh = new WorldMesh();
  drawDiningZionLandscape(mesh);
  const skyline = canopyHeights(mesh.finish());
  const { west, south, step, width } = canopyGrid;
  for (const [x, z] of [[-354, 648], [-341, 657], [-328, 664]]) {
    const cell = Math.floor((z - south) / step) * width + Math.floor((x - west) / step);
    expect(skyline[cell] / 2 - 16 - terrainHeight(x, z)).toBeGreaterThan(6);
  }

  // Independent Kakao cameras from 1467 to 1427, across both pavement joins.
  const bend = [[-371,644.1], [-368.83,646.08], [-360.83,651.68], [-352.43,657.69],
    [-344.44,663.29], [-336.44,669.69], [-328.84,675.69], [-320.05,680.89],
    [-311.25,685.29], [-302.06,690.09], [-292.47,691.68]];
  let at = { x: bend[0][0], z: bend[0][1] };
  for (const [x, z] of [...bend.slice(1), ...bend.slice(0,-1).reverse()]) {
    for (let i = 1; i <= 30; i++) {
      expect(pavementHeightAt(at.x + (x - at.x) * i / 30, at.z + (z - at.z) * i / 30)).toBeCloseTo(0.042, 4);
    }
    at = moveOnCampus(at, x - at.x, z - at.z);
    expect(Math.hypot(x - at.x, z - at.z)).toBeLessThan(0.01);
  }
});

it("keeps the emergency post and both backboard bases outside the travelled strip", () => {
  expect(rearLaneHeight(-320.05, 680.89)).toBe(0.042);
  expect(rearLaneHeight(-318.29, 672.62)).toBeUndefined();
  for (const [x, z, dx, dz] of [[-322.54, 675.94, 0, 3], [-359.35, 659.8, 0, -4], [-338.3, 678.9, 0, -4]]) {
    const at = moveOnCampus({x: x + dx, z: z + dz}, -dx, -dz);
    expect(Math.hypot(at.x - x, at.z - z)).toBeGreaterThan(0.45);
  }
});
