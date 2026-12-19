import { expect, it } from "vitest";
import { auditoriumBuilding, auditoriumCornice, auditoriumEave, drawAuditoriumBuilding } from "./auditoriumBuilding";
import {
  auditoriumEntrance, auditoriumEntranceFootprints, auditoriumEntranceHeight, auditoriumLowerApproaches, drawAuditoriumEntrance,
} from "./auditoriumEntrance";
import { moveOnCampus } from "./campusGround";
import { auditoriumEastEntrance, auditoriumEastEntranceHeight, auditoriumEastFootprints } from "./auditoriumEastEntrance";
import { auditoriumWestEntrance, auditoriumWestEntranceHeight, drawAuditoriumWestEntrance } from "./auditoriumWestEntrance";
import { buildings, type WorldPoint } from "./campusWorld";
import { arrivalRadius, directories, walkFromBuilding } from "./stops";
import { ringArea, WorldMesh } from "./worldMesh";

it("uses the surveyed footprint and the sampled LoD4 eaves, vault and portico roofs", () => {
  const building = buildings.find(({ id }) => id === auditoriumBuilding.id)!;
  expect(building.points).toEqual(auditoriumBuilding.points);
  expect(building.height).toBe(auditoriumCornice);
  expect(Math.abs(ringArea(building.points))).toBeCloseTo(1752.08, 2);
  const mesh = new WorldMesh();
  drawAuditoriumBuilding(mesh);
  const { positions } = mesh.finish();
  const heights = new Set<number>();
  for (let i = 1; i < positions.length; i += 3) heights.add(Number(positions[i].toFixed(2)));
  expect(heights).toContain(auditoriumEave);
  expect(heights).toContain(13.9);
  expect(heights).toContain(16.08);
});

it("reaches the separate east glass door from the parking aisle and stops at the sill", () => {
  const { start, door, approach, doorYaw } = auditoriumEastEntrance;
  traverse([{ x: -129.4, z: 586.2 }, { x: -129.57, z: 595.32 }, start]);
  const reached = traverse(approach);
  expect(Math.hypot(reached.x - door.x, reached.z - door.z)).toBeLessThan(0.05);
  const heights = approach.map(p => auditoriumEastEntranceHeight(p.x, p.z)!);
  expect(heights[0]).toBeCloseTo(0.026);
  expect(heights.at(-1)!).toBeGreaterThan(heights[0]);
  expect(heights.at(-1)! - heights[0]).toBeLessThan(0.08);
  const forward = moveOnCampus(reached, 2 * Math.sin(doorYaw), 2 * Math.cos(doorYaw));
  expect(Math.hypot(forward.x - door.x, forward.z - door.z)).toBeLessThan(0.12);
  expect(traverse([...approach].reverse()).x).toBeCloseTo(start.x);
  // Pushing sideways from the apron meets the raised planting bed on each side.
  for (const bed of auditoriumEastFootprints.slice(1)) {
    const to = bed.points[1], from = approach[3];
    const stopped = moveOnCampus(from, to.x - from.x, to.z - from.z);
    expect(Math.hypot(stopped.x - to.x, stopped.z - to.z)).toBeGreaterThan(0.30);
  }
  expect(walkFromBuilding("grand-auditorium")).toBe("auditorium");
  expect(directories.auditoriumEast).toBe("grand-auditorium");
  expect(arrivalRadius("auditoriumEast")).toBe(1.8);
});

function traverse(points: WorldPoint[]) {
  let current = points[0];
  for (const point of points.slice(1)) {
    current = moveOnCampus(current, point.x - current.x, point.z - current.z);
    expect(Math.hypot(point.x - current.x, point.z - current.z), JSON.stringify({ point, current })).toBeLessThan(0.05);
  }
  return current;
}

it("walks from the forecourt up the exterior flight to the central glazed doors", () => {
  const reached = traverse(auditoriumEntrance.approach);
  const { yaw } = auditoriumEntrance.start;
  expect(auditoriumEntranceHeight(reached.x, reached.z)).toBeCloseTo(2.837, 5);
  const stopped = moveOnCampus(reached, Math.sin(yaw) * 3, Math.cos(yaw) * 3);
  expect(Math.hypot(stopped.x - reached.x, stopped.z - reached.z)).toBeLessThan(0.67);
});

it("can reach both lower arched doors from paved approaches without crossing the stair edge", () => {
  for (const path of auditoriumLowerApproaches) {
    traverse(path);
    const approachHeights = path.map(point => auditoriumEntranceHeight(point.x, point.z)!);
    expect(approachHeights[0]).toBeCloseTo(0.041);
    expect(approachHeights[2]).toBeGreaterThan(approachHeights[1]);
    expect(approachHeights[3]).toBeGreaterThan(approachHeights[2]);
    expect(approachHeights[3]).toBeLessThan(0.16);
    const previous = path[path.length - 2], door = path[path.length - 1];
    const stopped = moveOnCampus(door, (door.x - previous.x) * 2, (door.z - previous.z) * 2);
    expect(Math.hypot(stopped.x - door.x, stopped.z - door.z)).toBeLessThan(0.28);
  }
});

it("keeps the low portals clear while stopping at both new stone beds", () => {
  for (const [i, path] of auditoriumLowerApproaches.entries()) {
    const bed = auditoriumEntranceFootprints[1 - i].points;
    const x = bed.reduce((sum, p) => sum + p.x, 0) / bed.length;
    const z = bed.reduce((sum, p) => sum + p.z, 0) / bed.length;
    const from = path[2];
    const stop = moveOnCampus(from, x - from.x, z - from.z);
    expect(Math.hypot(x - stop.x, z - stop.z)).toBeGreaterThan(0.7);
    traverse(path);
  }
});

it("keeps the northwest rail alongside the corner and the metal panel clear of pilasters", () => {
  const { start } = auditoriumWestEntrance;
  const sin = Math.sin(start.yaw), cos = Math.cos(start.yaw);
  const at = (u: number, v: number) => ({
    x: start.x + cos * u + (v + 8.75) * sin,
    z: start.z - sin * u + (v + 8.75) * cos,
  });
  traverse([at(-2, -3.8), at(-2, -0.61), at(-1.57, -0.61)]);
  const from = at(-2.8, -3.0), to = at(-5.15, -3.0);
  const stopped = moveOnCampus(from, to.x - from.x, to.z - from.z);
  expect(Math.hypot(stopped.x - to.x, stopped.z - to.z)).toBeGreaterThan(1);
  // The old last 5.1 m bay repeated across the middle of the double doors.
  const mesh = new WorldMesh();
  drawAuditoriumBuilding(mesh);
  const { positions } = mesh.finish();
  for (let i = 0; i < positions.length; i += 3) {
    const dx = positions[i] - start.x, dz = positions[i + 2] - start.z;
    const u = dx * cos - dz * sin, v = dx * sin + dz * cos - 8.75;
    if (u > 1.85 && u < 3.38) expect(v).toBeGreaterThan(-0.1);
  }
});

it("keeps the west fork paint between the footway and hedge on the northbound approach", () => {
  const mesh = new WorldMesh();
  drawAuditoriumWestEntrance(mesh);
  const { positions, colors } = mesh.finish();
  const white: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (z < 603 || z > 611 || Math.abs(y - 0.056) > 0.001 || colors[i + 2] < 165) continue;
    const centerX = -184 - (z - 571.2) * 7.2 / 44.7; // 968368474
    expect(x - centerX).toBeGreaterThan(0);
    expect(x - centerX).toBeLessThan(2.8);
    white.push(z);
  }
  expect(Math.min(...white)).toBeLessThan(605);
  expect(Math.max(...white)).toBeGreaterThan(609);
  // The approach can still be walked without passing through either bed.
  const path = [{ x: -184.70, z: 591.91 }, { x: -187.397, z: 592.289 }, { x: -188.967, z: 602.04 },
    { x: -190.29, z: 610.22 }];
  traverse(path);
  traverse([...path].reverse());
});

it("uses the rendered tread elevation for each of the 19 steps", () => {
  const mesh = new WorldMesh();
  drawAuditoriumEntrance(mesh);
  const { positions } = mesh.finish();
  const { x, z, yaw } = auditoriumEntrance.start;
  const heights = new Array<number>(19).fill(0).map((_, index) => {
    const offset = 22 - 6.15 + (index + 0.5) * 4.73 / 19;
    return auditoriumEntranceHeight(x + Math.sin(yaw) * offset, z + Math.cos(yaw) * offset)!;
  });
  for (const [index, height] of heights.entries()) {
    expect(height).toBeCloseTo(0.025 + (index + 1) * 0.148, 5);
    expect(positions.some((value, position) => position % 3 === 1 && Math.abs(value - height) < 1e-5)).toBe(true);
  }
});

it("walks from the west footway to the separate gray door and back down all three treads", () => {
  const { start, door, approach } = auditoriumWestEntrance;
  const sin = Math.sin(start.yaw), cos = Math.cos(start.yaw);
  const mesh = new WorldMesh();
  drawAuditoriumWestEntrance(mesh);
  const { positions } = mesh.finish();
  for (const [i, depth] of [-2.38, -2.03, -1.68].entries()) {
    const offset = depth + 8.75;
    const y = auditoriumWestEntranceHeight(start.x + offset * sin, start.z + offset * cos)!;
    expect(y).toBeCloseTo(0.057 + (i + 1) * 0.137, 5);
    expect(positions.some((value, index) => index % 3 === 1 && Math.abs(value - y) < 1e-5)).toBe(true);
  }
  const reached = traverse(approach);
  const blocked = moveOnCampus(reached, 1.5 * sin, 1.5 * cos);
  expect(Math.hypot(blocked.x - door.x, blocked.z - door.z)).toBeLessThan(0.18);
  traverse([...approach].reverse());
});
