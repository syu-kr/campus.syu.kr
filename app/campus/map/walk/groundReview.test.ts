import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { labCornerFootprints, labSideHeight, labSidePath } from "./labSidePath";
import { terrainHeight } from "./terrain";
import { clockDiagonal, esraFrontWalk } from "./walkOutdoor";
import { pavementHeightAt } from "./walkSurface";

function bothWays(a: WorldPoint, b: WorldPoint, offset = 0) {
  const dx = b.x-a.x, dz = b.z-a.z, t = offset / Math.hypot(dx,dz);
  const start = { x: a.x + dz*t, z: a.z - dx*t };
  const end = moveOnCampus(start,dx,dz);
  expect(Math.hypot(end.x-start.x-dx, end.z-start.z-dz)).toBeLessThan(0.01);
  const back = moveOnCampus(end,-dx,-dz);
  expect(Math.hypot(back.x-start.x, back.z-start.z)).toBeLessThan(0.01);
}

it("blocks the booth island and the lowered exit arm without closing the sidewalks or entry", () => {
  expect(moveOnCampus({ x: 1.52, z: 85 },0,20).z).toBeLessThan(89);
  expect(moveOnCampus({ x: 1.52, z: 108 },0,-20).z).toBeGreaterThan(102);
  const arm = moveOnCampus({ x: -0.45, z: 85 },0,13);
  expect(arm.z).toBeGreaterThan(91);
  expect(arm.z).toBeLessThan(91.75);
  bothWays({ x: 3.85, z: 80 },{ x: 3.65, z: 105 });
  bothWays({ x: -10.5, z: 65 },{ x: -9.2, z: 105 });
  bothWays({ x: 6.75, z: 79.6 },{ x: 6.28, z: 103.6 });
});

it("raises the wooded west bank but keeps the kerbs at road grade", () => {
  const center = terrainHeight(-74,240);
  expect(terrainHeight(-106,240)).toBeGreaterThan(center + 1);
  expect(terrainHeight(-80,240)).toBeCloseTo(center,5);
  expect(terrainHeight(-68,240)).toBeCloseTo(center,5);
  expect(terrainHeight(-29,90)).toBeCloseTo(terrainHeight(3,90),5);
});

it("keeps both sides of the clock walk and its return along Ezra Hall clear", () => {
  for (const walk of [clockDiagonal,esraFrontWalk]) {
    for (let i = 1; i < walk.points.length; i++) {
      const a = walk.points[i-1], b = walk.points[i];
      for (const offset of [-0.65,0,0.65]) bothWays(a,b,offset);
      for (let j = 1; j < 100; j++) {
        const x = a.x + (b.x-a.x)*j/100, z = a.z + (b.z-a.z)*j/100;
        expect(pavementHeightAt(x,z)).toBeCloseTo(walk.height,3);
      }
    }
  }
});

it("follows the lab planter to the inclined court, with no lip at the seam", () => {
  const [a,b,c] = labSidePath.points.map(([x,z]) => ({x,z}));
  for (const offset of [-0.45,0,0.45]) {
    bothWays(a,b,offset);
    bothWays(b,c,offset);
  }
  // The rock cluster south of the pale kerb must not encroach on S10.
  for (const { points } of labCornerFootprints) {
    const x = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    const z = points.reduce((sum, p) => sum + p.z, 0) / points.length;
    expect(moveOnCampus({ x, z: 690.8 }, 0, z - 690.8).z).toBeGreaterThan(z);
    for (const p of points) expect(labSideHeight(p.x, p.z)).toBeUndefined();
  }
  expect(labSideHeight(-114,688.3)).toBeCloseTo(0.05);
  expect(labSideHeight(-114,684)).toBeUndefined();
  for (const dz of [-0.7,0,0.7]) {
    const z = c.z + dz;
    const x = c.x - dz * 2.6 / 12.75;
    expect(pavementHeightAt(x-0.002,z)).toBeCloseTo(pavementHeightAt(x+0.002,z),3);
  }
});

it("keeps both terrace crossings open and stops at the paired benches", () => {
  bothWays({ x: -10, z: 427 }, { x: 1, z: 428 });
  bothWays({ x: -8, z: 417 }, { x: -8, z: 432 });
  const aisle = { x: -8, z: 425.5 };
  expect(moveOnCampus(aisle, -5, 0).x).toBeGreaterThan(-12);
  expect(moveOnCampus(aisle, 4, 0).x).toBeLessThan(-5);
});
