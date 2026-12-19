import { expect, it } from "vitest";
import { bounds, buildings, walkableBoundary } from "./campusWorld";
import { createGroundMovement, distanceToEdge, insideRing } from "./groundMovement";
import {
  drawNewStartEntrance, newStartBuilding, newStartEntrance, newStartEntranceFootprints, newStartEntranceHeight,
  newStartEntranceTrees, newStartRoofHeight,
} from "./newStartEntrance";
import { ringArea, WorldMesh } from "./worldMesh";

it("uses the matched eight-corner footprint and keeps the west door on its landing", () => {
  const { points, height } = newStartBuilding;
  expect(points).toHaveLength(8);
  expect(ringArea(points)).toBeCloseTo(547.61, 2);
  expect(newStartRoofHeight).toBe(11.7);
  expect(height).toBe(15.2);
  const { x, z } = newStartEntrance.door;
  expect(x).toBeCloseTo(160.06, 2);
  expect(z).toBeCloseTo(367.32, 2);
  expect(newStartEntranceHeight(x, z)).toBeCloseTo(0.15);
  for (const tree of newStartEntranceTrees) expect(insideRing(tree.x, tree.z, points)).toBe(false);
});

it("follows the west grass-grid approach to the Newstart exterior door in both directions", () => {
  const building = buildings.find(({ id }) => id === 1535572127)!;
  const level = (x: number, z: number) => newStartEntranceHeight(x, z) ?? 0;
  const move = createGroundMovement(bounds, walkableBoundary, [building, ...newStartEntranceFootprints], newStartEntranceTrees,
    (x, z, nextX, nextZ) => Math.abs(level(x, z) - level(nextX, nextZ)) <= 0.27);
  const { approach, door } = newStartEntrance;
  let current = approach[0];
  for (const target of [...approach.slice(1), ...approach.slice(0, -1).reverse()]) {
    current = move(current, target.x - current.x, target.z - current.z);
    expect(Math.hypot(current.x - target.x, current.z - target.z)).toBeLessThan(0.05);
  }
  expect(level(door.x, door.z)).toBeCloseTo(0.15, 3);
  expect(insideRing(door.x, door.z, building.points)).toBe(false);
  expect(insideRing(door.x + 1.1, door.z, building.points)).toBe(true);
  const stopped = move(door, 1, 0.29);
  expect(distanceToEdge(stopped, building.points[0], building.points[1])).toBeGreaterThanOrEqual(0.584);
});

it("emits the trail and the brick-and-silver entrance façade", () => {
  const mesh = new WorldMesh();
  drawNewStartEntrance(mesh);
  const { positions, ranges } = mesh.finish();
  expect(positions.length).toBeGreaterThan(0);
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(Math.max(...positions.filter((_, i) => i % 3 === 1))).toBeCloseTo(15.2, 2);
  expect(ranges.some(range => range.layer === "ground")).toBe(true);
  expect(ranges.some(range => range.layer === "solid")).toBe(true);
});
