import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { roads, type WorldPoint } from "./campusWorld";
import { outdoorPaths } from "./walkOutdoor";
import { walkingGroundHeight } from "./walkSurface";
import { terrainHeight } from "./terrain";

// Include the joints with the existing road and stair landing on both sides.
// R35 also covers the older unflagged samples between painted panels.
const cases: [string, readonly WorldPoint[], number, number, number, number][] = [
  ["R23", roads[23].points, 42.47, 59.17, 0.052, 68],
  ["R28", roads[28].points, 74.48, 79.74, 0.054, 22],
  ["R29", roads[29].points, 0, 2.12, 0.054, 9],
  ["R35", roads[35].points, 0, 8.88, 0.054, 36],
  ["S16", outdoorPaths.S16.points.map(([x, z]) => ({ x, z })), 7.97, 18.29, 0.054, 43],
];

it.each(cases)("keeps %s level over the paving and clear in both directions", (_, line, start, end, grade, count) => {
  const path: WorldPoint[] = [];
  let offset = 0, checked = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], dx = line[i].x - a.x, dz = line[i].z - a.z;
    const length = Math.hypot(dx, dz), n = Math.ceil(length / 0.25);
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n, station = offset + t * length;
      if (station < start - 1 || station > end + 1) continue;
      const x = a.x + t * dx, z = a.z + t * dz;
      path.push({ x, z });
      if (station < start || station > end) continue;
      expect(walkingGroundHeight(x, z) - terrainHeight(x, z)).toBeCloseTo(grade, 5);
      checked++;
    }
    offset += length;
  }
  expect(checked).toBe(count);
  let current = path[0];
  for (const p of [...path.slice(1), ...path.slice(0, -1).reverse()]) {
    const prior = walkingGroundHeight(current.x, current.z);
    current = moveOnCampus(current, p.x - current.x, p.z - current.z);
    expect(Math.hypot(current.x - p.x, current.z - p.z)).toBeLessThan(0.001);
    expect(Math.abs(walkingGroundHeight(current.x, current.z) - prior)).toBeLessThan(0.02);
  }
});
