import { describe, expect, it } from "vitest";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { drawPlazaPaving, solomonCenter, solomonWestWalkHeight } from "./plazaPaving";
import { WorldMesh } from "./worldMesh";

const mesh = new WorldMesh();
mesh.batch("ground");
drawPlazaPaving(mesh);
const { positions, ranges } = mesh.finish();

// Sample the final triangle at a point, just as the ground layer is painted.
function topAt(radius: number, bearing: number) {
  const angle = bearing * Math.PI / 180;
  const x = solomonCenter.x + radius * Math.sin(angle), z = solomonCenter.z + radius * Math.cos(angle);
  for (let i = positions.length - 9; i >= 0; i -= 9) {
    const ring = [i, i + 3, i + 6].map(j => ({ x: positions[j], z: positions[j + 2] }));
    if (insideRing(x, z, ring)) return positions[i + 1];
  }
  return 0;
}

describe("Solomon Square paving", () => {
  it("centres the circular brick courses on the emblem without curving the striped forecourt", () => {
    const finish = pavingAlong("radialBrick", solomonCenter);
    const ring = ranges.filter(r => r.paving?.pattern === finish.pattern);
    expect(ring).toHaveLength(1);
    expect(ring[0].paving).toEqual(finish);
    const { start, count } = ring[0];
    for (let i = start * 3; i < (start + count) * 3; i += 3) {
      expect(Math.hypot(positions[i] - solomonCenter.x, positions[i + 2] - solomonCenter.z)).toBeCloseTo(9.98, 3);
    }
    expect(ranges.some(r => r.paving?.pattern === pavingAlong("brick", solomonCenter).pattern)).toBe(true);
  });

  it("keeps three north-aligned notches and a substantial pale triangle between the stone seeds", () => {
    for (const bearing of [9, 129, 249]) {
      expect(topAt(3.9, bearing)).toBeCloseTo(0.063, 4);
      const throughSeed = bearing + 60;
      expect(topAt(0.41, throughSeed)).toBeCloseTo(0.063, 4);
      expect(topAt(0.81, throughSeed)).toBeGreaterThan(0.065);
      expect(topAt(3.95, throughSeed)).toBeGreaterThan(0.065);
      expect(topAt(4.35, throughSeed)).toBeLessThan(0.065);
    }
  });

  it("retains the measured ring proportions and a thin pale rim at the brick boundary", () => {
    expect(topAt(5.4, 42)).toBeCloseTo(0.063, 4);
    expect(topAt(5.6, 42)).toBeLessThan(0.062);
    expect(topAt(9.93, 42)).toBeGreaterThan(0.0585);
    expect(topAt(10.04, 42)).toBeCloseTo(0.058, 4);
    expect(topAt(10.28, 42)).toBeLessThan(0.056);
  });

  it("keeps the west tactile footway above the lane and lowers it at the north corner", () => {
    expect(solomonWestWalkHeight(-123.6, 439.8)).toBe(0);
    expect(solomonWestWalkHeight(-122.0, 441.27)).toBeCloseTo(0.132, 4);
    expect(solomonWestWalkHeight(-112.2, 457.4)).toBeCloseTo(0.132, 4);
    const lowered = solomonWestWalkHeight(-110.23, 460.48);
    expect(lowered).toBeGreaterThan(0.052);
    expect(lowered).toBeLessThan(0.099);
  });
});
