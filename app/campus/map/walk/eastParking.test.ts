import { expect, it } from "vitest";
import { drawEastParking, northCourtKerbHeight } from "./eastParking";
import { WorldMesh } from "./worldMesh";

it("marks both sides of the Art & Design court while leaving its central aisle open", () => {
  const mesh = new WorldMesh();
  drawEastParking(mesh);
  const { positions, colors } = mesh.finish();
  const strokeAt = (x: number, z: number) => positions.some((_, i) =>
    i % 3 === 0 && colors[i] > 194 && Math.abs(positions[i] - x) < 0.2 && Math.abs(positions[i + 2] - z) < 0.2);
  expect(strokeAt(-135.1, 610.8)).toBe(true);
  expect(strokeAt(-125.6, 607.2)).toBe(true);
  expect(strokeAt(-110, 617)).toBe(false);
});

it("shows the accessible library banks and the Science 2 bay without painting across the library junction", () => {
  const mesh = new WorldMesh();
  drawEastParking(mesh);
  const { positions, colors, ranges } = mesh.finish();
  const isBlue = (i: number) => colors[i + 2] > 160 && colors[i + 2] - colors[i] > 75;
  const blueAt = (x: number, z: number) => positions.some((_, i) =>
    i % 3 === 0 && isBlue(i) && Math.abs(positions[i] - x) < 0.2 && Math.abs(positions[i + 2] - z) < 0.2);
  expect(blueAt(-129.6, 585.1)).toBe(true);
  expect(blueAt(-122.1, 564)).toBe(true);
  expect(blueAt(-10, 583.28)).toBe(true);
  expect(blueAt(-8.8, 580.2)).toBe(false);
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], z = positions[i + 2];
    // The service aisle follows the centreline of OSM 968368464.
    if (isBlue(i) && x >= -123 && x <= -115) {
      expect(Math.abs(z - (569.7 + (x + 122.5) * 18.7 / 51.7))).toBeGreaterThan(2.45);
    }
    if (isBlue(i) && x >= -16 && x <= -8 && z < 600) {
      expect(z - (579.70 + (x + 14.35) * 3.66 / 11.3)).toBeGreaterThan(1.08);
    }
  }
  expect(ranges.every(range => range.layer === "ground" || range.layer === "terrain")).toBe(true);
});

it("raises the greenhouse fork island and library verge without raising the carriageways", () => {
  expect(northCourtKerbHeight(-78.5, 641.1)).toBeCloseTo(0.13);
  expect(northCourtKerbHeight(-76, 634)).toBe(0);
  // The former kerb position is on the lawn after fitting the parallel bays.
  expect(northCourtKerbHeight(-101.03, 580.68)).toBe(0);
  expect(northCourtKerbHeight(-101.03, 579.65)).toBeCloseTo(0.13);
  expect(northCourtKerbHeight(-101.03, 579.38)).toBe(0);
  expect(northCourtKerbHeight(-101.03, 577.81)).toBe(0);
});

it("supports the west driveway up to the woodshop approach", () => {
  for (const [x, z] of [[-89.5, 651.1], [-89.4, 666], [-90.9, 682.3]]) {
    expect(northCourtKerbHeight(x, z)).toBeCloseTo(0.032);
  }
  expect(northCourtKerbHeight(-89.1, 696.8)).toBe(0);
});

it("keeps the First Science north parking shoulder parallel to the carriageway", () => {
  const mesh = new WorldMesh();
  drawEastParking(mesh);
  const { positions, colors } = mesh.finish();
  const paintAt = (x: number, z: number) => positions.some((_, i) =>
    i % 3 === 0 && colors[i] > 194 && Math.hypot(positions[i] - x, positions[i + 2] - z) < 0.19);
  expect(paintAt(-49.68, 643.03)).toBe(true);
  expect(paintAt(-49, 640.9)).toBe(false);

  // Flat surfaces are drawn in order. Test the last triangle at points
  // inside the lane-side stroke, not just the existence of white vertices.
  for (const t of [0.14, 0.49, 0.83]) {
    const x = -50.4 + 17.9 * t, z = 645.3 + 5.7 * t;
    const cross = (a: number, b: number) => (positions[a] - x) * (positions[b + 2] - z) -
      (positions[b] - x) * (positions[a + 2] - z);
    let last = 0;
    for (let i = 0; i < positions.length; i += 9) {
      const sides = [cross(i, i + 3), cross(i + 3, i + 6), cross(i + 6, i)];
      if (Math.min(...sides) >= 0 || Math.max(...sides) <= 0) last = colors[i];
    }
    expect(last).toBeGreaterThan(194);
  }
  expect(northCourtKerbHeight(-40.70, 645.80)).toBeCloseTo(0.13);
});
