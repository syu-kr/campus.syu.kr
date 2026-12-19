import { expect, it } from "vitest";
import { drawEsraBuilding, esraBuilding, esraEastEntrance, esraEntrance } from "./esraEntrance";
import { insideRing } from "./groundMovement";
import { WorldMesh } from "./worldMesh";

it("draws the Esra Hall setback and separate roofs within the registered maximum height", () => {
  const mesh = new WorldMesh();
  drawEsraBuilding(mesh);
  const { positions } = mesh.finish();
  const heights = positions.filter((_, i) => i % 3 === 1);
  for (const roof of [10.1, 11.05, 11.45, 15.2, 15.9]) {
    expect(heights.some(height => Math.abs(height - roof) < 0.001)).toBe(true);
  }
  expect(Math.max(...heights)).toBeCloseTo(esraBuilding.height);
});

it("leaves both door approaches outside the registered exterior", () => {
  expect(insideRing(-60, 569, esraBuilding.points)).toBe(false);
  for (const { door } of [esraEntrance, esraEastEntrance]) {
    expect(insideRing(door.x, door.z, esraBuilding.points)).toBe(false);
  }
});
