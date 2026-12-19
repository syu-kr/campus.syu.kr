import { describe, expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import {
  drawResidenceDiningEntrance, residenceDiningEntrance, residenceDiningEntranceHeight,
  residenceDiningRampApproach, residenceDiningRoadApproach,
} from "./residenceDiningEntrance";
import { terrainHeight } from "./terrain";
import { walkingGroundHeight } from "./walkSurface";
import { WorldMesh } from "./worldMesh";

function walk(points: WorldPoint[]) {
  let position = points[0];
  for (const next of points.slice(1)) {
    position = moveOnCampus(position, next.x - position.x, next.z - position.z);
    expect(position.x, JSON.stringify(next)).toBeCloseTo(next.x, 3);
    expect(position.z, JSON.stringify(next)).toBeCloseTo(next.z, 3);
  }
}

describe("residence dining entrance", () => {
  it("connects the mapped service road to the glass door by three treads", () => {
    const { approach, door } = residenceDiningEntrance;
    walk(approach);
    walk([...residenceDiningRoadApproach, ...approach.slice(-2)]);
    const foot = approach[approach.length - 2];
    const direction = Math.atan2(door.x - foot.x, door.z - foot.z);
    const dx = Math.sin(direction), dz = Math.cos(direction);
    const heights = [2.6, 1.95, 1.6, 1.25, 0.5].map(distance =>
      residenceDiningEntranceHeight(door.x - dx * distance, door.z - dz * distance));
    const expected = [0.055, 0.195, 0.335, 0.475, 0.475];
    heights.forEach((height, index) => expect(height).toBeCloseTo(expected[index], 3));
    const throughDoor = moveOnCampus(door, dx * 1.5, dz * 1.5);
    expect(Math.hypot(door.x - throughDoor.x, door.z - throughDoor.z)).toBeLessThan(0.06);
  });

  it("reaches the same landing via a continuous side ramp", () => {
    walk(residenceDiningRampApproach);
    walk([...residenceDiningRampApproach].reverse());
    const [, low, high] = residenceDiningRampApproach;
    const heightSamples = [0.2, 0.35, 0.5, 0.65, 0.8].map(t => {
      const x = low.x + (high.x - low.x) * t, z = low.z + (high.z - low.z) * t;
      return walkingGroundHeight(x, z) - terrainHeight(x, z);
    });
    for (let i = 1; i < heightSamples.length; i++) {
      expect(heightSamples[i] - heightSamples[i - 1]).toBeGreaterThan(0.06);
      expect(heightSamples[i] - heightSamples[i - 1]).toBeLessThan(0.09);
    }
  });

  it("renders the terrace and entry trim as solid geometry over the paved court", () => {
    const mesh = new WorldMesh();
    drawResidenceDiningEntrance(mesh);
    const { positions, ranges } = mesh.finish();
    expect(ranges.some(range => range.layer === "ground" || range.layer === "terrain")).toBe(true);
    expect(ranges.some(range => range.layer === "solid")).toBe(true);
    expect(positions.every(Number.isFinite)).toBe(true);
  });
});
