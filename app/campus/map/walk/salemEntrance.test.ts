import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { drawSalemEntrance, salemEntrance, salemEntranceHeight, salemLaneApproach } from "./salemEntrance";
import { WorldMesh } from "./worldMesh";

function walk(points: readonly WorldPoint[]) {
  let position = points[0];
  for (const target of points.slice(1)) {
    position = moveOnCampus(position, target.x - position.x, target.z - position.z);
    expect(Math.hypot(position.x - target.x, position.z - target.z),
      JSON.stringify({ position, target })).toBeLessThan(0.06);
  }
  return position;
}

it("walks the paved west alley from Peniel all the way to Salem's guest entrance", () => {
  expect(walk(salemLaneApproach)).toEqual({
    x: expect.closeTo(salemEntrance.door.x, 3), z: expect.closeTo(salemEntrance.door.z, 3),
  });
  walk(salemLaneApproach.slice().reverse());
});

it("shows the east return across the parking row and stops at its wall", () => {
  const path = [{ x: -368.1, z: 646.1 }, { x: -376.92, z: 646.34 }, { x: -378.24, z: 649.49 }];
  const end = walk(path);
  walk(path.slice().reverse());
  const wall = moveOnCampus(end, -2.78, 6.63);
  expect(wall.z).toBeGreaterThan(651.3);
  expect(wall.z).toBeLessThan(651.7);
  const mesh = new WorldMesh();
  drawSalemEntrance(mesh);
  const { positions, colors } = mesh.finish();
  // Blue plaque facing the parking row, distinct from the guest lobby.
  expect(positions.some((x, i) => i % 3 === 0 && x > -380 && x < -378 &&
    positions[i + 2] > 651 && positions[i + 2] < 653 && colors[i + 2] > colors[i] + 45)).toBe(true);
});

it("walks from the church-side footpath up the paved court to the right-hand B1 door and back", () => {
  const [start, lane, court, , , landing] = salemEntrance.approach;
  expect(salemEntranceHeight(start.x, start.z)).toBeCloseTo(0.075, 3);
  expect(salemEntranceHeight(lane.x, lane.z)).toBeCloseTo(0.042, 3);
  const heights = [0.1, 0.3, 0.5, 0.7, 0.9].map(t => salemEntranceHeight(
    court.x + (landing.x - court.x) * t, court.z + (landing.z - court.z) * t,
  ));
  for (let i = 1; i < heights.length; i++) expect(heights[i]! - heights[i - 1]!).toBeCloseTo(0.0316, 3);
  const door = walk(salemEntrance.approach), { yaw } = salemEntrance.start;
  const blocked = moveOnCampus(door, 2 * Math.sin(yaw), 2 * Math.cos(yaw));
  expect(Math.hypot(blocked.x - door.x, blocked.z - door.z)).toBeLessThan(0.16);
  walk(salemEntrance.approach.slice().reverse());
});
