import { expect, it } from "vitest";
import { buildings } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { drawScienceOneBuilding, drawScienceOneEntrance, scienceOneBuilding, scienceOneCourtyardEntrance, scienceOneEntrance,
  scienceOneEntranceHeight } from "./scienceOneEntrance";
import { terrainHeight } from "./terrain";
import { openRing, ringArea, WorldMesh } from "./worldMesh";

it("uses the GIS footprint for collision and renders the higher rooftop housings separately", () => {
  const building = buildings.find(({ id }) => id === scienceOneBuilding.id);
  expect(building?.points).toEqual(scienceOneBuilding.points);
  expect(building?.height).toBe(14.7);
  expect(ringArea(openRing(scienceOneBuilding.points))).toBeCloseTo(1030.25, 2);

  const mesh = new WorldMesh();
  drawScienceOneBuilding(mesh);
  const { positions } = mesh.finish();
  const facadeOrigin = scienceOneBuilding.points[5];
  const ground = terrainHeight(facadeOrigin.x, facadeOrigin.z);
  expect(Math.max(...positions.filter((_, i) => i % 3 === 1)) - ground).toBeCloseTo(17.8, 2);
});

it("keeps the high courtyard lintel above the ramp canopy and the front reveal above the landing", () => {
  const mesh = new WorldMesh();
  drawScienceOneEntrance(mesh);
  const { positions } = mesh.finish();
  const origin = scienceOneBuilding.points[5];
  const ground = terrainHeight(origin.x, origin.z);
  for (const [entrance, top] of [[scienceOneEntrance, 3.897], [scienceOneCourtyardEntrance, 10.467]] as const) {
    const { x, z } = entrance.door;
    const corners = positions.filter((_, i) => i % 3 === 0 &&
      Math.abs(positions[i + 1] - ground - top) < 0.001 &&
      Math.hypot(positions[i] - x, positions[i + 2] - z) < 3.6);
    expect(new Set(corners).size).toBeGreaterThanOrEqual(4);
  }
});

it.each([
  [scienceOneEntrance, 1.467], [scienceOneCourtyardEntrance, 1.377],
])("keeps the upper approach landing outside the surveyed outline", ({ door }, expectedHeight) => {
  expect(insideRing(door.x, door.z, scienceOneBuilding.points)).toBe(false);
  expect(scienceOneEntranceHeight(door.x, door.z)).toBeCloseTo(expectedHeight, 3);
});
