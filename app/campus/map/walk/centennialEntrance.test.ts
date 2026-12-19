import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { centennialDoorThreshold, centennialEntrance, centennialEntranceHeight, centennialRampApproach } from "./centennialEntrance";
import { drawCentennialComplex } from "./centennialComplex";
import { centennialBodyFootprint, centennialBuildingOutline, centennialEastAxis, centennialNorthAxis } from "./centennialGeometry";
import { insideRing } from "./groundMovement";
import { centennialNorthEntrance, centennialNorthEntranceHeight, centennialNorthRampApproach, drawCentennialNorthEntrance } from "./centennialNorthEntrance";
import { walkingGroundHeight } from "./walkSurface";
import { frame, ringArea, WorldMesh } from "./worldMesh";

const { start, door, approach } = centennialEntrance;

function walk(path: readonly WorldPoint[]) {
  let current = path[0];
  for (const point of path.slice(1)) {
    current = moveOnCampus(current, point.x - current.x, point.z - current.z);
    expect(Math.hypot(point.x - current.x, point.z - current.z)).toBeLessThan(0.05);
  }
}

it("reaches the central glass door from the front court and stops at the glass", () => {
  walk(approach);
  const dx = Math.sin(start.yaw), dz = Math.cos(start.yaw);
  const stopped = moveOnCampus(door, dx * 3, dz * 3);
  const distance = Math.hypot(stopped.x - door.x, stopped.z - door.z);
  expect(distance).toBeLessThan(0.2);
});

it("supports five stairs while preserving a continuous alternate approach from the road", () => {
  walk(centennialRampApproach);
  const courtY = centennialEntranceHeight(start.x, start.z)!;
  const step = (centennialDoorThreshold - courtY) / 5;
  for (let i = 0; i < 5; i++) {
    const fromFoot = (i + 0.5) * 0.45;
    const x = approach[1].x + fromFoot * Math.sin(start.yaw);
    const z = approach[1].z + fromFoot * Math.cos(start.yaw);
    expect(centennialEntranceHeight(x, z)).toBeCloseTo(courtY + (i + 1) * step);
  }
  const low = centennialRampApproach[5], high = centennialRampApproach[6];
  const values = Array.from({ length: 31 }, (_, i) => {
    const t = i / 30;
    return centennialEntranceHeight(low.x + (high.x - low.x) * t, low.z + (high.z - low.z) * t)!;
  });
  expect(values[0]).toBeCloseTo(courtY);
  expect(values.at(-1)).toBeCloseTo(centennialDoorThreshold);
  for (let i = 1; i < values.length; i++) {
    expect(values[i] - values[i - 1]).toBeGreaterThanOrEqual(-1e-9);
    expect(values[i] - values[i - 1]).toBeLessThan(0.03);
  }
});

it("keeps the GIS eaves and the east colonnade distinct from the building body", () => {
  const { x, z, yaw, doorStation, linkFrom, linkTo, wallInset } = centennialEastAxis;
  const east = frame(x, z, yaw);
  const [px, , pz] = east((linkFrom + linkTo) / 2 - doorStation, 0, 1.9);
  const [wx, , wz] = east(linkTo + 0.9 - doorStation, 0, 1.9);
  expect(insideRing(px, pz, centennialBodyFootprint.points)).toBe(false);
  expect(insideRing(wx, wz, centennialBodyFootprint.points)).toBe(true);
  const [ax, , az] = east(-2.4, 0, -wallInset + 0.2);
  expect(insideRing(ax, az, centennialBuildingOutline)).toBe(true);
  expect(insideRing(ax, az, centennialBodyFootprint.points)).toBe(false);
  expect(Math.abs(ringArea(centennialBuildingOutline))).toBeCloseTo(3241.958, 2);
});

it("reaches the north glass door over either the stone step or the short left ramp", () => {
  const { start, door, approach } = centennialNorthEntrance;
  walk(approach);
  walk([...approach].reverse());
  walk(centennialNorthRampApproach);
  walk([...centennialNorthRampApproach].reverse());
  expect(walkingGroundHeight(door.x, door.z) - walkingGroundHeight(start.x, start.z)).toBeCloseTo(0.166, 3);

  const low = centennialNorthRampApproach[1], high = centennialNorthRampApproach[2];
  let previous = centennialNorthEntranceHeight(low.x, low.z)!;
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const next = centennialNorthEntranceHeight(low.x + t * (high.x - low.x), low.z + t * (high.z - low.z))!;
    expect(next).toBeGreaterThanOrEqual(previous);
    expect(next - previous).toBeLessThan(0.026);
    previous = next;
  }
  const blocked = moveOnCampus(door, Math.sin(start.yaw) * 2, Math.cos(start.yaw) * 2);
  expect(Math.hypot(blocked.x - door.x, blocked.z - door.z)).toBeLessThan(0.18);

  const mesh = new WorldMesh();
  drawCentennialNorthEntrance(mesh);
  const { positions } = mesh.finish();
  expect(positions.every(Number.isFinite)).toBe(true);
  for (const height of [0.045, 0.211, 0.215]) {
    expect(positions.some((value, index) => index % 3 === 1 && Math.abs(value - height) < 1e-5)).toBe(true);
  }
});

it("keeps the plate clear between paired pillars and stops beside the planted edge", () => {
  const { x, z, yaw } = centennialNorthAxis;
  const at = frame(x, z, yaw);
  function approach(u: number) {
    const [px, , pz] = at(u, 0, -5.8);
    const moved = moveOnCampus({ x: px, z: pz }, 4.3 * Math.sin(yaw), 4.3 * Math.cos(yaw));
    return Math.hypot(moved.x - px, moved.z - pz);
  }
  expect(approach(-3.24)).toBeCloseTo(4.3);
  expect(approach(-4.25)).toBeLessThan(3.2);
  expect(approach(-2)).toBeLessThan(3.2);
  expect(approach(3.5)).toBeLessThan(1.6);
});

it("recesses both north bays without opening a route through the international wing", () => {
  const [,, west, east] = centennialBuildingOutline;
  const yaw = -Math.atan2(west.z - east.z, west.x - east.x);
  const at = frame(east.x, east.z, yaw);
  const mesh = new WorldMesh();
  drawCentennialComplex(mesh);
  const { positions } = mesh.finish();
  for (const [u, back] of [[4.3, 1.14], [20.4, 0.68]]) {
    const [px, , pz] = at(u, 0, -1.25);
    const moved = moveOnCampus({ x: px, z: pz }, 3 * Math.sin(yaw), 3 * Math.cos(yaw));
    expect(Math.hypot(moved.x - px, moved.z - pz)).toBeLessThan(1);
    const [bx, , bz] = at(u, 0, back);
    const backVertices = [];
    for (let i = 0; i < positions.length; i += 3) {
      const dx = positions[i] - bx, dz = positions[i + 2] - bz;
      if (Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) < 0.001 && Math.hypot(dx, dz) < 1) {
        backVertices.push(positions[i + 1]);
      }
    }
    expect(Math.max(...backVertices) - Math.min(...backVertices)).toBeGreaterThan(4);
  }
});
