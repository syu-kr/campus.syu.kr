import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { drawInternationalRearLandscape } from "./internationalRearLandscape";
import { pavingAlong } from "./pavementFinish";
import { drawShuttleStop } from "./shuttleStop";
import { walkingGroundHeight } from "./walkSurface";
import { frame, WorldMesh } from "./worldMesh";

function reaches(a: WorldPoint, b: WorldPoint) {
  const p = moveOnCampus(a, b.x - a.x, b.z - a.z);
  expect(Math.hypot(p.x - b.x, p.z - b.z)).toBeLessThan(0.01);
}

it("connects the shuttle turn to the rear brick court with continuous paving", () => {
  const mesh = new WorldMesh();
  drawInternationalRearLandscape(mesh);
  drawShuttleStop(mesh);
  const { positions, ranges } = mesh.finish();
  const faces = ranges.filter(r => r.layer === "ground" && r.paving).flatMap(({ start, count, paving }) =>
    Array.from({ length: count / 3 }, (_, i) => {
      const j = start * 3 + i * 9;
      return {
        pattern: paving!.pattern,
        points: [0, 3, 6].map(k => ({ x: positions[j + k], z: positions[j + k + 2] })),
      };
    }));
  const turn = { x: -174, z: 555 }, corner = { x: -192, z: 535 }, door = { x: -187.8, z: 514 };
  const material = (x: number, z: number) => faces.filter(f => insideRing(x, z, f.points)).map(f => f.pattern);
  for (const [a, b] of [[turn, corner], [corner, door]]) {
    reaches(a, b);
    reaches(b, a);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    for (let i = 0; i <= 100; i++) {
      const x = a.x + (b.x - a.x) * i / 100, z = a.z + (b.z - a.z) * i / 100;
      for (const side of [-0.6, 0, 0.6]) {
        const u = x - (b.z - a.z) * side / length, v = z + (b.x - a.x) * side / length;
        expect(material(u, v).length, `${u} ${v}`).toBeGreaterThan(0);
      }
    }
  }
  expect(material(-178, 550)).toContain(pavingAlong("asphalt", turn).pattern);
  expect(material(-189, 517)).toContain(pavingAlong("brick", turn).pattern);
  expect(moveOnCampus({ x: -191, z: 517.6 }, -6, 0).x).toBeGreaterThan(-194);
});

const wall = frame(-11.89, 602.92, -Math.atan2(4.61, 12.21));
const nearScience = (across: number, along: number) => {
  const [x, , z] = wall(across, 0, along);
  return { x, z };
};

it("opens the First Science retaining wall only at the flight and separates the low pavement", () => {
  const foot = nearScience(3, 14.5), shoulder = nearScience(16, 14.5), upper = nearScience(8, 14.5);
  reaches(foot, shoulder);
  reaches(shoulder, foot);
  expect(walkingGroundHeight(upper.x, upper.z) - walkingGroundHeight(foot.x, foot.z)).toBeCloseTo(1.2);
  for (const along of [4, 12, 18]) {
    const a = nearScience(3, along), b = nearScience(7, along);
    for (const [from, to] of [[a, b], [b, a]]) {
      const end = moveOnCampus(from, to.x - from.x, to.z - from.z);
      expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeGreaterThan(2);
    }
  }
});

it("climbs to the student court lookout and returns between the timber rails", () => {
  const foot = { x: 6, z: 596.4 }, landing = { x: 13.4, z: 596.4 };
  reaches(foot, landing);
  reaches(landing, foot);
  expect(walkingGroundHeight(landing.x, landing.z)).toBeCloseTo(1.842, 3);
  expect(moveOnCampus({ x: 10, z: 596.4 }, 0, 3).z).toBeLessThan(597.53);
  expect(walkingGroundHeight(-22, 661)).toBeGreaterThan(1);
  expect(moveOnCampus({ x: -31.32, z: 656.1 }, 0, 3).z).toBeLessThan(657.64);
});
