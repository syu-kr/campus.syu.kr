import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { gardenApproach, gardenBedFootprints } from "./churchPenielLandscape";
import { insideRing } from "./groundMovement";
import { pavementHeightAt } from "./walkSurface";
import {
  churchEastEntrance,
  churchEntrance,
  churchForecourtApproach,
  drawWestComplexEntrances,
  multiHallEntrance,
  multiHallRampApproach,
  westComplexBuildingFootprints,
  westComplexEntranceHeight,
  westComplexEntranceLabels,
} from "./westComplexEntrances";
import { campusChurchOutline, multiHallOutline } from "./westBuildingGeometry";
import { frame, ringArea, WorldMesh } from "./worldMesh";

const hitsWall = ({ x, z }: WorldPoint) => westComplexBuildingFootprints.some(({ points }) => insideRing(x, z, points));

function walk(path: readonly WorldPoint[]) {
  let position = path[0];
  for (const target of path.slice(1)) {
    position = moveOnCampus(position, target.x - position.x, target.z - position.z);
    expect(Math.hypot(position.x - target.x, position.z - target.z),
      JSON.stringify({ position, target })).toBeLessThan(0.04);
  }
  return position;
}

it("walks from the painted crossing through the hall stairs to its low glass entry", () => {
  const arrived = walk(multiHallEntrance.approach);
  expect(pavementHeightAt(arrived.x, arrived.z)).toBeCloseTo(0.61);
  expect(hitsWall(arrived)).toBe(false);
  const yaw = multiHallEntrance.start.yaw;
  const blocked = moveOnCampus(arrived, 2 * Math.sin(yaw), 2 * Math.cos(yaw));
  expect(Math.hypot(blocked.x - arrived.x, blocked.z - arrived.z)).toBeLessThan(0.32);
});

it("walks around the rounded wing on the right ramp and reaches the same hall threshold", () => {
  const reached = walk(multiHallRampApproach);
  expect(reached).toEqual({
    x: expect.closeTo(multiHallEntrance.door.x),
    z: expect.closeTo(multiHallEntrance.door.z),
  });
  const heights = multiHallRampApproach.slice(5, 10).map(({ x, z }) => westComplexEntranceHeight(x, z));
  expect(heights).toEqual([0.057, 0.18, 0.34, 0.49, 0.61].map(y => expect.closeTo(y)));
});

it("keeps both door pairs clear and stops at the bronze columns beside them", () => {
  const { door, start } = multiHallEntrance;
  const at = frame(door.x, door.z, start.yaw);
  const point = (u: number, v: number) => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  };
  for (const side of [-1, 1]) {
    const entry = point(side * 1.06, 0);
    walk([point(side * 1.06, -1.8), entry, door]);
    const column = point(side * 2.66, 0);
    const blocked = moveOnCampus(entry, column.x - entry.x, column.z - entry.z);
    expect(Math.hypot(column.x - blocked.x, column.z - blocked.z)).toBeGreaterThan(0.26);
  }
});

it("aligns both yellow bands with the left crossing and the church marks above their stairs", () => {
  const mesh = new WorldMesh();
  drawWestComplexEntrances(mesh);
  const { positions, colors } = mesh.finish();
  const { door, start } = multiHallEntrance;
  const levels = new Set<number>();
  let south = false, east = false;
  for (let i = 0; i < positions.length; i += 3) {
    if (colors[i] - colors[i + 2] < 100 || colors[i + 1] < 130) continue;
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (Math.hypot(x - door.x, z - door.z) < 6 && y < 0.7) {
      expect((x - door.x) * Math.cos(start.yaw) - (z - door.z) * Math.sin(start.yaw)).toBeLessThan(0);
      levels.add(Math.round(y * 100));
    }
    if (y > 7.8 && y < 8.9) {
      south ||= Math.hypot(x + 423.73, z - 576.86) < 0.6;
      east ||= Math.hypot(x + 400.87, z - 594.55) < 0.6;
    }
  }
  expect(levels).toEqual(new Set([7, 62]));
  expect(south && east).toBe(true);
  const title = westComplexEntranceLabels.find(label => label.text === "삼육대학교회")!;
  const denomination = westComplexEntranceLabels.find(label => label.text === "제칠일안식일예수재림교")!;
  expect(denomination.center[1]).toBeGreaterThan(title.center[1]);
  expect(denomination.center[1]).toBeLessThan(7.8);
});

it("walks from the shared forecourt to the separate church upper door without entering its walls", () => {
  const reached = walk(churchForecourtApproach);
  expect(pavementHeightAt(reached.x, reached.z)).toBeCloseTo(3.18);
  expect(hitsWall(reached)).toBe(false);
  const yaw = churchEntrance.start.yaw;
  const blocked = moveOnCampus(reached, 2 * Math.sin(yaw), 2 * Math.cos(yaw));
  expect(Math.hypot(blocked.x - reached.x, blocked.z - reached.z)).toBeLessThan(0.24);
});

it("walks from the dining-side plaza up the east flight to the upper threshold and back", () => {
  const { start, door, approach } = churchEastEntrance;
  const heights = approach.map(({ x, z }) => pavementHeightAt(x, z));
  expect(heights[0]).toBeCloseTo(0.057);
  expect(heights[2]).toBeGreaterThan(1);
  expect(heights[2]).toBeLessThan(2);
  expect(heights.at(-1)).toBeCloseTo(3.18);
  expect(walk(approach)).toEqual({ x: expect.closeTo(door.x), z: expect.closeTo(door.z) });
  expect(walk(approach.slice().reverse())).toEqual({ x: expect.closeTo(start.x), z: expect.closeTo(start.z) });
  // The former start is inside the southwest bed. Enter the plaza from the
  // dining side, cross the two paved gaps, and return through them.
  expect(gardenBedFootprints.some(b => insideRing(-373.3, 598.35, b.points))).toBe(true);
  const plaza = [gardenApproach(0), gardenApproach(2)].map(([x, z]) => ({ x, z }));
  const route = [...plaza, ...approach];
  walk([...route, ...route.slice(0, -1).reverse()]);
  expect(hitsWall(door)).toBe(false);
  const blocked = moveOnCampus(door, -1.5, -1.4);
  expect(Math.hypot(blocked.x - door.x, blocked.z - door.z)).toBeLessThan(0.3);
});

it("keeps independent surveyed roof outlines with open landing below the east church eave", () => {
  expect(Math.abs(ringArea(multiHallOutline))).toBeCloseTo(904.34);
  expect(Math.abs(ringArea(campusChurchOutline))).toBeCloseTo(776.67);
  const { x, z } = churchEastEntrance.door;
  expect(insideRing(x, z, campusChurchOutline)).toBe(true);
  expect(hitsWall({ x, z })).toBe(false);
});
