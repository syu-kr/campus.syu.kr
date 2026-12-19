import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { startingView, type WorldPoint } from "./campusWorld";
import { centennialSouthAxis } from "./centennialGeometry";
import { centennialLandscapeFootprints } from "./centennialLandscape";
import { insideRing } from "./groundMovement";
import { frame } from "./worldMesh";

const { x, z, yaw } = centennialSouthAxis;
const court = frame(x, z, yaw);
function forecourtPoint(u: number, v: number) {
  const [x, , z] = court(u, 0, v);
  return { x, z };
}

it.each([
  ["Centennial west forecourt", startingView("hall"), [
    forecourtPoint(-7.8, -20), forecourtPoint(-19, -19.2), forecourtPoint(-28.5, -19.7),
  ]],
  ["Auditorium northwest crossing", startingView("auditoriumWest"), [
    { x: -193.4, z: 615.8 }, { x: -192.8, z: 611.95 }, { x: -192.1, z: 608 },
    { x: -192.8, z: 611.95 }, { x: -196, z: 614.5 }, { x: -199.5, z: 615.6 },
  ]],
] as const)("keeps the %s clear beside the confirmed planting", (_, start, points) => {
  let at: WorldPoint = start;
  for (const next of points) {
    at = moveOnCampus(at, next.x - at.x, next.z - at.z);
    expect(Math.hypot(at.x - next.x, at.z - next.z)).toBeLessThan(0.04);
  }
});

it("allows walking on the flagpole paving and blocks the raised island", () => {
  const start = forecourtPoint(-1.25, -28), pole = forecourtPoint(-1.25, -35.5);
  const stop = moveOnCampus(start, pole.x - start.x, pole.z - start.z);
  expect(insideRing(stop.x, stop.z, centennialLandscapeFootprints[0].points)).toBe(false);
  const fromPole = Math.hypot(stop.x - pole.x, stop.z - pole.z);
  expect(fromPole).toBeGreaterThan(1.82);
  expect(fromPole).toBeLessThan(2.55);
});
