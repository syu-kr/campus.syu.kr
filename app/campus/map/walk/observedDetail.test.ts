import { describe, expect, it } from "vitest";
import { drawAuditoriumBuilding, westJoin } from "./auditoriumBuilding";
import { drawAuditoriumSouthwest, southwestBeds } from "./auditoriumSouthwest";
import { moveOnCampus } from "./campusGround";
import { canopyGrid, canopyHeights, reflectionHeights } from "./canopyHeights";
import { createGroundMovement } from "./groundMovement";
import { drawObservedCanopies } from "./observedCanopies";
import { drawObservedFixtures, observedFixtureFootprints } from "./observedFixtures";
import { drawObservedPaving } from "./observedPaving";
import { WorldMesh } from "./worldMesh";

describe("street level materials and fixtures", () => {
  it("keeps the highest leaf per mapped cell, ignoring bark, shadows and off-map vertices", () => {
    const mesh = new WorldMesh();
    mesh.batch("solid");
    mesh.withFinish("greenery", () => {
      mesh.triangle([0, 5, 0], [1, 12, 0], [0, 6, 1], 0x618041);
      mesh.triangle([0, 18, 0], [1, 17, 0], [0, 16, 1], 0x78563e);
      mesh.triangle([400, 22, 0], [401, 24, 0], [401, 25, 1], 0x658744);
      mesh.batch("shadow");
      mesh.triangle([0, 30, 0], [1, 30, 0], [0, 30, 1], 0x425342);
    });
    const scene = mesh.finish();
    const heights = canopyHeights(scene);
    const { width, height, west, south, step } = canopyGrid;
    expect(heights.byteLength).toBe(width * height);
    expect(heights[-west / step - south / step * width]).toBe((12 + 16) * 2);
    expect(heights.filter(Boolean)).toHaveLength(1);

    const points = [{x:0,z:0}, {x:6,z:0}, {x:6,z:6}, {x:0,z:6}];
    const roof = { points, height: 20 };
    const combined = reflectionHeights(scene, [roof, { points, height: 10 }]);
    const index = 2 * (-west / step - south / step * width);
    expect(combined.byteLength).toBe(2 * width * height);
    expect(combined[index]).toBeGreaterThan(0);
    expect(combined[index]).toBe(reflectionHeights(scene, [roof])[index]);
    expect(combined[index + 1]).toBe((12 + 16) * 2);
    expect(combined.filter(Boolean)).toHaveLength(2);
  });

  it("exposes the stone on the projecting west wall with no duplicate facade in front", () => {
    const mesh = new WorldMesh();
    mesh.withFinish("walls", () => {
      drawAuditoriumBuilding(mesh);
      drawAuditoriumSouthwest(mesh);
    });
    const { ranges, positions } = mesh.finish();
    const cladding = ranges.filter(r => r.finish === "splitStone");
    expect(cladding).toHaveLength(1);
    const { start, count } = cladding[0];
    expect(count).toEqual(6);
    const [x, , z] = positions.slice(start * 3, start * 3 + 3);
    expect(Math.hypot(x + 175.34, z - 579.96)).toBeCloseTo(0.345, 3);
    const projection = positions.filter((v, i) => i % 3 === 0 && Math.abs(v - x) < 0.002 &&
      Math.abs(positions[i + 2] - z) < 0.002 && positions[i + 1] > 15);
    expect(projection.length).toBeLessThanOrEqual(6);
  });

  it("leaves the existing low door approach open between both planted returns", () => {
    // Local coordinates along the wall and perpendicular to the low door.
    const point = (u: number, v: number) => ({
      x: westJoin.x + u * 0.3236 + v * 0.9462,
      z: westJoin.z - u * 0.9462 + v * 0.3236,
    });
    const to = point(-1.58, -0.62);
    const from = point(-1.58, -5.34);
    const end = moveOnCampus(from, to.x - from.x, to.z - from.z);
    expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeLessThan(0.01);
    expect(southwestBeds).toHaveLength(2);
    for (const [u, v] of [[1.38, -2.15], [-4.72, -3.04]]) {
      const start = point(-1.58, v), bed = point(u, v);
      const stopped = moveOnCampus(start, bed.x - start.x, bed.z - start.z);
      expect(Math.hypot(stopped.x - bed.x, stopped.z - bed.z)).toBeGreaterThan(0.35);
    }
  });

  it("keeps new foliage, paving inlays and fixture geometry in separate material ranges", () => {
    const mesh = new WorldMesh();
    drawObservedCanopies(mesh);
    drawObservedFixtures(mesh);
    drawObservedPaving(mesh);
    const scene = mesh.finish();
    expect(scene.positions.every(Number.isFinite)).toBe(true);
    expect(canopyHeights(scene).filter(Boolean).length).toBeGreaterThan(45);
    expect(scene.ranges.filter(r => r.finish === "greenery").every(r => r.layer === "solid")).toBe(true);
    const patterns = new Set(scene.ranges.map(r => r.paving?.pattern));
    expect(patterns).toEqual(new Set([undefined, 3, 4, 6]));
  });

  it("stops a walker at the rack screen and lamp bed, leaving the outer aisle clear", () => {
    const square = [{x:-900,z:-900},{x:900,z:-900},{x:900,z:900},{x:-900,z:900}];
    const move = createGroundMovement({minX:-900,maxX:900,minZ:-900,maxZ:900},
      square, observedFixtureFootprints, []);
    for (const { points: [a, b, c] } of observedFixtureFootprints) {
      const mid = {x: (a.x + c.x) / 2, z: (a.z + c.z) / 2};
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
      const start = {x: mid.x - 2 * dx, z: mid.z - 2 * dz};
      const stop = move(start, 4 * dx, 4 * dz);
      expect((stop.x - mid.x) * dx + (stop.z - mid.z) * dz).toBeLessThan(0);
      const next = move(start, -dz, dx);
      expect(Math.hypot(next.x - start.x, next.z - start.z)).toBeCloseTo(1);
    }
  });
});
