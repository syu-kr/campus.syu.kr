import { describe, expect, it } from "vitest";
import { samuelFrontWalk } from "./academicEntrances";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { centennialSouthAxis } from "./centennialGeometry";
import { centennialApron, centennialDiagonal, centennialStoneWalk, centennialWalkPosts } from "./centennialLandscape";
import { forkGarden, forkSign } from "./forkGarden";
import { insideRing } from "./groundMovement";
import { libraryCorner, libraryDiagonal } from "./librarySouthPath";
import { samuelGroveWalk, samuelSayWalk, samuelWingLink } from "./samuelSayLandscape";
import { sayEntrance } from "./sayEntrance";
import { scienceTwoClock } from "./scienceTwoGarden";
import { pavementHeightAt, walkingGroundHeight } from "./walkSurface";
import { frame } from "./worldMesh";

const hall = centennialSouthAxis;
const court = frame(hall.x, hall.z, hall.yaw);
function at(u: number, v: number) {
  const [x, , z] = court(u, 0, v);
  return { x, z };
}

const aroundPole = Array.from({ length: 7 }, (_, i) =>
  at(-1.25 + 2.87 * Math.sin(i * Math.PI / 6), -35.5 + 2.87 * Math.cos(i * Math.PI / 6)));
const routes: [string, WorldPoint[]][] = [
  ["Samuel court between the topiaries into the grove", [{ x: -294.2, z: 503.7 }, ...samuelGroveWalk.points]],
  ["Samuel grove beyond the former end, through the cross", [
    samuelGroveWalk.points[1], { x: -267.04, z: 484.83 }, { x: -260.98, z: 478.88 }, { x: -252.58, z: 472.58 },
  ]],
  ["Samuel transverse walk to the Smith forecourt", [
    { x: -247.86, z: 496.32 }, { x: -260.98, z: 478.88 }, { x: -274.08, z: 461.36 },
    { x: -265.84, z: 455.18 }, { x: -271.42, z: 447.74 }, { x: -277.57, z: 439.54 },
  ]],
  ["Samuel cross to SAY door", [
    { x: -302.4, z: 511 }, { x: -296.9, z: 517.65 }, { x: -292.8, z: 521.05 },
    ...samuelSayWalk.points, ...sayEntrance.approach.slice(1),
  ]],
  ["Samuel north wing to SAY court", [samuelFrontWalk[4], ...samuelWingLink.points]],
  ["Library to the west end of the crossing", [
    { x: -40.24, z: 505 }, libraryCorner.points[1], libraryDiagonal.points[1],
    { x: scienceTwoClock.x, z: 521.55 }, { x: -1.3, z: 521.8 },
  ]],
  ["flagpole south to rotary", [
    at(-1.25, -23.1), ...aroundPole, ...centennialStoneWalk.points, ...centennialApron.points.slice(1),
  ]],
  ["west forecourt between posts", [at(-28.25, -22), ...centennialDiagonal.points, ...centennialApron.points.slice(1)]],
];

const distance = (a: WorldPoint, b: WorldPoint) => Math.hypot(a.x - b.x, a.z - b.z);
const move = (a: WorldPoint, b: WorldPoint) => moveOnCampus(a, b.x - a.x, b.z - a.z);

describe("paved connections across the lawns", () => {
  it.each(routes)("keeps the centre and both sides paved in both directions at %s", (_, path) => {
    for (const [i, b] of path.slice(1).entries()) {
      const a = path[i], length = distance(a, b), steps = Math.ceil(length / 0.2);
      const dx = b.x - a.x, dz = b.z - a.z;
      for (const offset of [-0.4, 0, 0.4]) {
        const point = (t: number) => ({
          x: a.x + dx * t - dz * offset / length,
          z: a.z + dz * t + dx * offset / length,
        });
        const start = point(0), end = point(1);
        expect(distance(move(start, end), end)).toBeLessThan(0.005);
        expect(distance(move(end, start), start)).toBeLessThan(0.005);
        let previous = walkingGroundHeight(start.x, start.z);
        for (let j = 0; j <= steps; j++) {
          const { x, z } = point(j / steps);
          expect(pavementHeightAt(x, z), `uncovered at ${x},${z}`).toBeGreaterThan(0);
          const height = walkingGroundHeight(x, z);
          expect(Math.abs(height - previous)).toBeLessThan(0.06);
          previous = height;
        }
      }
    }
  });

  it("separates the Centennial bollard approach from the roundabout exit", () => {
    const start = { x: -155.6, z: 402.6 };
    const end = { x: -171.85, z: 412.7 };
    expect(distance(move(start, end), end)).toBeLessThan(0.005);
    expect(distance(move(end, start), start)).toBeLessThan(0.005);
    const bed = { x: -162, z: 411.4 };
    expect(insideRing(bed.x, bed.z, forkGarden.points)).toBe(true);
    for (const p of [start, centennialDiagonal.points[3]]) {
      const stop = move(p, bed);
      expect(insideRing(stop.x, stop.z, forkGarden.points)).toBe(false);
      expect(distance(stop, bed)).toBeGreaterThan(0.5);
    }
    const from = { x: forkSign.x + 1.2, z: forkSign.z };
    expect(distance(move(from, forkSign), forkSign)).toBeGreaterThan(0.4);
  });

  it("stops at either metal post and leaves the middle open", () => {
    const middle = centennialDiagonal.points[3];
    for (const post of centennialWalkPosts) {
      const stopped = move(middle, post);
      expect(distance(stopped, post)).toBeGreaterThanOrEqual(0.35 + post.radius - 0.001);
      expect(distance(stopped, middle)).toBeGreaterThan(0.3);
    }
  });

  it("leaves the unconfirmed trace across the middle of the library lawn unpaved", () => {
    expect(pavementHeightAt(-26, 532)).toBe(0);
    expect(pavementHeightAt(-28, 516)).toBe(0);
  });
});
