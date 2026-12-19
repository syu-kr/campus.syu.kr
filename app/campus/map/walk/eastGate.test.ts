import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { roads, startingView, type WorldPoint } from "./campusWorld";
import { eastGateLabels, eastGateOuterJoin, eastGatePavementHeight, eastGateRoadFrame, eastGateRoadId, eastGateSchoolRoadEdge } from "./eastGate";
import { insideRing } from "./groundMovement";
import { createScene } from "./scene";

function point(u: number, v: number) {
  const [x, , z] = eastGateRoadFrame(u, 0, v);
  return { x, z };
}

it("walks straight between the paired gate fins and under the canopy from the street view", () => {
  const start = startingView("eastGate");
  const dx = 46 * Math.sin(start.yaw), dz = 46 * Math.cos(start.yaw);
  const end = moveOnCampus(start, dx, dz);
  expect(end.x).toBeCloseTo(start.x + dx, 2);
  expect(end.z).toBeCloseTo(start.z + dz, 2);
});

it("keeps both sidewalks open past the gatehouse and level through the school-road join", () => {
  for (const side of [-1, 1]) {
    const start = point(4.96 * side, -3), end = point(4.96 * side, 12);
    const reached = moveOnCampus(start, end.x - start.x, end.z - start.z);
    expect(reached.x).toBeCloseTo(end.x, 2);
    expect(reached.z).toBeCloseTo(end.z, 2);
    const pavement = point(4.4 * side, 1), road = point(2.4 * side, 1);
    expect(eastGatePavementHeight(pavement.x, pavement.z)).toBeCloseTo(0.145);
    expect(eastGatePavementHeight(road.x, road.z)).toBe(0);
  }
  const northWalk = point(3.1, 41.1);
  expect(eastGatePavementHeight(northWalk.x, northWalk.z)).toBeCloseTo(0.145);
});

it("stops at the small curb rail beside the guardhouse window", () => {
  const start = point(4.96, 3.17), road = point(2.8, 3.17);
  const stop = moveOnCampus(start, road.x - start.x, road.z - start.z);
  expect(Math.hypot(stop.x - road.x, stop.z - road.z)).toBeGreaterThan(1);
});

it("keeps walkers outside the checkpoint island and both sets of gate fins", () => {
  for (const [u, v] of [[0, 23.75], [-6.8, 0.11], [6.8, 0.11]]) {
    const target = point(u, v), start = point(u === 0 ? -2.4 : u * 0.60, v);
    const reached = moveOnCampus(start, target.x - start.x, target.z - start.z);
    expect(Math.hypot(target.x - reached.x, target.z - reached.z)).toBeGreaterThan(0.6);
  }
});

it("joins the outer OSM asphalt and the surveyed red school road without a gap", () => {
  const { positions, ranges } = createScene();
  const asphalt: WorldPoint[][] = [];
  for (const range of ranges.filter(r => r.layer === "ground" || r.layer === "terrain")) {
    const end = (range.start + range.count) * 3;
    for (let i = range.start * 3; i < end; i += 9) {
      const y = positions[i + 1];
      if (Math.min(Math.abs(y - 0.023), Math.abs(y - 0.024), Math.abs(y - 0.038)) > 0.00001) continue;
      asphalt.push([i, i + 3, i + 6].map(j => ({ x: positions[j], z: positions[j + 2] })));
    }
  }
  const paved = (p: WorldPoint) => asphalt.some(ring => insideRing(p.x, p.z, ring));
  const source = roads.find(r => r.id === eastGateRoadId)!;
  const origin = point(0, 0), forward = point(0, 1);
  const station = (p: WorldPoint) => (p.x - origin.x) * (forward.x - origin.x) + (p.z - origin.z) * (forward.z - origin.z);
  for (const v of [eastGateOuterJoin - 0.6, eastGateOuterJoin, eastGateOuterJoin + 0.6]) {
    const i = source.points.findIndex(p => station(p) >= v);
    const a = source.points[i - 1], b = source.points[i];
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    const t = (v - station(a)) / (station(b) - station(a));
    for (const side of [-2.98, 0, 2.98]) {
      expect(paved({ x: a.x + t * dx + side * dz / length, z: a.z + t * dz - side * dx / length })).toBe(true);
    }
  }
  // Check both sides of the old seam against the corrected road axis.
  for (const v of [-28.6, -28, -27.4]) {
    for (const u of [-2.98, 0, 2.98]) expect(paved(point(0.81 + u, v))).toBe(true);
  }
  const [south, north] = eastGateSchoolRoadEdge;
  for (const t of [0.15, 0.5, 0.85]) {
    const x = south.x + t * (north.x - south.x), z = south.z + t * (north.z - south.z);
    for (const d of [-0.3, 0.3]) {
      expect(paved({ x: x + d * (forward.x - origin.x), z: z + d * (forward.z - origin.z) })).toBe(true);
    }
  }
  expect(paved(point(-7.6, 34))).toBe(false);
});

it("shows both fence fronts on entry and keeps the lane and tactile strips open", () => {
  const start = startingView("eastGate");
  const signs = eastGateLabels.filter(label => ["친구", "5부제", "금연"].includes(label.text));
  expect(signs).toHaveLength(3);
  for (const sign of signs) {
    const dx = sign.center[0] - start.x, dz = sign.center[2] - start.z;
    const depth = dx * Math.sin(start.yaw) + dz * Math.cos(start.yaw);
    const offset = dx * Math.cos(start.yaw) - dz * Math.sin(start.yaw);
    expect(depth).toBeGreaterThan(1);
    expect(Math.sign(offset)).toBe(sign.text === "금연" ? 1 : -1);
    expect(dx * sign.right[1] - dz * sign.right[0]).toBeLessThan(0);
    expect(Math.abs(offset) / depth).toBeLessThan(0.81);
  }
  expect(eastGatePavementHeight(start.x, start.z)).toBe(0);
  for (const u of [-5, -1.4, 1.9, 5.4]) {
    const a = point(u, -23.6), b = point(u, -2.6);
    const result = moveOnCampus(a, b.x - a.x, b.z - a.z);
    expect(Math.hypot(result.x - b.x, result.z - b.z)).toBeLessThan(0.005);
  }
});

it("stops at the central rails and both banner fences without blocking the footway", () => {
  for (const u of [-7.52, 0.33, 7.52]) {
    const a = point(u - (u > 3 ? 1.5 : -1.5), -15.2), b = point(u, -15.2);
    const result = moveOnCampus(a, b.x - a.x, b.z - a.z);
    expect(Math.hypot(result.x - b.x, result.z - b.z)).toBeGreaterThan(0.29);
  }
});
