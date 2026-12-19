import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { drawGateLandscape, gateRoadsidePines } from "./gateLandscape";
import { fieldEdgeTrees } from "./gateWoodland";
import { terrainHeight } from "./terrain";
import { sceneTrees } from "./walkScenery";
import { WorldMesh } from "./worldMesh";

it("keeps the red lay-by and footway clear and stops at the trunks behind the guide", () => {
  const movedTree = sceneTrees.find(t => t.x === 12.8 && t.z === 26.25);
  expect(movedTree).toBeDefined();
  expect(moveOnCampus({ x: 6.8, z: 15 }, 0, 5).z).toBeCloseTo(20);
  expect(moveOnCampus({ x: 6.5, z: 24 }, 0, 24).z).toBeCloseTo(48);
  for (const { x, z } of [movedTree!, ...fieldEdgeTrees]) {
    expect(moveOnCampus({ x, z: z - 1.5 }, 0, 3).z).toBeLessThan(z);
  }
});

it("separates the forest layers from the walking surface and casts shade above the raised sidewalk", () => {
  const mesh = new WorldMesh();
  drawGateLandscape(mesh);
  const { positions, ranges } = mesh.finish();
  const levels = new Set<string>();
  let edge = -Infinity;
  for (const range of ranges) {
    if (range.finish !== "greenery") continue;
    for (let i = range.start; i < range.start + range.count; i++) {
      const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
      if (z < 40 || z > 100 || x > 0) continue;
      const h = y - terrainHeight(x, z);
      if (range.layer === "terrainShadow") {
        if (h > 0.18 && x > -11.5 && x < -9) levels.add("shade");
        continue;
      }
      if (x < -12 && h > 0.16 && h < 0.4) levels.add("grass");
      if (x < -12 && h > 3 && h < 7) levels.add("mid");
      if (x < -20 && h > 16) levels.add("crest");
      if (h < 2.1) edge = Math.max(edge, x);
    }
  }
  expect(levels).toEqual(new Set(["grass", "mid", "crest", "shade"]));
  expect(edge).toBeLessThan(-11.75);
  for (const t of gateRoadsidePines) {
    expect(t.lean[0]).toBeGreaterThan(0);
    expect(moveOnCampus({ x: t.x, z: t.z - 1 }, 0, 2).z).toBeLessThan(t.z);
  }
});
