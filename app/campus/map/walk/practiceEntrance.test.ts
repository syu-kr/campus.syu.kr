import { expect, it } from "vitest";
import geography from "./campus-geometry.json";
import { createGroundMovement, insideRing } from "./groundMovement";
import { moveOnCampus } from "./campusGround";
import {
  drawPracticeEntrance, practiceEntranceApproach, practiceEntranceDoor, practiceEntranceFootprints,
  practiceEntranceHeight, practiceEntranceStart, practiceEntranceLabels,
  practiceOtherApproaches, practiceBuilding,
} from "./practiceEntrance";
import { WorldMesh } from "./worldMesh";
import { drawPracticeBuilding } from "./practiceFacade";

const boundary = geography.boundary.map(([x, z]) => ({ x, z }));
const building = practiceBuilding;

it("keeps the E05 ground pair and the small pair above the canopy apart from the two main window banks", () => {
  const mesh = new WorldMesh();
  mesh.batch("solid");
  drawPracticeBuilding(mesh);
  const { positions, colors } = mesh.finish();
  // Sample one triangle per pane by its lower-left corner. Look only at
  // full-height dark panes along each GIS edge, ignoring panel seams.
  function panes(edge: number, floor: number) {
    const a = building.points[edge], b = building.points[edge - 1];
    const dx = b.x - a.x, dz = b.z - a.z, width = Math.hypot(dx, dz);
    const stations: number[] = [];
    for (let i = 0; i < positions.length; i += 9) {
      const x = positions[i] - a.x, z = positions[i + 2] - a.z;
      const u = (x * dx + z * dz) / width, v = (x * dz - z * dx) / width;
      if (u <= 0 || u >= width || v <= 0 || v > 0.1 || colors[i] > 140) continue;
      const height = positions[i + 4] - positions[i + 1];
      if (Math.floor(positions[i + 1] / 5) !== floor || height < 1.3 || height > 2.1) continue;
      if (Math.hypot(positions[i + 3] - positions[i], positions[i + 5] - positions[i + 2]) < 0.01) stations.push(u);
    }
    return stations.sort((a, b) => a - b);
  }
  const low = panes(2, 0);
  expect(low).toHaveLength(2);
  expect(low[1]).toBeLessThan(4);
  for (const floor of [1, 2, 3, 4]) {
    const upper = panes(2, floor);
    expect(upper).toHaveLength(10);
    expect(upper[1]).toBeLessThan(1.6);
    expect(upper[2]).toBeGreaterThan(1.6);
    expect(upper[6] - upper[5]).toBeGreaterThan(5);
  }
  expect(panes(4, 0).length).toBeGreaterThan(2);
});

it("keeps the west glazing and mat in metres and the sign inside the canopy after the GIS fit", () => {
  const [a, b] = [building.points[3], building.points[2]];
  const dx = b.x - a.x, dz = b.z - a.z, span = Math.hypot(dx, dz);
  const local = (x: number, z: number) => ({
    u: ((x - a.x) * dx + (z - a.z) * dz) / span - span / 2,
    v: ((z - a.z) * dx - (x - a.x) * dz) / span,
  });
  const sign = practiceEntranceLabels.find(label => label.text === "창업교육센터")!;
  const lintel = local(sign.center[0], sign.center[2]);
  expect(lintel.u).toBeCloseTo(0);
  expect(lintel.v).toBeGreaterThan(-0.3);
  expect(sign.width).toBeGreaterThan(1.6);

  const mesh = new WorldMesh();
  drawPracticeEntrance(mesh);
  const { positions } = mesh.finish();
  const glass: number[] = [], mat: number[] = [], edge: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const { u, v } = local(positions[i], positions[i + 2]);
    const y = positions[i + 1];
    if (Math.abs(u) > span / 2 + 0.2) continue;
    if (Math.abs(v - lintel.v) < 0.002 && y > 2.5 && y < 2.6) glass.push(u);
    if (v < -2 && v > -3.2 && y > 0.18 && y < 0.45) mat.push(u);
    if (v < -1 && v > -1.5 && y > sign.center[1] + sign.height / 2 && y < 4) edge.push(u);
  }
  const extent = (samples: number[]) => Math.max(...samples) - Math.min(...samples);
  expect(extent(glass)).toBeGreaterThan(1.9);
  expect(extent(mat)).toBeCloseTo(1.38);
  expect(extent(edge)).toBeGreaterThanOrEqual(span);
});

it("sees the sign from the west pin and reaches the ramp on forward input without hitting the raised side", () => {
  const { x, z, yaw } = practiceEntranceStart;
  const { center, width } = practiceEntranceLabels.find(label => label.text === "창업교육센터")!;
  const distance = Math.hypot(center[0] - x, center[2] - z);
  const turn = Math.atan2(center[0] - x, center[2] - z) - yaw;
  expect(Math.abs(turn) + Math.atan2(width / 2, distance)).toBeLessThan(39 * Math.PI / 180);
  let point = { x, z }, height = 0;
  for (let i = 0; i < 80; i++) {
    point = moveOnCampus(point, 0.1 * Math.sin(yaw), 0.1 * Math.cos(yaw));
    const next = practiceEntranceHeight(point.x, point.z) ?? 0;
    expect(Math.abs(next - height)).toBeLessThan(0.015);
    height = next;
  }
  expect(height).toBeGreaterThan(0.05);
  const door = practiceEntranceDoor;
  expect(moveOnCampus(point, door.x - point.x, door.z - point.z))
    .toEqual({ x: expect.closeTo(door.x), z: expect.closeTo(door.z) });
});

it("keeps the fifth-floor pair above the north round windows and a clear strip above the door", () => {
  const mesh = new WorldMesh();
  mesh.batch("solid");
  drawPracticeBuilding(mesh);
  const { positions } = mesh.finish();
  const [a, b] = [building.points[5], building.points[4]];
  const dx = b.x - a.x, dz = b.z - a.z, width = Math.hypot(dx, dz);
  const endBays = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] - a.x, z = positions[i + 2] - a.z;
    const u = (x * dx + z * dz) / width, depth = (x * dz - z * dx) / width;
    if (depth > 0.025 && depth < 0.15 && u >= 37.7 && u < width) {
      endBays.push({ u, y: positions[i + 1], depth });
    }
  }
  const aboveRound = endBays.filter(p => p.u < 40.2 && Math.abs(p.depth - 0.05) < 0.001);
  expect(aboveRound.every(p => p.y >= 21 && p.y < 23)).toBe(true);
  expect(new Set(aboveRound.map(p => p.u.toFixed(2))).size).toBe(4);
  for (const y of [6, 11, 16, 21]) {
    const strip = endBays.filter(p => p.u > 45.4 && p.u < 47.7 && p.y >= y && p.y <= y + 0.83);
    expect(strip.some(p => p.depth > 0.11)).toBe(true);
    expect(strip.some(p => p.y > y + 0.20 && p.y < y + 0.64)).toBe(false);
  }
});

it("walks from the service lane to the existing practice building's raised entry without a step", () => {
  const move = createGroundMovement({ minX: -790, maxX: 350, minZ: -50, maxZ: 755 },
    boundary, [building, ...practiceEntranceFootprints], []);
  let current = practiceEntranceStart;
  const road = { x: -198.2, z: 633.5 };
  const approach = move(road, current.x - road.x, current.z - road.z);
  expect(Math.hypot(approach.x - current.x, approach.z - current.z)).toBeLessThan(0.01);
  for (const p of practiceEntranceApproach.slice(1)) {
    const next = move(current, p.x - current.x, p.z - current.z);
    expect(Math.hypot(next.x - p.x, next.z - p.z)).toBeLessThan(0.01);
    current = { ...current, ...next };
  }
  const [, rampFoot] = practiceEntranceApproach;
  expect(practiceEntranceHeight(rampFoot.x, rampFoot.z)).toBeUndefined();
  const samples = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    return practiceEntranceHeight(rampFoot.x + (current.x - rampFoot.x) * t,
      rampFoot.z + (current.z - rampFoot.z) * t) ?? 0;
  });
  expect(samples.at(-1)).toBeCloseTo(0.47);
  for (let i = 1; i < samples.length; i++) {
    expect(samples[i]).toBeGreaterThanOrEqual(samples[i - 1]);
    expect(samples[i] - samples[i - 1]).toBeLessThan(0.06);
  }
  const inside = move(current, -0.356, 0.934);
  expect(insideRing(inside.x, inside.z, building.points)).toBe(false);
});

it("renders the same ramp plane and door landing height used by walkers", () => {
  const mesh = new WorldMesh();
  drawPracticeEntrance(mesh);
  const { positions, ranges } = mesh.finish();
  const solid = ranges.find(batch => batch.layer === "solid")!;
  const offsets = [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33];
  const rendered = offsets.map(offset => positions[solid.start * 3 + offset + 1]);
  expect(rendered).toContainEqual(expect.closeTo(0.025, 5));
  expect(rendered).toContainEqual(expect.closeTo(0.495, 5));
  expect(practiceEntranceHeight(practiceEntranceDoor.x, practiceEntranceDoor.z)).toBeCloseTo(0.47);
  expect(positions.every(Number.isFinite)).toBe(true);
});

it("keeps the eight west stripes and the northern fire bay on continuous asphalt", () => {
  const mesh = new WorldMesh();
  drawPracticeEntrance(mesh);
  const { positions, colors, ranges } = mesh.finish();
  const points = Array.from({ length: positions.length / 3 }, (_, index) => ({
    x: positions[index * 3], y: positions[index * 3 + 1], z: positions[index * 3 + 2], blue: colors[index * 3 + 2],
  }));
  const apron: (typeof points)[] = [];
  for (let index = 0; index < points.length; index += 3) {
    const triangle = points.slice(index, index + 3);
    // The western strip meets the slightly higher bus-depot apron.
    if (triangle.every(({ y }) => Math.abs(y - 0.024) < 0.0001 || Math.abs(y - 0.036) < 0.0001)) apron.push(triangle);
  }
  const markings = ranges.filter(({ layer, paving }) => layer === "ground" && !paving)
    .flatMap(({ start, count }) => points.slice(start, start + count));
  const stripes = markings.filter(({ y }) => Math.abs(y - 0.034) < 0.0001);
  expect(stripes).toHaveLength(8 * 6);
  const bay = markings.filter(({ y }) => Math.abs(y - 0.041) < 0.0001);
  // 1212021375 looks along the lane, from the yellow 119 to the barred P.
  expect(bay.some(({ z, blue }) => z < 652 && blue < 100)).toBe(true);
  expect(bay.some(({ z, blue }) => z > 658 && blue > 180)).toBe(true);
  expect([...stripes, ...bay].every(point => apron.some(triangle => insideRing(point.x, point.z, triangle)))).toBe(true);
});

it("can walk both ways along the west fire bay past the end of the brick planter", () => {
  const south = { x: -202.77, z: 648.82 }, north = { x: -206.93, z: 659.75 };
  let point = south;
  for (const { x, z } of [north, south]) {
    point = moveOnCampus(point, x - point.x, z - point.z);
    expect(point.x).toBeCloseTo(x);
    expect(point.z).toBeCloseTo(z);
  }
});

it.each(Object.entries(practiceOtherApproaches))("connects the %s exterior approach to a closed threshold", (name, route) => {
  const [start, ...remaining] = route;
  let position = start;
  for (const next of remaining) {
    position = moveOnCampus(position, next.x - position.x, next.z - position.z);
    expect(Math.hypot(position.x - next.x, position.z - next.z),
      JSON.stringify({ name, next, reached: position })).toBeLessThan(0.14);
  }
  const expectedHeight = { south: 1.11, ramp: 1.11, lab: 0.96, service: 0.15, east: 0.93, north: 0.10 };
  expect(practiceEntranceHeight(position.x, position.z)).toBeCloseTo(expectedHeight[name as keyof typeof expectedHeight]);
  expect(insideRing(position.x, position.z, building.points)).toBe(false);
  const previous = route.at(-2)!;
  const beyond = moveOnCampus(position, 0.5 * (position.x - previous.x), 0.5 * (position.z - previous.z));
  expect(insideRing(beyond.x, beyond.z, building.points)).toBe(false);
  for (const next of route.slice(0, -1).reverse()) {
    position = moveOnCampus(position, next.x - position.x, next.z - position.z);
    expect(Math.hypot(position.x - next.x, position.z - next.z),
      JSON.stringify({ name, next, reached: position })).toBeLessThan(0.14);
  }
});

it("reaches the south ramp along the west drive between the surveyed buildings", () => {
  let position = { x: practiceEntranceStart.x, z: practiceEntranceStart.z };
  const approach = [{ x: -191.25, z: 628.3 }, { x: -181.2, z: 631.4 }, { x: -170.4, z: 635.05 },
    ...practiceOtherApproaches.ramp];
  for (const { x, z } of approach) {
    position = moveOnCampus(position, x - position.x, z - position.z);
    expect(position.x).toBeCloseTo(x);
    expect(position.z).toBeCloseTo(z);
  }
});
