import { expect, it, vi } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { drawPaulNorthEntrance, northApronFinish, paulNorthEntrance, paulNorthFrame } from "./paulNorthEntrance";
import { drawPaulNorthPath } from "./paulNorthPath";
import { pavingAlong } from "./pavementFinish";
import { pavementHeightAt } from "./walkSurface";
import { WorldMesh } from "./worldMesh";

function point(u: number, v: number): WorldPoint {
  const [x, , z] = paulNorthFrame(u, 0, v);
  return { x, z };
}

it("keeps both accessible entrance pictograms in front of their supports", () => {
  const mesh = new WorldMesh();
  const boxes = vi.spyOn(mesh, "box");
  drawPaulNorthEntrance(mesh);
  const plates = boxes.mock.calls.filter(([, , , , , , , color]) => color === 0xdeebdf);
  expect(plates).toHaveLength(2);
  for (const [frame, u, y, v, , , depth] of plates) {
    const post = boxes.mock.calls.find(([at, x, base, z, , height]) =>
      at === frame && x === u && Math.abs(z - v) < 0.1 && base < y && base + height > y);
    expect(post).toBeDefined();
    expect(post![3] - post![6] / 2).toBeCloseTo(v + depth / 2, 5);
  }
});

it("keeps red pavers across the lane and a continuous grey approach to the north stairs", () => {
  const mesh = new WorldMesh();
  drawPaulNorthPath(mesh);
  drawPaulNorthEntrance(mesh);
  const { ranges } = mesh.finish();
  const ground = ranges.filter(r => r.layer === "ground");
  expect(northApronFinish.pattern).toBe(pavingAlong("asphalt", point(0, 0)).pattern);
  expect(ground.filter(r => r.paving === northApronFinish).map(r => r.count)).toEqual([12, 6]);
  const blocks = ground.find(r => r.paving?.pattern === pavingAlong("interlockingBlock", point(0, 0)).pattern);
  expect(blocks?.paving).toEqual(pavingAlong("interlockingBlock", point(-2.65, -28.12), point(-2.65, -15.62)));
  expect(blocks?.count).toBe(18);
  const drain = ground.find(r => r.paving?.pattern === pavingAlong("concrete", point(0, 0)).pattern);
  expect(drain?.count).toBe(12);
});

it("walks from the east pavers around the corner and up to the north door", () => {
  const course = [
    { x: -0.25, z: 481 }, { x: -1.30, z: 484.50 }, { x: -1.50, z: 488.70 },
    { x: -2.50, z: 494.50 }, { x: -3.60, z: 498.40 }, point(-25, -12.7), point(0, -12.7),
    point(0, -9.4), point(0, -3.6), paulNorthEntrance.door,
  ];
  let walker = course[0];
  let height = pavementHeightAt(walker.x, walker.z);

  for (const [i, destination] of course.slice(1).entries()) {
    const from = course[i];
    for (let sample = 1; sample <= 20; sample++) {
      const x = from.x + (destination.x - from.x) * sample / 20;
      const z = from.z + (destination.z - from.z) * sample / 20;
      walker = moveOnCampus(walker, x - walker.x, z - walker.z);
      expect(walker.x).toBeCloseTo(x);
      expect(walker.z).toBeCloseTo(z);
      const nextHeight = pavementHeightAt(walker.x, walker.z);
      expect(nextHeight, `north paving at ${x}, ${z}`).toBeGreaterThan(0.020);
      expect(Math.abs(nextHeight - height)).toBeLessThanOrEqual(0.1451);
      height = nextHeight;
    }
  }
  expect(walker).toEqual({ x: expect.closeTo(paulNorthEntrance.door.x), z: expect.closeTo(paulNorthEntrance.door.z) });
  expect(height).toBeCloseTo(0.493);
});

it("follows the rotary asphalt down to the lane and keeps both hedges out of the crossing", () => {
  const course = [{ x: 18, z: 509.4 }, { x: -3.1, z: 500.1 }, { x: -69.5, z: 482.1 }];
  for (const [i, b] of course.slice(1).entries()) {
    const a = course[i];
    for (let j = 0; j <= 80; j++) {
      const x = a.x + (b.x - a.x) * j / 80, z = a.z + (b.z - a.z) * j / 80;
      expect(pavementHeightAt(x, z)).toBe(x > 11 ? 0.033 : 0.023);
    }
  }
  for (const side of [-1, 1]) {
    const a = point(side * 2.2, -21), hedge = point(side * 3.05, -21);
    const blocked = moveOnCampus(a, hedge.x - a.x, hedge.z - a.z);
    expect(Math.hypot(blocked.x - hedge.x, blocked.z - hedge.z)).toBeGreaterThan(0.73);
    const b = point(side * 2.2, -13);
    expect(moveOnCampus(a, b.x - a.x, b.z - a.z)).toEqual({ x: expect.closeTo(b.x), z: expect.closeTo(b.z) });
  }
});

it("keeps the shared lane below the curb and the library pavers outside the lawn", () => {
  const heightAt = (u: number, v: number) => {
    const { x, z } = point(u, v);
    return pavementHeightAt(x, z);
  };
  expect(heightAt(-13, -10.8)).toBeCloseTo(0.023);
  expect(heightAt(-13, -8)).toBeCloseTo(0.132);
  expect(heightAt(0, -7)).toBeCloseTo(0.058);
  expect(heightAt(0, -24)).toBeCloseTo(0.058);
  expect(heightAt(11, -21)).toBe(0);
});
