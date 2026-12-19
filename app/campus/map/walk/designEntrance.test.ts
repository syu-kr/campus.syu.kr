import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import { buildings, bounds, type WorldPoint, walkableBoundary } from "./campusWorld";
import { designEntrance, designEntranceFootprints, designEntranceHeight, designRoofEaveHeight, designSouthEntrance, designUpperEntrance, drawDesignEntrance, drawDesignRoof } from "./designEntrance";
import { createGroundMovement, insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { artDesignEastEntrance } from "./surveyedEntrances";
import { outdoorPaths } from "./walkOutdoor";
import { pavementHeightAt, walkingGroundHeight } from "./walkSurface";
import { WorldMesh } from "./worldMesh";

it("connects the lower east door to the campus road through a gradual apron", () => {
  const building = buildings.find(({ id }) => id === 382309967)!;
  const height = (x: number, z: number) => designEntranceHeight(x, z) ?? 0;
  const move = createGroundMovement(bounds, walkableBoundary, [building, ...designEntranceFootprints], [],
    (x, z, nextX, nextZ) => Math.abs(height(x, z) - height(nextX, nextZ)) <= 0.27);
  const { start, door, approach } = designEntrance;
  let position: WorldPoint = { x: -86.6, z: 629.7 };
  for (const stop of [{ x: -84.3, z: 640 }, start, ...approach.slice(1)]) {
    position = move(position, stop.x - position.x, stop.z - position.z);
    expect(Math.hypot(position.x - stop.x, position.z - stop.z)).toBeLessThan(0.05);
  }
  expect(height(start.x, start.z)).toBeCloseTo(0.035, 3);
  expect(height(door.x, door.z)).toBeCloseTo(0.36, 3);
  expect(insideRing(position.x, position.z, building.points)).toBe(false);
});

it("models the ground access, green bay shelters and upper enclosure in exterior layers", () => {
  const mesh = new WorldMesh();
  drawDesignEntrance(mesh);
  const { positions, ranges } = mesh.finish();
  expect(positions.every(Number.isFinite)).toBe(true);
  expect(ranges.some(range => range.layer === "ground")).toBe(true);
  expect(ranges.some(range => range.layer === "solid")).toBe(true);
  expect(designEntranceFootprints).toHaveLength(9);
  expect(designEntranceFootprints.some(f => insideRing(-95.6, 652.35, f.points))).toBe(true);
});

it("keeps both shelters outside Art & Design and both lower approaches clear", () => {
  const building = buildings.find(({ id }) => id === 382309965)!;
  const supports = designEntranceFootprints.slice(4, 8);
  for (const { points } of supports) {
    for (const p of points) expect(insideRing(p.x, p.z, building.points)).toBe(false);
  }
  const s9 = outdoorPaths.S9.points.map(([x, z]) => ({ x, z }));
  for (const stops of [s9, designSouthEntrance.approach, artDesignEastEntrance.approach]) {
    let from = stops[0];
    for (const to of [...stops.slice(1), ...stops.slice(0, -1).reverse()]) {
      from = moveOnCampus(from, to.x - from.x, to.z - from.z);
      expect(Math.hypot(from.x - to.x, from.z - to.z)).toBeLessThan(0.01);
    }
  }
  // A walker from the second bay cannot cut across the curved bed.
  expect(moveOnCampus({ x: -97.5, z: 644.3 }, -3, 0).x).toBeGreaterThan(-100);
});

it("ends S9 stone courses at the lower asphalt court without overriding the sill", () => {
  const mesh = new WorldMesh();
  drawDesignEntrance(mesh);
  const { positions, ranges } = mesh.finish();
  const ground = ranges.filter(r => r.layer === "ground" && r.paving);
  for (let i = 0; i <= 290; i++) {
    const x = -130 + i / 10, z = 646 + (x + 130) * 5 / 29;
    let rendered: number | undefined;
    for (const r of ground) {
      for (let j = r.start; j < r.start + r.count; j += 3) {
        const face = [j, j + 1, j + 2].map(k => ({ x: positions[3 * k], z: positions[3 * k + 2] }));
        if (insideRing(x, z, face)) rendered = positions[3 * j + 1];
      }
    }
    expect(rendered).toBeDefined();
    expect(walkingGroundHeight(x, z)).toBeCloseTo(rendered!, 3);
  }
  expect(walkingGroundHeight(-116.36, 648.35)).toBeCloseTo(0.039, 3);
  expect(walkingGroundHeight(-96, 655)).toBeCloseTo(0.039, 3);
  const { door } = designSouthEntrance;
  expect(walkingGroundHeight(door.x, door.z)).toBeCloseTo(0.13, 3);
});

it("keeps the barrel roof between the eaves and the registered building height", () => {
  const building = buildings.find(({ id }) => id === 382309967)!;
  const mesh = new WorldMesh();
  mesh.batch("solid", building.points[0]);
  drawDesignRoof(mesh);
  const roofHeights = mesh.finish().positions.filter((_, i) => i % 3 === 1);
  expect(Math.min(...roofHeights)).toBe(designRoofEaveHeight);
  expect(Math.max(...roofHeights)).toBe(building.height);
  expect(new Set(roofHeights).size).toBeGreaterThan(5);
});

it("walks behind the green bay shelters to the lower south door", () => {
  const building = buildings.find(({ id }) => id === 382309967)!;
  const height = (x: number, z: number) => designEntranceHeight(x, z) ?? 0;
  const move = createGroundMovement(bounds, walkableBoundary, [building, ...designEntranceFootprints], [],
    (x, z, nextX, nextZ) => Math.abs(height(x, z) - height(nextX, nextZ)) <= 0.27);
  const { approach, door } = designSouthEntrance;
  let position = approach[0];
  for (const stop of approach.slice(1)) {
    position = move(position, stop.x - position.x, stop.z - position.z);
    expect(Math.hypot(position.x - stop.x, position.z - stop.z)).toBeLessThan(0.04);
  }
  expect(height(door.x, door.z)).toBeCloseTo(0.13, 3);
  expect(insideRing(position.x, position.z, building.points)).toBe(false);
  expect(move(position, 0, 1.2).z - position.z).toBeLessThan(0.2);
});

it("keeps the square-paved terrace above the S9 approach to the arched door", () => {
  const mesh = new WorldMesh();
  drawDesignEntrance(mesh);
  const { positions, ranges } = mesh.finish();
  const { door } = designSouthEntrance;
  const pattern = pavingAlong("squareBlock", door).pattern;
  const terrace = ranges.find(r => r.layer === "solid" && r.paving?.pattern === pattern)!;
  const corners = [0, 1, 2, 5].map(i => {
    const k = (terrace.start + i) * 3;
    return { x: positions[k], y: positions[k + 1], z: positions[k + 2] };
  });
  expect(insideRing(door.x, door.z, corners)).toBe(true);
  expect(Math.min(...corners.map(p => p.y))).toBeGreaterThan(3);
  expect(pavementHeightAt(door.x, door.z)).toBeCloseTo(0.13, 3);
  expect(pavementHeightAt(-104.84, 650.34)).toBeLessThan(0.14);
});

it("reaches the upper door around the curved landing without crossing the lower entrance", () => {
  const { approach } = designUpperEntrance;
  const height = ({ x, z }: WorldPoint) => designEntranceHeight(x, z) ?? 0;
  let current = approach[0];
  for (const way of [approach, [...approach].reverse()]) {
    for (const target of way.slice(1)) {
      current = moveOnCampus(current, target.x - current.x, target.z - current.z);
      expect(Math.hypot(current.x - target.x, current.z - target.z)).toBeLessThan(0.01);
    }
  }
  expect(height(approach.at(-1)!)).toBeCloseTo(4.12);
  expect(height(designEntrance.door)).toBeCloseTo(0.36);
  const from = approach[4], to = approach[5];
  const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
  const across = moveOnCampus(middle, approach[6].x - to.x, approach[6].z - to.z);
  expect(Math.abs(height(across) - height(middle))).toBeLessThan(0.2);
});
