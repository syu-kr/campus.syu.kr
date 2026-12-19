import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { drawEastParking } from "./eastParking";
import { insideRing } from "./groundMovement";
import { museumBuildingFootprint, museumEntrance } from "./museumEntrance";
import { drawMuseumLane } from "./museumLane";
import { drawStudentCourt } from "./studentWestCourt";
import { pavementHeightAt } from "./walkSurface";
import { frame, WorldMesh } from "./worldMesh";

const lane = frame(-39.9, 380.7, Math.atan2(127.4, 36.6));
function point(u: number, s: number) {
  const [x, , z] = lane(u, 0, s);
  return { x, z };
}

function walk(from: WorldPoint, to: WorldPoint) {
  const end = moveOnCampus(from, to.x - from.x, to.z - from.z);
  expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeLessThan(0.005);
}

it("separates the southwest blue bay from the charging row and turns the dashes toward the gym zebra", () => {
  const mesh = new WorldMesh();
  drawEastParking(mesh);
  drawStudentCourt(mesh);
  const { positions, colors } = mesh.finish();
  const near = (x: number, z: number, blue = false) => positions.some((_, i) => i % 3 === 0 &&
    Math.hypot(positions[i] - x, positions[i + 2] - z) < 0.12 &&
    (blue ? colors[i + 2] - colors[i] > 75 : colors[i] > 190));
  // The first two bays face the windows and the last blue bay
  // follows the same axis, rather than facing the road.
  expect(near(-45.50, 392.20)).toBe(true);
  expect(near(-44.63, 389.86)).toBe(true);
  expect(near(-43.76, 387.52, true)).toBe(true);
  expect(near(-37.81, 385.62, true)).toBe(true);
  expect(near(-43.3, 382.04, true)).toBe(false);
  walk({ x: -48.21, z: 393.17 }, { x: -40.59, z: 396.00 });
  expect(near(-26, 383, true)).toBe(false);
  for (const [x, z] of [[-54.1, 389.7], [-51.4, 383.8625], [-46.4, 380.95]]) expect(near(x, z)).toBe(true);
  walk({ x: -48, z: 381 }, { x: -38, z: 380 });
});

it("keeps the two painted crossings open and treats only each reflector as solid", () => {
  const mesh = new WorldMesh();
  drawMuseumLane(mesh);
  const { positions, colors } = mesh.finish();
  const white: WorldPoint[][] = [];
  for (let i = 0; i < positions.length; i += 9) {
    if (colors[i + 2] > 200 && Math.abs(positions[i + 1] - 0.069) < 0.001)
      white.push([0, 3, 6].map(j => ({ x: positions[i + j], z: positions[i + j + 2] })));
  }
  const painted = ({ x, z }: WorldPoint) => white.some(r => insideRing(x, z, r));
  // The curved museum face sits closer to this lane than the shop.
  for (const [s, lo, hi, walkStart, walkEnd] of [[28.5, -2.18, 3.12, -2.65, 3.45], [54, -1.07, 2.26, -2, 2.68]]) {
    for (const u of [lo, hi]) expect(painted(point(u, s))).toBe(true);
    for (const v of [s - 1, s, s + 1]) {
      walk(point(walkStart, v), point(walkEnd, v));
      walk(point(walkEnd, v), point(walkStart, v));
    }
  }
  expect(painted(point(-0.64, 32.74))).toBe(true);
  expect(painted(point(2.18, 40.8))).toBe(true);
  expect(painted(point(-1.08, 40.8))).toBe(false);
  walk(point(-0.6, 36.5), point(1.6, 36.5));
  const start = point(-0.6, 35.3), post = point(0.55, 35.3);
  const stop = moveOnCampus(start, post.x - start.x, post.z - start.z);
  expect(Math.hypot(stop.x - post.x, stop.z - post.z)).toBeGreaterThan(0.42);
});

it("opens the recess toward the western approach and keeps the tactile bars clear of asphalt", () => {
  const road = { x: -1.6, z: 390.9 };
  const door = museumEntrance.door;
  for (let i = 0; i <= 80; i++) {
    const x = road.x + (door.x - road.x) * i / 80;
    const z = road.z + (door.z - road.z) * i / 80;
    expect(insideRing(x, z, museumBuildingFootprint.points)).toBe(false);
  }
  const mesh = new WorldMesh();
  drawMuseumLane(mesh);
  const { positions, colors } = mesh.finish();
  const [start, turn] = museumEntrance.approach;
  for (let i = 0; i < positions.length; i += 9) {
    if (colors[i] !== 0x77) continue;
    const triangle = [0, 3, 6].map(j => ({ x: positions[i + j], z: positions[i + j + 2] }));
    for (let t = 0; t <= 1; t += 0.01) {
      expect(insideRing(start.x + (turn.x - start.x) * t,
        start.z + (turn.z - start.z) * t, triangle)).toBe(false);
    }
  }
});

it("joins the museum blocks to the red island and hedge without a grass gap", () => {
  const from = { x: -3.4, z: 393.7 }, to = { x: -5.8, z: 402.2 };
  walk(from, to);
  walk(to, from);
  for (let i = 0; i <= 80; i++)
    expect(pavementHeightAt(from.x - 2.4 * i / 80, from.z + 8.5 * i / 80)).toBeCloseTo(0.061);
});
