import { describe, expect, it } from "vitest";
import { beltTrees, beltTrunks } from "./canopyBelts";
import { infillTrees, lowPlanting, sportsBanks } from "./canopyDetails";
import { moveOnCampus } from "./campusGround";
import { buildings, greenery, roads, walkableBoundary, type WorldPoint } from "./campusWorld";
import { centennialDiagonal, centennialStoneWalk } from "./centennialLandscape";
import { edenSouthApproach } from "./edenEntrance";
import { distanceToEdge, insideRing } from "./groundMovement";
import { westLakeTrailPoints } from "./lakePaving";
import { samuelSayWalk } from "./samuelSayLandscape";
import { pavementHeightAt } from "./walkSurface";

function clearance(points: readonly WorldPoint[]) {
  let gap = Infinity;
  for (let i = 1; i < points.length; i++) {
    for (const tree of beltTrees) {
      gap = Math.min(gap, distanceToEdge(tree, points[i - 1], points[i]) - tree.radius);
    }
  }
  return gap;
}

describe("canopy around the campus walks", () => {
  it("keeps the full pavement width clear, including the wider rope path and the deck", () => {
    for (const road of roads) {
      const points = road.id === 1124331473 ? westLakeTrailPoints(road.points) : road.points;
      expect(clearance(points), String(road.id)).toBeGreaterThan(road.width / 2 + 0.35);
    }
    for (const path of [centennialStoneWalk, centennialDiagonal, samuelSayWalk]) {
      expect(clearance(path.points)).toBeGreaterThan(path.width / 2 + 0.35);
    }
    expect(clearance(edenSouthApproach)).toBeGreaterThanOrEqual(3);
    expect(clearance([{ x: -675.8, z: 309.5 }, { x: -676, z: 325.7 },
      { x: -681.4, z: 342.5 }])).toBeGreaterThan(1.43 + 0.35);
    expect(clearance([{ x: -679.86, z: 344.66 }, { x: -713.66, z: 345.51 }])).toBeGreaterThan(1.26 + 0.35);
  });

  it("fills the two empty forest samples while leaving the open court and lawns visible", () => {
    for (const [x, z] of [[-455, 350], [-661, 315], [-387, 351], [-287, 504]]) {
      const size = x < -400 ? 30 : 20;
      const trees = beltTrees.filter(t => t.x > x && t.x < x + size && t.z > z && t.z < z + size);
      expect(trees.filter(t => t.height > 3).length).toBeGreaterThan(1);
    }
    for (const [x, z] of [[-399, 421], [-170, 436], [-300, 523]]) {
      expect(beltTrees.every(t => Math.hypot(t.x - x, t.z - z) > t.spread)).toBe(true);
    }
    const excluded = [...buildings.map(b => b.points), ...greenery.filter(g =>
      ["water", "parking", "pitch", "basketball"].includes(g.kind)).map(g => g.points)];
    expect(beltTrees.some(t => excluded.some(ring => insideRing(t.x, t.z, ring)))).toBe(false);
  });

  it("blocks passage through the new trunks on the walkable side of the boundary", () => {
    expect(beltTrunks).toEqual(beltTrees.filter(t => insideRing(t.x, t.z, walkableBoundary)));
    for (const [x, z] of [[-671.6, 310.9], [-151.3, 418.1], [-278.6, 513.9]]) {
      const tree = beltTrunks.find(t => t.x === x && t.z === z)!;
      const at = moveOnCampus({ x: x - 1.3, z }, 2.6, 0);
      expect(at.x).toBeLessThanOrEqual(x - tree.radius - 0.35);
      expect(at.x).toBeGreaterThan(x - 1.3);
    }
  });

  it("keeps the library lawn open and lower than the woods behind the dining hall", () => {
    const lawn = infillTrees.filter(t => t.x < -80 && t.x > -120 && t.z > 580 && t.z < 610);
    expect(lawn.length).toBeGreaterThan(0);
    expect(lawn.every(t => t.height < 5 && Math.hypot(t.x + 97, t.z - 593) > t.spread + 5)).toBe(true);
    expect(infillTrees.some(t => t.x < -310 && t.z > 650 && t.height > 11)).toBe(true);
  });

  it("stops at each added trunk within the walking boundary", () => {
    for (const tree of infillTrees) {
      const { x, z, radius } = tree;
      if (!insideRing(x, z, walkableBoundary)) continue;
      expect(beltTrunks).toContain(tree);
      const end = moveOnCampus({ x: x - 1.25, z }, 2.5, 0);
      expect(end.x, `trunk at ${x}, ${z}`).toBeLessThanOrEqual(x - radius - 0.35 + 1e-5);
    }
  });

  it("keeps the added planting off raised paths, including the bends between hedge points", () => {
    const overlaps: number[][] = [];
    function check(x: number, z: number, radius: number) {
      let peak = pavementHeightAt(x, z);
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        peak = Math.max(peak, pavementHeightAt(x + radius * Math.cos(angle), z + radius * Math.sin(angle)));
      }
      if (peak > 0.01) overlaps.push([x, z, peak]);
    }
    for (const t of infillTrees) check(t.x, t.z, t.radius + 0.4);
    // The irregular rim of a shrub reaches up to 112% of the base radius.
    for (const [x, z, radius] of lowPlanting) check(x, z, radius * 1.12);
    for (const bank of sportsBanks) {
      for (let i = 1; i < bank.length; i++) {
        const [x, z] = bank[i - 1], dx = bank[i][0] - x, dz = bank[i][1] - z;
        const steps = Math.ceil(Math.hypot(dx, dz) / 0.5);
        for (let j = 0; j <= steps; j++) check(x + dx * j / steps, z + dz * j / steps, 1.36);
      }
    }
    expect(overlaps).toEqual([]);
  });
});
