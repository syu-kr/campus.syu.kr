import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { landmarks, startingView, type WorldPoint } from "./campusWorld";
import { drawMusicEntrance, musicEntrance, musicEntranceHeight, musicRearEntrance } from "./musicEntrance";
import { walkFromBuilding } from "./stops";
import { terrainHeight } from "./terrain";
import { WorldMesh } from "./worldMesh";

function walk(points: WorldPoint[]) {
  let current = points[0];
  for (const target of points.slice(1)) {
    current = moveOnCampus(current, target.x - current.x, target.z - current.z);
    expect(Math.hypot(current.x - target.x, current.z - target.z), JSON.stringify({ target, current })).toBeLessThan(0.05);
  }
  return current;
}

it("walks from the brick forecourt up to the music hall main door", () => {
  const { approach, start } = musicEntrance;
  const reached = walk(approach);
  expect(musicEntranceHeight(start.x, start.z)).toBeCloseTo(0.036);
  expect(musicEntranceHeight(reached.x, reached.z)).toBeCloseTo(0.966);
  const stopped = moveOnCampus(reached, Math.sin(start.yaw) * 3, Math.cos(start.yaw) * 3);
  expect(Math.hypot(stopped.x - reached.x, stopped.z - reached.z)).toBeLessThan(0.13);
});

it("walks from the north parking pavement up the shallow apron to the lower exterior door", () => {
  const { approach: musicRearApproach, start, door } = musicRearEntrance;
  expect(walkFromBuilding("music")).toBe("music");
  expect(startingView("musicRear")).toEqual(start);
  expect(landmarks.musicRear).toEqual(door);
  const reached = walk(musicRearApproach);
  const samples = musicRearApproach.slice(-3).map(({ x, z }) => musicEntranceHeight(x, z));
  expect(samples[0]).toBeCloseTo(0.036);
  expect(samples[1]).toBeCloseTo(0.155);
  expect(musicEntranceHeight(reached.x, reached.z)).toBeCloseTo(0.155);
  expect(musicEntranceHeight(-185, 670)).toBeUndefined();
  const { yaw } = musicEntrance.start;
  const inward = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const stopped = moveOnCampus(reached, inward.x * 3, inward.z * 3);
  // The oblique surveyed wall permits a side slide without entering the building.
  const advance = (stopped.x - reached.x) * inward.x + (stopped.z - reached.z) * inward.z;
  expect(advance).toBeLessThan(0.13);
});

it("draws the same six tread elevations used for player movement", () => {
  const mesh = new WorldMesh();
  drawMusicEntrance(mesh);
  const { positions } = mesh.finish();
  const { approach, start } = musicEntrance;
  const beforeStairs = approach[2];
  const base = terrainHeight(-241, 565);
  for (let i = 0; i < 6; i++) {
    const offset = 0.3 + (i + 0.5) * (2.96 / 6);
    const height = musicEntranceHeight(beforeStairs.x + Math.sin(start.yaw) * offset,
      beforeStairs.z + Math.cos(start.yaw) * offset)!;
    expect(height).toBeCloseTo(0.036 + (i + 1) * 0.155, 5);
    expect(positions.some((value, index) => index % 3 === 1 && Math.abs(value - base - height) < 1e-5)).toBe(true);
  }
});
