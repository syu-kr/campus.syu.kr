import { expect, it } from "vitest";
import { roads } from "./campusWorld";
import { carriagewayEdges } from "./carriageway";
import { pavementHeightAt } from "./walkSurface";

it("tapers the north bend without narrowing the dorm, parking or greenhouse approaches", () => {
  const profiles = (id: number) => {
    const road = roads.find(r => r.id === id)!;
    return road.points.map(p => carriagewayEdges(id, p, road.width / 2));
  };
  const ring = profiles(968368474);
  expect(ring.slice(0, 6).every(([l, r]) => l === 2.8 && r === 2.8)).toBe(true);
  for (const [l, r] of ring.slice(6, 12)) expect(l + r).toBeCloseTo(4.2);
  // A symmetric cut leaves a grass seam in the inner parking shoulder.
  expect(ring.slice(8, 11)).toEqual([[3.57, 0.63], [3.57, 0.63], [3.35, 0.85]]);
  expect(ring.slice(12).every(([l, r]) => l === 2.8 && r === 2.8)).toBe(true);
  for (const id of [1483392076, 1483392082]) {
    const lane = profiles(id);
    expect(lane.map(([l]) => l).sort()).toEqual([2.35, 2.35, 2.55, 2.55]);
    expect(lane.every(([, r]) => r === 2.8)).toBe(true);
  }
  expect(profiles(968368464)).toEqual([[1.95, 2.75], [1.95, 2.75]]);
});

it("keeps both gutters below the kerbs along the Science 3 crossing and up to the ramp", () => {
  for (const s of [-4, -2, 0, 4, 8, 12, 16, 20, 25]) {
    const height = (u: number) => pavementHeightAt(72.62 + 0.8 * u - 0.6 * s, 445.28 + 0.6 * u + 0.8 * s);
    expect(height(2.62)).toBe(0);
    expect(height(3.03)).toBe(0);
    expect(height(3.13)).toBeCloseTo(0.145);
    expect(height(-3.0)).toBe(0);
    expect(height(-3.25)).toBeCloseTo(0.15);
  }
  const length = Math.hypot(7.6, 15.4);
  for (const s of [-4, -3, -2, -1]) {
    const height = (u: number) => pavementHeightAt(75.7 + (15.4 * u - 7.6 * s) / length,
      441.2 + (7.6 * u + 15.4 * s) / length);
    expect(height(3.03)).toBe(0);
    expect(height(3.13)).toBeCloseTo(0.145);
    expect(height(4.9)).toBeCloseTo(0.145);
    expect(height(5.5)).toBe(0);
  }
});
