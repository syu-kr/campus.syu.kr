import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { childcareLaneBollards, childcareLaneHeight, drawChildcareLane } from "./childcareLane";
import { childcareEntranceHeight } from "./childcareEntrances";
import { eastSupportLandscapeFootprints } from "./eastSupportLandscape";
import { educationEntranceHeight } from "./educationEntrances";
import { insideRing } from "./groundMovement";
import { drawScienceTwoRotary } from "./scienceTwoRotary";
import { drawScienceTwoSchoolRoad, scienceTwoSchoolRoadHeight } from "./scienceTwoSchoolRoad";
import { pavementHeightAt } from "./walkSurface";
import { frame, WorldMesh } from "./worldMesh";

const at = frame(82, 550.6, -0.55);
function point(u: number, v: number) {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}
function whitePaint(mesh: WorldMesh, height: number) {
  const { positions, colors } = mesh.finish();
  const rings: { x: number; z: number }[][] = [];
  for (let i = 0; i < positions.length; i += 9) {
    if (Math.abs(positions[i + 1] - height) > 0.0001 || colors[i] < 144 || colors[i + 2] < 140) continue;
    rings.push([0, 3, 6].map(j => ({ x: positions[i + j], z: positions[i + j + 2] })));
  }
  return ({ x, z }: { x: number; z: number }) => rings.some(ring => insideRing(x, z, ring));
}

it("crosses the side lane between five stripes and enters both lowered corners beside their bollards", () => {
  const mesh = new WorldMesh();
  drawChildcareLane(mesh);
  const painted = whitePaint(mesh, 0.055);
  for (let i = 0; i < 5; i++) {
    expect(painted(point(-0.22 + i * 1.1, 8.9))).toBe(true);
    expect(painted(point(0.34 + i * 1.1, 8.9))).toBe(false);
  }
  const west = point(-2.3, 8.05), east = point(6.8, 8.05);
  for (const [start, end] of [[west, east], [east, west]]) {
    const arrival = moveOnCampus(start, end.x - start.x, end.z - start.z);
    expect(Math.hypot(arrival.x - end.x, arrival.z - end.z)).toBeLessThan(0.04);
    expect(childcareLaneHeight(arrival.x, arrival.z)).toBeCloseTo(0.052);
  }
  expect(childcareLaneBollards).toHaveLength(2);
  for (const post of childcareLaneBollards) {
    const stopped = moveOnCampus({ x: post.x, z: post.z - 1.1 }, 0, 1.1);
    expect(Math.hypot(stopped.x - post.x, stopped.z - post.z)).toBeGreaterThan(0.40);
  }
});

it("keeps the transverse school-road bars in their observed lanes and leaves the diamond hollow", () => {
  const mesh = new WorldMesh();
  drawScienceTwoSchoolRoad(mesh);
  const painted = whitePaint(mesh, 0.05);
  for (const [x, z, side] of [[49.6, 530.3, 1], [67.6, 542.9, -1], [75.4, 547.4, 1], [84.6, 553.6, -1]]) {
    expect(painted({ x: x + 0.51 * side, z: z - 0.86 * side })).toBe(true);
    expect(painted({ x: x - 0.51 * side, z: z + 0.86 * side })).toBe(false);
  }
  expect(painted({ x: 92.6, z: 560.46 })).toBe(false);
  expect(painted({ x: 92.6 + 1.5 * 0.86, z: 560.46 + 1.5 * 0.51 })).toBe(true);
});

it("keeps the south sidewalk on the curb side and joins it to the gate pavement", () => {
  const curbPath = [{ x: 89.5, z: 551.3 }, { x: 98.5, z: 556.7 }, { x: 101.15, z: 558.0 }];
  const [start, middle, end] = curbPath;
  for (const sample of curbPath) expect(pavementHeightAt(sample.x, sample.z)).toBeCloseTo(0.145, 2);
  expect(scienceTwoSchoolRoadHeight(89.5, 554.45)).toBeCloseTo(0.038);
  const a = moveOnCampus(start, middle.x - start.x, middle.z - start.z);
  const b = moveOnCampus(a, end.x - a.x, end.z - a.z);
  expect(Math.hypot(b.x - end.x, b.z - end.z)).toBeLessThan(0.03);
});

it("connects the north sidewalk to the childcare footway through both lowered crossings", () => {
  const route = [{ x: 44.46, z: 535.02 }, { x: 48.42, z: 537.24 }, { x: 52.46, z: 539.51 },
    { x: 62.02, z: 544.89 }, { x: 66.14, z: 547.27 }, { x: 69.1, z: 548.95 }];
  let at = route[0];
  for (const [i, target] of route.entries()) {
    at = moveOnCampus(at, target.x - at.x, target.z - at.z);
    expect(Math.hypot(at.x - target.x, at.z - target.z)).toBeLessThan(0.04);
    expect(pavementHeightAt(target.x, target.z)).toBeCloseTo(i === 1 || i === 3 ? 0.045 : 0.145);
  }
  expect(scienceTwoSchoolRoadHeight(46.6, 526.8)).toBeCloseTo(0.038);
  expect(scienceTwoSchoolRoadHeight(69.8, 546.3)).toBeCloseTo(0.113);
});

it("paints transfer hatching on the lane side of each childcare parking bay", () => {
  const mesh = new WorldMesh();
  drawChildcareLane(mesh);
  const painted = whitePaint(mesh, 0.061);
  // Arum: first diagonal on the street side, well clear of the recessed
  // window. Its old location in front of the long bed is now unpainted.
  expect(painted({ x: 69.748, z: 565.98 })).toBe(true);
  expect(painted({ x: 67.068, z: 564.055 })).toBe(false);
  expect(painted(point(0.48, 24.505))).toBe(false);
  expect(painted(point(5.9 - 1.65, 24.4 - 2.25 + 0.77 - 0.215))).toBe(true);
  expect(painted(point(5.9 + 1.65, 24.4 - 2.25 + 0.77 - 0.215))).toBe(false);
});

it("does not paint the Arum accessible bay under the brick bed or over the steps", () => {
  const mesh = new WorldMesh();
  drawChildcareLane(mesh);
  const { positions, colors } = mesh.finish();
  let count = 0;
  for (let i = 0; i < positions.length; i += 3) {
    if (Math.abs(positions[i + 1] - 0.056) > 0.0001 || colors[i + 2] < colors[i]) continue;
    const p = { x: positions[i], z: positions[i + 2] };
    // Arum sits on the 45 mm asphalt apron under the overhang. The
    // opposite bay sits in the open lane. Neither can climb a stair.
    const height = childcareEntranceHeight(p.x, p.z) ?? childcareLaneHeight(p.x, p.z);
    expect(height).toBeCloseTo(0.045);
    expect(eastSupportLandscapeFootprints.some(({ points }) => insideRing(p.x, p.z, points))).toBe(false);
    count++;
  }
  expect(count).toBe(12);
});

it("outlines the diamond on the gray rotary exit beside the splitter", () => {
  const mesh = new WorldMesh();
  drawScienceTwoRotary(mesh);
  const painted = whitePaint(mesh, 0.069);
  expect(painted({ x: 36.905, z: 520.28 })).toBe(true);
  expect(painted({ x: 36.67, z: 519.59 })).toBe(false);
  for (const [x, z] of [[35.32, 518.09], [35.67, 519.50], [38.14, 521.06], [37.55, 519.68]]) {
    expect(educationEntranceHeight(x, z)).toBeUndefined();
  }
});
