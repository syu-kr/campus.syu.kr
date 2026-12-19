import { expect, it } from "vitest";
import { auditoriumEntranceHeight } from "./auditoriumEntrance";
import { auditoriumFireBayId, drawFireBayMarkings, drawFountainMarkings, solomonFireBayId } from "./auditoriumMarkings";
import { avenueFootprints } from "./avenue";
import { moveOnCampus } from "./campusGround";
import { greenery, startingView, type WorldPoint } from "./campusWorld";
import { distanceToEdge, insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { auditoriumFountain, entryIsland } from "./rotaryLayout";
import { scienceThreeLanePosts } from "./scienceThreeParking";
import { outdoorFootprints } from "./walkOutdoor";
import { frame, WorldMesh } from "./worldMesh";

function walk(a: WorldPoint, b: WorldPoint) {
  const p = moveOnCampus(a, b.x - a.x, b.z - a.z);
  expect(Math.hypot(p.x - b.x, p.z - b.z)).toBeLessThan(0.005);
}

it("lets pedestrians cross both Science 3 zebras and pass along either side of the divider", () => {
  for (const [x, z, yaw] of [[72.62, 445.28, Math.atan2(-49.2, 65.6)], [83.02, 426.20, Math.atan2(-7.6, 15.4)]]) {
    const at = frame(x, z, yaw);
    for (const depth of [-1.1, 0, 1.1]) {
      const [ax, , az] = at(-2.74, 0, depth), [bx, , bz] = at(2.74, 0, depth);
      walk({ x: ax, z: az }, { x: bx, z: bz });
      walk({ x: bx, z: bz }, { x: ax, z: az });
    }
  }
  for (const side of [-1, 1]) {
    const offset = (x: number, z: number) => ({ x: x + side * 0.8, z: z + side * 0.6 });
    const bend = offset(75.7, 441.2);
    walk(offset(83.02, 426.2), bend);
    walk(bend, offset(54.62, 469.28));
  }
  walk({ x: 79.9, z: 432.7 }, { x: 92, z: 441.45 });
});

it("blocks the individual Science 3 posts without turning the space between them into a wall", () => {
  expect(scienceThreeLanePosts).toHaveLength(17);
  for (const [i, post] of scienceThreeLanePosts.entries()) {
    const p = moveOnCampus({ x: post.x + 1, z: post.z }, -1, 0);
    expect(p.x - post.x).toBeGreaterThanOrEqual(post.radius + 0.35 - 1e-5);
    if (i === 0) continue;
    const prev = scienceThreeLanePosts[i - 1];
    const x = (prev.x + post.x) / 2, z = (prev.z + post.z) / 2;
    walk({ x: x - 0.4, z: z - 0.3 }, { x: x + 0.4, z: z + 0.3 });
  }
});

it.each([auditoriumFireBayId, solomonFireBayId])("keeps all markings inside fire bay %i", id => {
  const mesh = new WorldMesh();
  const bay = greenery.find(a => a.id === id)!;
  const { points } = bay;
  drawFireBayMarkings(mesh, bay);
  const { positions, ranges } = mesh.finish();
  expect(ranges.map(r => r.layer)).toEqual(["ground"]);
  for (let i = 0; i < positions.length; i += 3) {
    expect(insideRing(positions[i], positions[i + 2], points)).toBe(true);
    if (id === auditoriumFireBayId)
      expect(auditoriumEntranceHeight(positions[i], positions[i + 2])).toBeUndefined();
  }
});

it("keeps the rotary paint off the fountain rim and leaves the circulation path open", () => {
  const mesh = new WorldMesh();
  drawFountainMarkings(mesh);
  const { positions, ranges } = mesh.finish();
  expect(ranges.map(r => r.layer)).toEqual(["ground", "ground", "ground"]);
  expect(ranges.map(r => r.paving?.pattern)).toEqual([
    undefined, pavingAlong("asphalt", auditoriumFountain).pattern, undefined,
  ]);
  const { x, z, rim } = auditoriumFountain;
  for (let i = 0; i < positions.length; i += 3) {
    expect(Math.hypot(positions[i] - x, positions[i + 2] - z)).toBeGreaterThan(rim);
  }
  const point = (angle: number) => ({ x: x + 11 * Math.cos(angle), z: z + 11 * Math.sin(angle) });
  for (let i = 0; i < 16; i++) walk(point(i * Math.PI / 8), point((i + 1) * Math.PI / 8));
  const camera = startingView("fountain");
  expect(camera.yaw).toBeCloseTo(Math.atan2(x - camera.x, z - camera.z), 5);
});

it("stops at the new rim on every side and clears the space vacated by the entrance island", () => {
  const sites = [
    { center: entryIsland, radius: 4.55, areas: avenueFootprints },
    { center: auditoriumFountain, radius: 7.45, areas: outdoorFootprints },
  ];
  for (const { center: { x, z }, radius, areas } of sites) {
    const rim = areas.find(a => insideRing(x, z, a.points))!;
    for (const p of rim.points) expect(Math.hypot(p.x - x, p.z - z)).toBeCloseTo(radius, 4);
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, dx = Math.cos(a), dz = Math.sin(a);
      const from = { x: x + dx * (radius + 1.5), z: z + dz * (radius + 1.5) };
      // A long stride stops at the previous substep. Approach in 2 cm
      // increments and measure clearance from the actual polygon edges.
      let end = from;
      for (let step = 0; step < 80; step++) end = moveOnCampus(end, -0.02 * dx, -0.02 * dz);
      const gap = Math.min(...rim.points.map((p, j) =>
        distanceToEdge(end, p, rim.points[(j + 1) % rim.points.length])));
      expect(insideRing(end.x, end.z, rim.points)).toBe(false);
      expect(gap).toBeGreaterThanOrEqual(0.35 - 1e-6);
      expect(gap).toBeLessThan(0.371);
    }
  }
  walk({ x: -145, z: 391 }, { x: -145, z: 396 });
});
