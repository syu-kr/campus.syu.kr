import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { studentWestPoint as point } from "./studentCenterBuilding";
import { drawStudentCourt, studentStair } from "./studentWestCourt";
import { walkingGroundHeight } from "./walkSurface";
import { WorldMesh } from "./worldMesh";

function walk(path: WorldPoint[]) {
  let from = path[0];
  for (const to of path.slice(1)) {
    from = moveOnCampus(from, to.x - from.x, to.z - from.z);
    expect(Math.hypot(from.x - to.x, from.z - to.z)).toBeLessThan(0.01);
  }
}

it.each([-1, 1])("ascends from the west, descends round the planter and blocks entry on side %i", sign => {
  const u = 2.72 + 4.28 * sign;
  const landing = point(u, 1.8), side = point(2.72 + sign * 8.3, 1.8);
  const route = [point(u, -5.4), landing, side];
  walk(route);
  walk(route.reverse());
  expect(walkingGroundHeight(landing.x, landing.z)).toBeCloseTo(studentStair.landing);
  expect(walkingGroundHeight(side.x, side.z)).toBeCloseTo(studentStair.apron);
  const inside = point(u, 4);
  const stopped = moveOnCampus(landing, inside.x - landing.x, inside.z - landing.z);
  expect(Math.hypot(stopped.x - inside.x, stopped.z - inside.z)).toBeGreaterThan(1.5);
  const start = point(u, -2), bed = point(2.72 + sign * 2.6, -2);
  const edge = moveOnCampus(start, bed.x - start.x, bed.z - start.z);
  expect(Math.hypot(edge.x - bed.x, edge.z - bed.z)).toBeGreaterThan(0.75);
});

it("keeps the division arrows, bays and bakery aisle walkable and stops outside the glass", () => {
  const bakery = point(-7.4, 4.8);
  walk([{ x: -95, z: 419 }, { x: -84, z: 418 }, { x: -69.25, z: 405 },
    { x: -64, z: 405.3 }, point(-6.12, -7.14), point(-6.12, 3.1), bakery]);
  const interior = point(-7.4, 6.9);
  const blocked = moveOnCampus(bakery, interior.x - bakery.x, interior.z - bakery.z);
  expect(Math.hypot(blocked.x - bakery.x, blocked.z - bakery.z)).toBeLessThan(0.31);
});

it("draws the blue bay, curved split, yellow hatch and both stair landings in the scene budget", () => {
  const mesh = new WorldMesh();
  drawStudentCourt(mesh);
  const { positions, colors } = mesh.finish();
  expect(positions.byteLength + colors.byteLength).toBeLessThan(190 * 1024);
  const samples = { blue: 0, dash: 0, yellow: 0, north: 0, south: 0 };
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < -61 && x > -69 && z > 405 && z < 414 && colors[i + 2] > colors[i] * 1.5) samples.blue++;
    if (x < -80 && x > -96 && z > 415 && colors[i] > 190 && colors[i + 2] > 185) samples.dash++;
    if (x < -85 && x > -92 && z < 415 && colors[i] > 190 && colors[i + 2] < 100) samples.yellow++;
    if (Math.abs(y - studentStair.landing) < 0.001) samples[z > 401 ? "north" : "south"]++;
  }
  for (const n of Object.values(samples)) expect(n).toBeGreaterThan(0);
});

it("preserves all thirteen yellow and white stripes before the turn", () => {
  const mesh = new WorldMesh();
  drawStudentCourt(mesh);
  const { positions, ranges } = mesh.finish();
  const ground: WorldPoint[][] = [];
  for (const range of ranges) {
    if (range.layer !== "ground") continue;
    for (let i = range.start; i < range.start + range.count; i += 3) {
      ground.push([i, i + 1, i + 2].map(j => ({ x: positions[3 * j], z: positions[3 * j + 2] })));
    }
  }
  for (let i = 0; i < 13; i++) {
    const across = (i + 0.5) * 7.05 / 13;
    for (const along of [-1.4, 0, 1.4]) {
      const x = -96.22 + 0.435 * across + 0.9 * along;
      const z = 422.61 - 0.9 * across + 0.435 * along;
      expect(ground.some(face => insideRing(x, z, face))).toBe(false);
    }
  }
});
