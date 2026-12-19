import { expect, it } from "vitest";
import { animalLabEntranceFootprints } from "./animalLabEntrance";
import { moveOnCampus } from "./campusGround";
import { drawLabSidePath, labSideHeight, labSidePath, slopeEnd, slopeStart } from "./labSidePath";
import { pavementHeightAt } from "./walkSurface";
import { WorldMesh } from "./worldMesh";

it("runs the S10 pavers to the front of the brick planter without paving beyond the west end", () => {
  const [a, b] = animalLabEntranceFootprints[0].points;
  for (const x of [-113, -111, -107, -104, -101]) {
    const z = a.z + (b.z - a.z) * (x - a.x) / (b.x - a.x);
    expect(labSideHeight(x, z - 0.01)).toBeCloseTo(0.05);
    expect(labSideHeight(x, z + 0.05)).toBeUndefined();
  }
  const [[west, start]] = labSidePath.points;
  expect(labSideHeight(west - 0.01, start)).toBeUndefined();
});

it("follows the chamfer up to the road without a gap behind the flush strip", () => {
  const [west, corner, turn] = animalLabEntranceFootprints[0].points;
  for (const [a, b] of [[west, corner], [corner, turn]]) {
    for (let i = 0; i <= 90; i++) {
      const x = a.x + (b.x - a.x) * i / 100, z = a.z + (b.z - a.z) * i / 100;
      expect(labSideHeight(x, z - 0.01)).toBeDefined();
      expect(labSideHeight(x, z + 0.01)).toBeUndefined();
    }
  }
  for (let z = 690.1; z < 692.59; z += 0.05) {
    const t = (z - slopeStart.z) / (slopeEnd.z - slopeStart.z);
    const x = slopeStart.left + t * (slopeEnd.left - slopeStart.left);
    expect(labSideHeight(x - 0.001, z)).toBeCloseTo(pavementHeightAt(x + 0.001, z), 3);
  }
});

it("places the grated drain on the asphalt without creating a step on the approach", () => {
  const mesh = new WorldMesh();
  drawLabSidePath(mesh);
  const { positions } = mesh.finish();
  const edge = { x: -93.55, z: 684.3 };
  const level = pavementHeightAt(edge.x, edge.z);
  let grate = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (Math.abs(edge.x - x) < 0.5 && Math.abs(edge.z - z) < 0.55) {
      expect(Math.abs(level - y)).toBeLessThan(0.02);
      grate++;
    }
  }
  expect(grate).toBeGreaterThan(12);
  const end = moveOnCampus({ x: edge.x, z: 683.6 }, 0, 1.5);
  expect(end.z).toBeCloseTo(685.1);
});
