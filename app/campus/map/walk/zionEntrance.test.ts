import { expect, it } from "vitest";
import geography from "./campus-geometry.json";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { createGroundMovement, distanceToEdge, insideRing } from "./groundMovement";
import { drawZionEntrance, zionEntrance, zionEntranceFootprints, zionEntranceHeight, zionRampApproach } from "./zionEntrance";
import { zionWestEntrance, zionWestEntranceHeight } from "./zionWestEntrance";
import { walkFromBuilding } from "./stops";
import { zionBuilding } from "./westernResidenceGeometry";
import { WorldMesh } from "./worldMesh";

const support = ({ x, z }: WorldPoint) => zionEntranceHeight(x, z) ?? 0.023;
const move = createGroundMovement({ minX: -790, maxX: 350, minZ: -50, maxZ: 755 },
  geography.boundary.map(([x, z]) => ({ x, z })), [zionBuilding, ...zionEntranceFootprints], [],
  (x, z, nextX, nextZ) => Math.abs(support({ x, z }) - support({ x: nextX, z: nextZ })) <= 0.27);

function walk(path: readonly WorldPoint[]) {
  let current = path[0];
  for (const target of path.slice(1)) {
    current = move(current, target.x - current.x, target.z - current.z);
    expect(Math.hypot(current.x - target.x, current.z - target.z), JSON.stringify({ current, target })).toBeLessThan(0.035);
  }
  return current;
}

it("aligns both sides of the zebra with the mapped road and reaches the glass door via the stairs", () => {
  const road = geography.roads.find(item => item.id === 968368474)!;
  const [a, b] = [8958925294, 8958925387].map(id => {
    const [, x, z] = road.nodes.find(node => node[0] === id)!;
    return { x, z };
  });
  const [start, across] = zionEntrance.approach;
  expect(distanceToEdge(start, a, b)).toBeCloseTo(road.width / 2 + 0.90, 1);
  expect(distanceToEdge(across, a, b)).toBeCloseTo(road.width / 2 + 0.42, 1);
  expect(support(across) - support(start)).toBeLessThan(0.03);
  const reached = walk(zionEntrance.approach);
  expect(support(reached)).toBeCloseTo(0.85);
  expect(insideRing(reached.x, reached.z, zionBuilding.points)).toBe(false);
  const againstGlass = move(reached, 2 * Math.sin(zionEntrance.start.yaw), 2 * Math.cos(zionEntrance.start.yaw));
  expect(Math.hypot(againstGlass.x - reached.x, againstGlass.z - reached.z)).toBeLessThan(0.2);
});

it("keeps the lower ramp, turning landing and upper ramp continuous up to the same door", () => {
  expect(walk(zionRampApproach)).toEqual({ x: expect.closeTo(zionEntrance.door.x), z: expect.closeTo(zionEntrance.door.z) });
  expect(support(zionRampApproach[3])).toBeCloseTo(0.036);
  expect(support(zionRampApproach[4])).toBeGreaterThan(0.2);
  expect(support(zionRampApproach[5])).toBeCloseTo(0.443);
  expect(support(zionRampApproach[6])).toBeCloseTo(0.443);
  expect(support(zionRampApproach[7])).toBeGreaterThan(0.6);
  expect(support(zionRampApproach[8])).toBeCloseTo(0.85);
});

it("renders the same distinct stair tread and ramp landing heights used by pedestrians", () => {
  const mesh = new WorldMesh();
  drawZionEntrance(mesh);
  const { positions, ranges } = mesh.finish();
  const solid = ranges.find(batch => batch.layer === "solid")!;
  const values = Array.from(positions.subarray(solid.start * 3, (solid.start + solid.count) * 3))
    .filter((_, index) => index % 3 === 1);
  for (let i = 1; i <= 6; i++) expect(values).toContainEqual(expect.closeTo(0.036 + (0.85 - 0.036) * i / 6, 5));
  expect(values).toContainEqual(expect.closeTo(0.443, 5));
  expect(positions.every(Number.isFinite)).toBe(true);
});

it("keeps the west stairs distinct from the shared alley and stops at their doors", () => {
  const { approach, door } = zionWestEntrance;
  expect(walkFromBuilding("zion")).toBe("zion");
  const bottom = approach.at(-2)!;
  const heights = Array.from({ length: 6 }, (_, i) =>
    zionWestEntranceHeight(door.x, bottom.z + 0.39 + i * 0.38));
  expect(heights).toEqual([0.39, 0.53, 0.67, 0.81, 0.95, 1.09].map(y => expect.closeTo(y, 3)));
  const againstDoor = moveOnCampus(door, 0, 2);
  expect(againstDoor.z - door.z).toBeLessThan(0.17);

  const crossing = { x: -320.7, z: 606.8 }, alley = { ...crossing, z: 634.8 };
  const end = moveOnCampus(crossing, 0, alley.z - crossing.z);
  expect(end.z).toBeCloseTo(alley.z, 3);
  const wall = moveOnCampus(end, 0, 5);
  expect(wall.z).toBeGreaterThan(end.z);
  expect(wall.z).toBeLessThan(635.95);
  expect(moveOnCampus(wall, 0, crossing.z - wall.z).z).toBeCloseTo(crossing.z, 3);
});
