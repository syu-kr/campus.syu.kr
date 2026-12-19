import { describe, expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { landmarks, startingView, type WorldPoint } from "./campusWorld";
import { drawShuttleStop, shuttleLabels, shuttlePosts } from "./shuttleStop";
import { pavementHeightAt } from "./walkSurface";
import { frame, WorldMesh } from "./worldMesh";

// Recover local axes from the model's support rows. All walking assertions exercise the live collision world.
const south = shuttlePosts[0], north = shuttlePosts.at(-2)!;
const stop = frame((south.x + north.x) / 2, (south.z + north.z) / 2,
  Math.atan2(south.z - north.z, north.x - south.x));
function local(x: number, z: number): WorldPoint {
  const [east, , upCampus] = stop(x, 0, z);
  return { x: east, z: upCampus };
}
function walk(from: WorldPoint, to: WorldPoint) {
  return moveOnCampus(from, to.x - from.x, to.z - from.z);
}

function heightAt(point: WorldPoint) {
  return pavementHeightAt(point.x, point.z);
}
function reaches(from: WorldPoint, to: WorldPoint) {
  const p = walk(from, to);
  expect(Math.hypot(p.x - to.x, p.z - to.z)).toBeLessThan(0.015);
  return p;
}

describe("auditorium shuttle stop", () => {
  it("builds four barrel roofs on five front posts and puts the route boards at the photographed ends", () => {
    expect(shuttlePosts.filter((_, i) => i % 2 === 0)).toHaveLength(5);
    const mesh = new WorldMesh();
    drawShuttleStop(mesh);
    const { positions } = mesh.finish();
    const ridgeEnds = new Set<string>();
    for (let i = 0; i < positions.length; i += 3) {
      if (Math.abs(positions[i + 1] - 3.32) < 0.001) ridgeEnds.add(positions[i] + "/" + positions[i + 2]);
    }
    expect(ridgeEnds.size).toBe(8);
    const labels = new Map(shuttleLabels.map(item => [item.text, item.center]));
    expect(labels.get("석계역")![2]).toBeCloseTo(labels.get("화랑대역")![2], 3);
    expect(labels.get("별내역")![2]).toBeGreaterThan(labels.get("화랑대역")![2] + 8);
    expect(labels.get("2-2")![2]).toBeLessThan(south.z - 5);
  });

  it("lets a visitor approach from the road and enter a queue lane without crossing its rails", () => {
    const approach = reaches(landmarks.fountain, { x: -166.4, z: 550.3 });
    const forecourt = reaches(approach, { x: -175.55, z: 562.52 });
    reaches(forecourt, startingView("shuttle"));
    reaches(startingView("shuttle"), landmarks.shuttle);
    const entry = reaches(local(-5.5, -1.4), local(-5.5, 0.85));
    const inside = reaches(entry, local(3.9, 0.85));
    const rail = walk(inside, local(3.9, 3.1));
    expect(Math.hypot(rail.x - inside.x, rail.z - inside.z)).toBeLessThan(0.30);
    reaches(inside, entry);
    reaches(entry, local(-5.5, -1.4));
  });

  it("connects the roadside to the north tactile sidewalk and separates the planting bed", () => {
    const road = reaches(startingView("shuttle"), local(7.5, -1.5));
    const bend = reaches(road, local(8.4, 0.55));
    const sidewalk = reaches(bend, local(17.4, -2.9));
    expect(heightAt(bend)).toBeGreaterThan(heightAt(road));
    expect(heightAt(sidewalk)).toBeCloseTo(0.135, 3);
    const bed = local(17.4, -0.25);
    const blocked = walk(sidewalk, bed);
    expect(Math.hypot(blocked.x - bed.x, blocked.z - bed.z)).toBeGreaterThan(0.8);
    const end = reaches(sidewalk, local(29.45, -7.60));
    expect(heightAt(end)).toBeCloseTo(0.135, 3);
    const northRoad = reaches(end, local(31.45, -8.4));
    expect(heightAt(northRoad)).toBeLessThan(0.10);
    reaches(northRoad, end);
    reaches(end, sidewalk);
    reaches(sidewalk, bend);
    reaches(bend, road);
  });

  it("climbs the visible south garden steps in both directions", () => {
    const bottom = local(-10.35, 1.61);
    const middle = reaches(bottom, local(-10.35, 3.78));
    const upper = reaches(middle, local(-10.35, 6.33));
    expect(heightAt(bottom)).toBeCloseTo(0.046, 3);
    expect(heightAt(middle)).toBeCloseTo(0.60, 3);
    expect(heightAt(upper)).toBeCloseTo(1.16, 3);
    reaches(upper, middle);
    reaches(middle, bottom);
  });

  it.each([-11.6, -10.465, -9.3])("crosses the former landing edge at %f and returns", u => {
    const start = local(u, 0), end = local(u, 9);
    let p = start;
    for (const direction of [1, -1]) {
      for (let i = 0; i < 180; i++) {
        const prev = heightAt(p);
        p = moveOnCampus(p, direction * (end.x - start.x) / 180, direction * (end.z - start.z) / 180);
        expect(Math.abs(heightAt(p) - prev)).toBeLessThanOrEqual(0.15);
      }
      const target = direction === 1 ? end : start;
      expect(Math.hypot(p.x - target.x, p.z - target.z)).toBeLessThan(0.005);
      expect(heightAt(p)).toBeCloseTo(direction === 1 ? 1.44 : 0, 3);
    }
  });

  it("continues around the bend, with no side entry through the risers", () => {
    const landing = local(-10.465, 6.8);
    const top = reaches(landing, local(-9.3, 12.1));
    expect(heightAt(top)).toBeCloseTo(2, 3);
    reaches(top, landing);
    reaches(top, local(-9.3, 18.2));
    expect(heightAt(walk(landing, local(-12.8, 6.8)))).toBeCloseTo(1.16, 3);
  });
});
