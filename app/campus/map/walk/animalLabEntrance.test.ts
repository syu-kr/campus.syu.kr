import { expect, it } from "vitest";
import { animalLabBuildingFootprint, animalLabBuildingHeight, animalLabBuildingId, animalLabEntrance, animalLabEntranceFootprints,
  animalLabEntranceHeight, drawAnimalLabEntrance } from "./animalLabEntrance";
import { bounds, buildings, walkableBoundary } from "./campusWorld";
import { moveOnCampus } from "./campusGround";
import { walkingGroundHeight } from "./walkSurface";
import { createGroundMovement, insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { WorldMesh } from "./worldMesh";

it("reaches the exterior vestibule by the gentle incline and stops at the glazing", () => {
  const building = buildings.find(({ id }) => id === animalLabBuildingId)!;
  const height = (x: number, z: number) => animalLabEntranceHeight(x, z) ?? 0.035;
  const move = createGroundMovement(bounds, walkableBoundary, [building, ...animalLabEntranceFootprints], [],
    (x, z, nextX, nextZ) => Math.abs(height(x, z) - height(nextX, nextZ)) <= 0.27);
  const { approach, start, door } = animalLabEntrance;
  let position = { x: start.x, z: start.z }, lastHeight = height(position.x, position.z);
  for (const stop of approach.slice(1)) {
    const dx = stop.x - position.x, dz = stop.z - position.z;
    const samples = Math.ceil(Math.hypot(dx, dz) / 0.2);
    for (let i = 0; i < samples; i++) {
      position = move(position, dx / samples, dz / samples);
      const y = height(position.x, position.z);
      expect(y).toBeGreaterThanOrEqual(lastHeight - 1e-6);
      expect(y - lastHeight).toBeLessThan(0.015);
      lastHeight = y;
    }
    expect(position.x).toBeCloseTo(stop.x, 2);
    expect(position.z).toBeCloseTo(stop.z, 2);
  }
  expect(lastHeight).toBeCloseTo(0.54, 3);
  const atGlass = move(position, 0, 1.8);
  expect(atGlass.z - door.z).toBeLessThan(0.19);
  expect(insideRing(atGlass.x, atGlass.z, animalLabBuildingFootprint.points)).toBe(false);
});

it.each([-94, -92, -91, -89, -88])("crosses the brick yard at x=%i in both directions", x => {
  let position = { x, z: 696 };
  for (const direction of [1, -1]) {
    for (let i = 0; i < 260; i++) {
      position = moveOnCampus(position, 0, direction * 0.05);
      if (position.z > 698.25) expect(walkingGroundHeight(position.x, position.z)).toBeCloseTo(0.54, 3);
    }
    expect(position.x).toBeCloseTo(x, 4);
    expect(position.z).toBeCloseTo(direction === 1 ? 709 : 696, 4);
  }
});

it("keeps the flanks closed at the sheds and fades into the grass beyond the yard", () => {
  expect(moveOnCampus({ x: -91, z: 700 }, 5, 0).x).toBeLessThan(-87.1);
  expect(moveOnCampus({ x: -91, z: 695 }, -8, 0).x).toBeGreaterThan(-96);
  expect(moveOnCampus({ x: -94, z: 709 }, 0, 8).z).toBeCloseTo(717, 3);
});

it("uses the surveyed building footprint and height while drawing the exterior approach", () => {
  const building = buildings.find(({ id }) => id === animalLabBuildingId)!;
  expect(building.points).toEqual(animalLabBuildingFootprint.points);
  expect(building.points).toHaveLength(12);
  expect(building.height).toBe(animalLabBuildingHeight);
  const mesh = new WorldMesh();
  drawAnimalLabEntrance(mesh);
  const { positions, ranges } = mesh.finish();
  expect(positions.every(Number.isFinite)).toBe(true);
  const ground = ranges.filter(range => range.layer === "ground");
  const origin = { x: 0, z: 0 };
  expect(ground.map(({ count, paving }) => ({ count, pattern: paving?.pattern }))).toEqual([
    { count: 12, pattern: pavingAlong("asphalt", origin).pattern },
    { count: 24, pattern: pavingAlong("brick", origin).pattern },
    { count: 36, pattern: undefined },
  ]);
  const brick = ground[1];
  // The incline is asphalt past the side path. Red blocks start just below
  // the glass entrance, with no new step at the material joint.
  const zValues = ({ start, count }: typeof brick) =>
    Array.from({ length: count }, (_, i) => positions[(start + i) * 3 + 2]);
  const joint = Math.min(...zValues(brick));
  expect(joint).toBeCloseTo(697.85, 3);
  expect(Math.max(...zValues(ground[0]))).toBe(joint);
  expect(animalLabEntranceHeight(-92, joint + 0.01)! - animalLabEntranceHeight(-92, joint - 0.01)!)
    .toBeCloseTo(0.02 * (0.54 - 0.035) / 12.75, 6);
  expect(positions[(brick.start + brick.count - 4) * 3 + 2]).toBeCloseTo(712.7, 3);
  expect(ranges.some(range => range.layer === "solid")).toBe(true);
  // The taller trees across S11 belong to the workshop bed, not this roof.
  const eastEdge = Math.max(...building.points.map(p => p.x));
  const lab = positions.filter((_, i) => i % 3 === 1 && positions[i - 1] <= eastEdge);
  const yard = positions.filter((_, i) => i % 3 === 1 && positions[i - 1] > eastEdge);
  expect(Math.max(...lab)).toBeCloseTo(4.8, 2);
  expect(Math.max(...yard)).toBeCloseTo(7.86, 2);
});

it("keeps S11 clear both ways but stops at the workshop retaining wall", () => {
  const start = { x: -90.1, z: 689.5 }, end = { x: -89.1, z: 696.8 };
  for (const [a, b] of [[start, end], [end, start]]) {
    const result = moveOnCampus(a, b.x - a.x, b.z - a.z);
    expect(Math.hypot(b.x - result.x, b.z - result.z)).toBeLessThan(0.04);
  }
  const stopped = moveOnCampus(end, 2, 0);
  expect(stopped.x).toBeLessThan(-87.45);
  expect(stopped.x).toBeGreaterThan(-88.1);
});
