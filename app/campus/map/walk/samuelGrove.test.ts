import { describe, expect, it } from "vitest";
import { academicEntrances, drawAcademicEntrances } from "./academicEntrances";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { drawSamuelSayLandscape, samuelGroveWalk } from "./samuelSayLandscape";
import { WorldMesh } from "./worldMesh";

const mesh = new WorldMesh();
drawSamuelSayLandscape(mesh);
drawAcademicEntrances(mesh);
const { ranges, positions } = mesh.finish();

function materialAt(p: WorldPoint) {
  for (const { start, count, paving } of ranges) {
    if (!paving) continue;
    for (let i = start * 3; i < (start + count) * 3; i += 9) {
      const triangle = [i, i + 3, i + 6].map(k => ({ x: positions[k], z: positions[k + 2] }));
      if (insideRing(p.x, p.z, triangle)) return paving.pattern;
    }
  }
}

describe("Samuel grove and Smith forecourt", () => {
  it("keeps the interlocking blocks through the crossing with gravel outside both Smith borders", () => {
    const smith = academicEntrances.smith.site;
    const blocks = pavingAlong("interlockingBlock", smith.origin).pattern;
    const gravel = pavingAlong("gravel", smith.origin).pattern;
    for (const p of [
      { x: -287.8, z: 500.4 }, { x: -281.56, z: 495.72 }, { x: -260.98, z: 478.88 },
      { x: -274.08, z: 461.36 }, smith.point(0.1, -7.3),
    ]) expect(materialAt(p)).toBe(blocks);
    for (const u of [-6, 6]) {
      expect(materialAt(smith.point(u, -7.3))).toBe(gravel);
      expect(materialAt(smith.point(u, -3.2))).toBe(blocks);
    }
  });

  it("stops at both seats while leaving the approach between the topiaries clear", () => {
    const from = (u: number, v: number) => ({ x: -285.4 - 0.6 * u + 0.8 * v, z: 498.6 - 0.8 * u - 0.6 * v });
    const distanceLeft = (a: WorldPoint, b: WorldPoint) => {
      const p = moveOnCampus(a, b.x - a.x, b.z - a.z);
      return Math.hypot(b.x - p.x, b.z - p.z);
    };
    for (const v of [8.22, 10.48]) {
      // One metre to the seat end plus body clearance, within one movement step.
      const left = distanceLeft(from(-1, v), from(-3.8, v));
      expect(left).toBeGreaterThanOrEqual(1.35);
      expect(left).toBeLessThan(1.35 + 0.22);
    }
    for (const u of [-1, 0, 1]) {
      const a = from(u, -0.7), b = from(u, 13.6);
      expect(samuelGroveWalk.contains(a.x, a.z)).toBe(true);
      expect(distanceLeft(a, b)).toBeLessThan(0.005);
      expect(distanceLeft(b, a)).toBeLessThan(0.005);
    }
  });
});
