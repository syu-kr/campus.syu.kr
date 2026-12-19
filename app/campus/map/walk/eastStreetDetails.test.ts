import { expect, it } from "vitest";
import { drawEastStreetDetails, eastStreetPavementHeight } from "./eastStreetDetails";
import { insideRing } from "./groundMovement";
import { scienceTwoLanePosts } from "./scienceTwoSchoolRoad";
import { WorldMesh } from "./worldMesh";

it("raises both Science 2 sidewalks while preserving the central drive and the opening between sections", () => {
  expect(eastStreetPavementHeight(7.8, 545)).toBeCloseTo(0.125);
  expect(eastStreetPavementHeight(5.42, 572.49)).toBeCloseTo(0.125);
  expect(eastStreetPavementHeight(2.13, 582.67)).toBeCloseTo(0.125);
  expect(eastStreetPavementHeight(1.99, 577.69)).toBe(0);
  expect(eastStreetPavementHeight(5.3, 569)).toBe(0);
  expect(eastStreetPavementHeight(3.6, 545)).toBe(0);
  expect(eastStreetPavementHeight(7, 557.6)).toBe(0);
});

it("adds double yellow splitter outlines at the south and east legs without filling them", () => {
  const mesh = new WorldMesh();
  drawEastStreetDetails(mesh);
  const { positions, colors } = mesh.finish();
  const yellow: { x: number; z: number }[][] = [];
  for (let offset = 0; offset < positions.length; offset += 9) {
    if (Math.abs(positions[offset + 1] - 0.069) < 0.0001 && colors[offset] > 150 && colors[offset + 2] < 105) {
      yellow.push([0, 3, 6].map(i => ({ x: positions[offset + i], z: positions[offset + i + 2] })));
    }
  }
  const contains = (x: number, z: number) => yellow.some(ring => insideRing(x, z, ring));
  for (const [x, z] of [[33.755, 523.365], [32.735, 522.14], [26.16, 505.94], [26.545, 505.255]]) {
    expect(contains(x, z), `${x}, ${z}`).toBe(true);
  }
  expect(contains(32.25, 521.30)).toBe(false);
  expect(contains(27.05, 504.35)).toBe(false);
  expect(scienceTwoLanePosts.filter(post => post.x < 50)).toHaveLength(6);
  expect(scienceTwoLanePosts.filter(post => post.x > 67 && post.x < 76)).toHaveLength(6);
  expect(scienceTwoLanePosts.filter(post => post.x > 84)).toHaveLength(8);
  expect(scienceTwoLanePosts).toHaveLength(20);
});

it("places the library garden fixtures on the surveyed side", () => {
  const mesh = new WorldMesh();
  drawEastStreetDetails(mesh);
  const { positions, ranges } = mesh.finish();
  expect(positions.every(Number.isFinite)).toBe(true);
  const solidAt = (x: number, z: number) => ranges.some(range =>
    range.layer === "solid" && Math.hypot(range.x - x, range.z - z) <= range.radius + 0.1);
  expect(solidAt(-90.2, 566.7)).toBe(true);
});

it("lays out the rotary arrows and three surveyed zebra crossings on the carriageway", () => {
  const mesh = new WorldMesh();
  drawEastStreetDetails(mesh);
  const { positions, colors } = mesh.finish();
  const triangles = Array.from({ length: positions.length / 9 }, (_, triangle) => {
    const offset = triangle * 9;
    return { y: positions[offset + 1], red: colors[offset], ring: [0, 3, 6].map(i => ({
      x: positions[offset + i], z: positions[offset + i + 2],
    })) };
  });
  const paint = triangles.filter(({ y, red }) => Math.abs(y - 0.069) < 0.0001 && red > 220);
  const surface = triangles.filter(({ y }) => y > 0.032 && y < 0.039);
  for (const [x, z] of [[16.15, 521.32], [14.89, 510.65], [26.30, 508.74], [27.18, 520.95],
    [-0.17, 522.41], [12.91, 528.34], [49.50, 535.80], [53.80, 531.30], [63.80, 542.80], [67.50, 539.10]]) {
    expect(paint.some(({ ring }) => insideRing(x, z, ring)), `paint at ${x}, ${z}`).toBe(true);
    expect(surface.some(({ ring }) => insideRing(x, z, ring)), `road at ${x}, ${z}`).toBe(true);
  }
  expect(eastStreetPavementHeight(21.58, 515.56)).toBeCloseTo(0.137);
  expect(eastStreetPavementHeight(26.78, 515.56)).toBeCloseTo(0.137);
  expect(eastStreetPavementHeight(27.0, 515.56)).toBe(0);
  expect(eastStreetPavementHeight(26.62, 508.94)).toBe(0);
});
