import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { buildings, landmarks, startingView, type WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { scienceTwoAnnexEntrance, scienceTwoAnnexId } from "./scienceTwoAnnex";
import {
  drawScienceTwoBuilding, scienceTwoBuilding, scienceTwoBuildingFootprints, scienceTwoCurbPosts, scienceTwoEntrance,
  scienceTwoWestEntrance,
} from "./scienceTwoEntrance";
import { arrivalRadius } from "./stops";
import { walkingGroundHeight } from "./walkSurface";
import { openRing, ringArea, WorldMesh } from "./worldMesh";

it("draws both roof masses in one surveyed building", () => {
  const building = buildings.find(({ id }) => id === scienceTwoBuilding.id);
  expect(building?.points).toEqual(scienceTwoBuilding.points);
  expect(ringArea(openRing(scienceTwoBuilding.points))).toBeCloseTo(1130.67, 2);
  expect(buildings.some(({ id }) => id === scienceTwoAnnexId)).toBe(false);

  const mesh = new WorldMesh();
  drawScienceTwoBuilding(mesh);
  const { positions } = mesh.finish();
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(Math.max(...positions.filter((_, i) => i % 3 === 1))).toBeCloseTo(20.5, 2);
  // The two visible vents are on different rows, clear of the entrance canopy.
  for (const row of [6, 8]) {
    const lowerEdge = 1.8 + row * 1.53 + 0.15;
    const corners = positions.filter((_, i) => i % 3 === 0 && Math.abs(positions[i + 1] - lowerEdge) < 0.001);
    expect(new Set(corners).size).toBe(2);
  }
});

it("blocks the seven reflectors and corner bollard but keeps the curb gaps open", () => {
  expect(scienceTwoCurbPosts.filter(p => !p.bollard)).toHaveLength(7);
  expect(scienceTwoCurbPosts.filter(p => p.bollard)).toHaveLength(1);
  for (const p of scienceTwoCurbPosts) {
    const hit = moveOnCampus({ x: p.x, z: p.z - 0.9 }, 0, 0.9);
    expect(Math.hypot(hit.x - p.x, hit.z - p.z)).toBeGreaterThan(p.radius);
  }
  for (let i = 1; i < 7; i++) {
    const a = scienceTwoCurbPosts[i - 1], b = scienceTwoCurbPosts[i];
    const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    const clear = moveOnCampus({ x, z: z - 1 }, 0, 2);
    expect(Math.hypot(clear.x - x, clear.z - z - 1)).toBeLessThan(0.01);
  }
});

it("keeps the blue directory in the hedge and the walk to the ramp clear", () => {
  const [start, bend, ramp] = scienceTwoEntrance.approach;
  const reached = moveOnCampus(start, bend.x - start.x, bend.z - start.z);
  const across = moveOnCampus(reached, ramp.x - reached.x, ramp.z - reached.z);
  expect(Math.hypot(across.x - ramp.x, across.z - ramp.z)).toBeLessThan(0.01);
  const board = { x: 17.118, z: 530.194 };
  const hit = moveOnCampus({ x: board.x + 0.287, z: board.z - 0.958 }, -0.287, 0.958);
  // The 35 cm camera radius and 4 cm half-depth stop a 20 cm substep.
  const distance = Math.hypot(hit.x - board.x, hit.z - board.z);
  expect(distance).toBeGreaterThanOrEqual(0.39);
  expect(distance).toBeLessThan(0.59);
});

// Slow joystick input, keyboard frames up to the 80 ms cap, and the 1 m step button.
it.each([0.04, 0.08, 7 / 60, 0.56, 1])("walks straight to the west door in %s m increments", step => {
  const start = startingView("scienceTwoWest"), door = landmarks.scienceTwoWest;
  const dx = Math.sin(start.yaw), dz = Math.cos(start.yaw);
  expect(Math.hypot(door.x - start.x, door.z - start.z)).toBeGreaterThan(arrivalRadius("scienceTwoWest"));
  let at: WorldPoint = start;
  for (let walked = 0; walked < 4; walked += step) {
    const stride = Math.min(step, 4 - walked);
    at = moveOnCampus(at, stride * dx, stride * dz);
  }
  expect(Math.hypot(door.x - at.x, door.z - at.z)).toBeLessThan(0.01);
  expect(walkingGroundHeight(start.x, start.z)).toBeCloseTo(0.04);
  expect(walkingGroundHeight(at.x, at.z)).toBeCloseTo(0.25);
  const blocked = moveOnCampus(at, dx, dz);
  expect(Math.hypot(blocked.x - at.x, blocked.z - at.z)).toBeLessThan(0.25);
});

it("opens the recessed west doorway and ends the annex route at the surveyed western wall", () => {
  const west = scienceTwoWestEntrance.door;
  const annex = scienceTwoAnnexEntrance.door;
  const footprint = scienceTwoBuildingFootprints.get(scienceTwoBuilding.id)!.points;
  expect(insideRing(west.x, west.z, scienceTwoBuilding.points)).toBe(true);
  expect(insideRing(west.x, west.z, footprint)).toBe(false);
  expect(insideRing(annex.x, annex.z, footprint)).toBe(false);

  // The other west leaf uses the same two steps. Round the face of the middle post.
  let reached = scienceTwoWestEntrance.start;
  for (const p of [{ x: 4.22, z: 553.55 }, { x: 3.12, z: 559.72 }, { x: 4.72, z: 560.21 }]) {
    reached = { ...reached, ...moveOnCampus(reached, p.x - reached.x, p.z - reached.z) };
    expect(Math.hypot(reached.x - p.x, reached.z - p.z)).toBeLessThan(0.15);
  }
  expect(walkingGroundHeight(reached.x, reached.z)).toBeCloseTo(0.25, 3);
});
