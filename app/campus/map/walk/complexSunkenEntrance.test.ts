import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { complexSunkenEntrance, complexSunkenEntranceHeight, complexSunkenOpening, drawComplexSunkenEntrance } from "./complexSunkenEntrance";
import { insideRing } from "./groundMovement";
import { walkingGroundHeight } from "./walkSurface";
import { WorldMesh } from "./worldMesh";

it("descends the west stair and walks through the sunken court to the revolving door", () => {
  const { start, approach, door } = complexSunkenEntrance;
  let current = { x: start.x, z: start.z };
  for (const target of [...approach.slice(1), ...approach.slice(0, -1).reverse()]) {
    current = moveOnCampus(current, target.x - current.x, target.z - current.z);
    expect(Math.hypot(target.x - current.x, target.z - current.z), JSON.stringify({ current, target })).toBeLessThan(0.05);
  }
  const foot = approach[2];
  expect(walkingGroundHeight(start.x, start.z)).toBeCloseTo(0.042, 3);
  expect(walkingGroundHeight(foot.x, foot.z)).toBeCloseTo(-3.478, 3);
  expect(walkingGroundHeight(door.x, door.z) - walkingGroundHeight(foot.x, foot.z)).toBeCloseTo(0.13, 3);
  expect(insideRing(start.x, start.z, complexSunkenOpening)).toBe(false);
  expect(insideRing(door.x, door.z, complexSunkenOpening)).toBe(true);
  const near = approach.at(-2)!;
  const stopped = moveOnCampus(door, (door.x - near.x) * 3, (door.z - near.z) * 3);
  expect(Math.hypot(stopped.x - door.x, stopped.z - door.z)).toBeLessThan(0.19);
});

it("renders the stair heights beneath the upper pavement and the raised entry slab", () => {
  const { start } = complexSunkenEntrance;
  const mesh = new WorldMesh();
  drawComplexSunkenEntrance(mesh);
  const { positions, ranges } = mesh.finish();
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(ranges.every(range => range.layer === "complexSunken")).toBe(true);
  for (const offset of [4.72, 7.81, 8.55, 11.46, 12.53]) {
    const y = complexSunkenEntranceHeight(start.x + Math.sin(start.yaw) * offset, start.z + Math.cos(start.yaw) * offset)!;
    expect(positions.some((value, i) => i % 3 === 1 && Math.abs(value - y) < 1e-5)).toBe(true);
  }
});
