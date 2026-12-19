import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { danielMainEntrance, danielMainEntranceHeight, drawDanielMainEntrance } from "./danielMainEntrance";
import { danielParkingEntrance, danielParkingOpening, drawDanielParkingEntrance } from "./danielParkingEntrance";
import { insideRing } from "./groundMovement";
import { walkingGroundHeight } from "./walkSurface";
import { WorldMesh } from "./worldMesh";

it("descends the curved Daniel driveway from the public road to the barrier", () => {
  const { start, approach, door } = danielParkingEntrance;
  let position = { x: start.x, z: start.z };
  let lastHeight = walkingGroundHeight(position.x, position.z);
  expect(lastHeight).toBeGreaterThanOrEqual(0);
  expect(lastHeight).toBeLessThan(0.15);
  for (const target of approach.slice(1)) {
    position = moveOnCampus(position, target.x - position.x, target.z - position.z);
    expect(Math.hypot(position.x - target.x, position.z - target.z)).toBeLessThan(0.05);
    const height = walkingGroundHeight(position.x, position.z);
    expect(height).toBeLessThanOrEqual(lastHeight + 0.05);
    lastHeight = height;
  }
  expect(insideRing(door.x, door.z, danielParkingOpening)).toBe(true);
  expect(lastHeight).toBeLessThan(-2.4);
  expect(moveOnCampus(position, -5, -1.7).x).toBeGreaterThan(17.4);
});

it("keeps the raised garden sidewalk out of the cut and blocks crossing the retaining wall", () => {
  const gardenWalk = { x: 24.6, z: 473.37 };
  const ramp = { x: 25.8, z: 469.4 };
  expect(insideRing(gardenWalk.x, gardenWalk.z, danielParkingOpening)).toBe(false);
  expect(walkingGroundHeight(gardenWalk.x, gardenWalk.z)).toBeCloseTo(0.145, 3);
  expect(walkingGroundHeight(ramp.x, ramp.z)).toBeLessThan(-1);
  const position = moveOnCampus(ramp, gardenWalk.x - ramp.x, gardenWalk.z - ramp.z);
  expect(insideRing(position.x, position.z, danielParkingOpening)).toBe(true);
});

it("draws the approach through street level and across the excavated depth", () => {
  const mesh = new WorldMesh();
  drawDanielParkingEntrance(mesh);
  const { positions, ranges } = mesh.finish();
  const heights = Array.from(positions.filter((_, index) => index % 3 === 1));
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(Math.min(...heights)).toBeLessThan(-2.9);
  expect(Math.max(...heights)).toBeGreaterThan(0.9);
  expect(ranges.every(range => range.layer === "garage")).toBe(true);
});

it("walks from Daniel's west plaza to the glass vestibule and back over the low threshold", () => {
  const { start, approach, door } = danielMainEntrance;
  let position = { x: start.x, z: start.z };
  for (const target of [...approach.slice(1), ...approach.slice(0, -1).reverse()]) {
    position = moveOnCampus(position, target.x - position.x, target.z - position.z);
    expect(Math.hypot(position.x - target.x, position.z - target.z)).toBeLessThan(0.05);
    expect(walkingGroundHeight(position.x, position.z)).toBeCloseTo(danielMainEntranceHeight(target.x, target.z)!, 3);
  }
  const rise = walkingGroundHeight(door.x, door.z) - walkingGroundHeight(start.x, start.z);
  expect(rise).toBeGreaterThan(0.025);
  expect(rise).toBeLessThan(0.05);
  const stopped = moveOnCampus(door, Math.sin(start.yaw) * 1.4, Math.cos(start.yaw) * 1.4);
  expect(Math.hypot(stopped.x - door.x, stopped.z - door.z)).toBeLessThan(0.18);
  expect(insideRing(door.x, door.z, danielParkingOpening)).toBe(false);

  const mesh = new WorldMesh();
  drawDanielMainEntrance(mesh);
  const { positions, ranges } = mesh.finish();
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(ranges.some(range => range.layer === "solid")).toBe(true);
  expect(ranges.some(range => range.layer === "ground")).toBe(true);
});
