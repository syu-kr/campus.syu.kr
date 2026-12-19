import { describe, expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { drawLibraryEntrance, libraryEntrance, libraryEntranceHeight } from "./libraryEntrance";
import { walkingGroundHeight } from "./walkSurface";
import { WorldMesh } from "./worldMesh";

function walk(points: WorldPoint[]) {
  let at = points[0];
  for (const next of points.slice(1)) {
    at = moveOnCampus(at, next.x - at.x, next.z - at.z);
    expect(Math.hypot(at.x - next.x, at.z - next.z), JSON.stringify(next)).toBeLessThan(0.035);
  }
  return at;
}

describe("library entrance", () => {
  it("links the mapped zebra crossing to the west entrance and stops at its exterior door", () => {
    const door = walk(libraryEntrance.approach);
    expect(walkingGroundHeight(door.x, door.z)).toBeCloseTo(1.2);
    const approach = libraryEntrance.approach.at(-2)!;
    const yaw = Math.atan2(door.x - approach.x, door.z - approach.z);
    const wall = moveOnCampus(door, Math.sin(yaw) * 3, Math.cos(yaw) * 3);
    expect(Math.hypot(wall.x - door.x, wall.z - door.z)).toBeLessThan(0.35);
  });

  it("separates the orange northwestern ramp from the main flight and reaches the visible deck", () => {
    const deck = walk(libraryEntrance.ramp);
    const rise = libraryEntrance.ramp.map(({ x, z }) => walkingGroundHeight(x, z));
    expect(rise[0]).toBeLessThan(0.07);
    expect(rise[1]).toBeGreaterThan(rise[0] + 0.05);
    expect(rise[2]).toBeGreaterThan(rise[1] + 0.25);
    expect(libraryEntranceHeight(deck.x, deck.z)).toBeCloseTo(0.48);
    const southDoor = walk(libraryEntrance.south);
    expect(walkingGroundHeight(southDoor.x, southDoor.z)).toBeCloseTo(1.2);
  });

  it("renders and supports the eight distinct stair treads leading to the west door", () => {
    const { x, z } = libraryEntrance.door;
    const approach = libraryEntrance.approach.at(-2)!;
    const yaw = Math.atan2(x - approach.x, z - approach.z);
    const mesh = new WorldMesh();
    drawLibraryEntrance(mesh);
    const meshY = mesh.finish().positions.filter((_, i) => i % 3 === 1);
    const modelElevations = Array.from({ length: 8 }, (_, index) => {
      const back = 3.35 - (index + 0.5) * 2.77 / 8;
      return libraryEntranceHeight(x - Math.sin(yaw) * back, z - Math.cos(yaw) * back)!;
    });
    expect(new Set(modelElevations).size).toBe(8);
    expect(modelElevations.at(-1)).toBeCloseTo(1.2);
    for (const y of modelElevations) expect(meshY.some(height => Math.abs(y - height) < 1e-5)).toBe(true);
  });

  it("walks from the crossing along both deck arms and returns through the gap in the front rails", () => {
    const ramp = libraryEntrance.ramp, center = ramp[ramp.length - 1];
    const yaw = Math.atan2(center.x - ramp[0].x, center.z - ramp[0].z);
    const forward = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const right = { x: forward.z, z: -forward.x };
    const crossing = libraryEntrance.approach.slice(0, 4);
    walk([...crossing, ...ramp]);
    for (const side of [-5.4, 6.3]) {
      const edge = walk([center, { x: center.x + side * right.x, z: center.z + side * right.z }]);
      expect(walkingGroundHeight(edge.x, edge.z)).toBeCloseTo(0.48);
      const beyondSide = moveOnCampus(edge, Math.sign(side) * 3 * right.x, Math.sign(side) * 3 * right.z);
      const beyondFront = moveOnCampus(edge, -3 * forward.x, -3 * forward.z);
      for (const stop of [beyondSide, beyondFront]) {
        expect(Math.hypot(stop.x - edge.x, stop.z - edge.z)).toBeLessThan(1);
        expect(walkingGroundHeight(stop.x, stop.z)).toBeCloseTo(0.48);
      }
      walk([edge, center]);
    }
    // From the aisle the player should meet each seat first, or the back screen
    // in the gap between seats. Include the camera clearance and one movement substep.
    for (const [side, clearance] of [[0.1, 0.285], [-3.83, 1.165], [4.36, 1.165], [1.8, 2.15]]) {
      const from = walk([center, { x: center.x + side * right.x, z: center.z + side * right.z }]);
      const stopped = moveOnCampus(from, 5 * forward.x, 5 * forward.z);
      const distance = Math.hypot(stopped.x - from.x, stopped.z - from.z);
      expect(distance).toBeLessThanOrEqual(clearance + 0.01);
      expect(distance).toBeGreaterThanOrEqual(clearance - 0.22);
      expect(walkingGroundHeight(stopped.x, stopped.z)).toBeCloseTo(0.48);
      walk([stopped, from, center]);
    }
    walk([...ramp].reverse().concat([...crossing].reverse()));
  });
});
