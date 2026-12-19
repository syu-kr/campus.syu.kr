import { expect, it } from "vitest";
import { drawFireBayMarkings, libraryFireBayId } from "./auditoriumMarkings";
import { moveOnCampus } from "./campusGround";
import { greenery } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { libraryEntrance, librarySouthFrame } from "./libraryEntrance";
import { paulNorthEntrance } from "./paulNorthEntrance";
import { outdoorPaths } from "./walkOutdoor";
import { pavementHeightAt } from "./walkSurface";
import { WorldMesh } from "./worldMesh";

function point(u: number, v: number) {
  const [x, , z] = librarySouthFrame(u, 0, v);
  return { x, z };
}

it("joins S1 to the south apron without a grass gap or a brick strip across the road", () => {
  const [[x, z], [u, v]] = outdoorPaths.S1.points;
  for (let i = 0; i <= 40; i++) {
    const a = x + (u - x) * i / 40, b = z + (v - z) * i / 40;
    for (const offset of [-1.9, 0, 1.9]) {
      expect(pavementHeightAt(a + offset, b + offset * 0.38)).toBeCloseTo(0.058);
    }
  }
  expect(pavementHeightAt(x, z - 1.5)).toBe(0.023);
});

it("continues the S1 apron west of the survey line and under the entire fire bay", () => {
  for (const v of [-11.7, -10, -8.86]) {
    for (let u = -6.9; u < 20.4; u += 0.1) {
      const { x, z } = point(u, v);
      expect(pavementHeightAt(x, z)).toBe(0.058);
    }
  }
  const bay = greenery.find(g => g.id === libraryFireBayId)!;
  const mesh = new WorldMesh();
  drawFireBayMarkings(mesh, bay, 0.064);
  const { positions } = mesh.finish();
  expect(positions.length).toBeGreaterThan(0);
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], z = positions[i + 2];
    expect(insideRing(x, z, bay.points)).toBe(true);
    expect(positions[i + 1] - pavementHeightAt(x, z)).toBeCloseTo(0.006, 5);
  }
});

it("walks from the Paul Hall north crossing to the library's south landing", () => {
  const course = [paulNorthEntrance.start, point(53.90, -1.07), point(52.20, -1.65), point(29.62, -1.65),
    point(25.8, -2.77), point(22.61, -5.10), point(20.1, -5.55), point(16.5, -5.15), libraryEntrance.south[2]];
  let walker = course[0];
  let height = pavementHeightAt(walker.x, walker.z);
  for (const [i, destination] of course.slice(1).entries()) {
    const from = course[i];
    const samples = Math.ceil(Math.hypot(destination.x - from.x, destination.z - from.z) / 0.14);
    for (let sample = 1; sample <= samples; sample++) {
      const x = from.x + (destination.x - from.x) * sample / samples;
      const z = from.z + (destination.z - from.z) * sample / samples;
      walker = moveOnCampus(walker, x - walker.x, z - walker.z);
      expect(walker).toEqual({ x: expect.closeTo(x), z: expect.closeTo(z) });
      const nextHeight = pavementHeightAt(walker.x, walker.z);
      expect(nextHeight, `library paving at ${x}, ${z}`).toBeGreaterThan(0.05);
      expect(Math.abs(nextHeight - height)).toBeLessThan(0.20);
      height = nextHeight;
    }
  }
  expect(height).toBeCloseTo(1.2);
});

it("keeps the red path passable and stops movement into the hedge", () => {
  const pavers = point(39, -1.68), planting = point(39, 0.9);
  expect(pavementHeightAt(pavers.x, pavers.z)).toBeCloseTo(0.058);
  const walker = moveOnCampus(pavers, planting.x - pavers.x, planting.z - pavers.z);
  expect(Math.hypot(planting.x - walker.x, planting.z - walker.z)).toBeGreaterThan(1.1);
});
