import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { drawScienceThreeParking } from "./scienceThreeParking";
import { scienceThreeEntrance, scienceThreeRampApproach, scienceThreeUpperStair } from "./scienceThreeEntrance";
import { pavementHeightAt } from "./walkSurface";
import { frame, WorldMesh } from "./worldMesh";

function walk(route: readonly WorldPoint[]) {
  let current = route[0];
  for (const next of route.slice(1)) {
    current = moveOnCampus(current, next.x - current.x, next.z - current.z);
    expect(Math.hypot(current.x - next.x, current.z - next.z)).toBeLessThan(0.04);
  }
}

const spot = (side: number, s: number) => ({ x: 72.62 - 0.6 * s + side * 0.8, z: 445.28 + 0.8 * s + side * 0.6 });

it.each([3.6, 4.2, 4.8])("keeps the full Science III to Education walk at grade, offset %sm", side => {
  for (const sign of [1, -1]) {
    const s = sign === 1 ? 21 : 44;
    const end = spot(side, s + sign * 23);
    let p = spot(side, s);
    let previous = pavementHeightAt(p.x, p.z);
    expect(previous).toBeCloseTo(sign === 1 ? 0.145 : 0.13);
    for (let step = 0; step < 460; step++) {
      p = moveOnCampus(p, -0.03 * sign, 0.04 * sign);
      const h = pavementHeightAt(p.x, p.z);
      expect(Math.abs(h - previous)).toBeLessThan(0.0001);
      previous = h;
    }
    expect(previous).toBeCloseTo(sign === 1 ? 0.13 : 0.145);
    expect(Math.hypot(end.x - p.x, end.z - p.z)).toBeLessThan(0.005);
  }
});

it("lands on blocks at the south crossing and follows Daniel Hall's curved wall on paving", () => {
  const at = frame(83.02, 426.2, Math.atan2(-7.6, 15.4));
  const [x, , z] = at(3.65, 0, 0);
  expect(pavementHeightAt(x, z)).toBeCloseTo(0.06);
  const [edgeX, , edgeZ] = at(4.95, 0, 0);
  expect(pavementHeightAt(edgeX, edgeZ)).toBeCloseTo(0.19);
  walk([{ x: 83.02, z: 426.2 }, { x, z }, { x: 83.02, z: 426.2 }]);
  const wall = [{ x: 56.55, z: 444 }, { x: 54.91, z: 449.8 }, { x: 51.65, z: 455.7 }, { x: 44.6, z: 461.3 }];
  for (const p of wall) expect(pavementHeightAt(p.x, p.z)).toBeCloseTo(0.15);
  walk(wall);
  walk(wall.reverse());
});

it("branches the northbound arrow left, then outlines two rows short of the rotary", () => {
  const mesh = new WorldMesh();
  drawScienceThreeParking(mesh);
  const { positions, colors } = mesh.finish();
  function painted(p: WorldPoint, yellow: boolean) {
    for (let i = 0; i < positions.length; i += 9) {
      if (Math.abs(positions[i + 1] - 0.053) > 0.001 || (colors[i + 2] < 120) !== yellow) continue;
      if (insideRing(p.x, p.z, [0, 3, 6].map(j => ({ x: positions[i + j], z: positions[i + j + 2] })))) return true;
    }
    return false;
  }
  expect(painted(spot(0.66, 24.57), false)).toBe(true);
  expect(painted(spot(2.02, 24.57), false)).toBe(false);
  for (const side of [-3.44, -2.03, 1.36, 2.84]) expect(painted(spot(side, 56), true)).toBe(true);
  for (const side of [-2.75, 2.1]) expect(painted(spot(side, 56), true)).toBe(false);
});

it("connects both outdoor approaches to the recessed glass door", () => {
  walk(scienceThreeEntrance.approach);
  walk(scienceThreeRampApproach);
  const { door, approach } = scienceThreeEntrance;
  const previous = approach.at(-2)!;
  const distance = Math.hypot(door.x - previous.x, door.z - previous.z);
  const stopped = moveOnCampus(door, (door.x - previous.x) / distance * 2, (door.z - previous.z) / distance * 2);
  expect(Math.hypot(stopped.x - door.x, stopped.z - door.z)).toBeLessThan(0.12);
});

it("shows three equal risers and a continuous outside ramp up to the same terrace", () => {
  const [road, from, to] = scienceThreeEntrance.approach;
  const startY = pavementHeightAt(from.x, from.z), terraceY = pavementHeightAt(to.x, to.z);
  expect(startY).toBeCloseTo(0.145);
  expect(pavementHeightAt(road.x, road.z)).toBe(0);
  const sample = (a: WorldPoint, b: WorldPoint, f: number) => pavementHeightAt(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f);
  const stairDepth = Math.hypot(to.x - from.x, to.z - from.z);
  for (let i = 0; i < 3; i++) {
    const treadMid = (1.5 + (i + 0.5) * 0.38) / stairDepth;
    expect(sample(from, to, treadMid)).toBeCloseTo(startY + (terraceY - startY) * (i + 1) / 3);
  }
  const [, , foot, head] = scienceThreeRampApproach;
  expect(pavementHeightAt(foot.x, foot.z)).toBeCloseTo(startY);
  expect(pavementHeightAt(head.x, head.z)).toBeCloseTo(terraceY);
  let previous = startY;
  for (let i = 1; i <= 16; i++) {
    const height = sample(foot, head, i / 16);
    expect(height).toBeGreaterThan(previous);
    expect(height - previous).toBeLessThan(0.04);
    previous = height;
  }
});

it("climbs the separate upper stair to its landing and returns to the lower plaza", () => {
  const { approach, start, stop } = scienceThreeUpperStair;
  walk(approach);
  walk([...approach].reverse());

  const [, plaza, stairFoot, midLanding] = approach;
  const height = ({ x, z }: WorldPoint) => pavementHeightAt(x, z);
  expect(height(plaza)).toBeCloseTo(0.519);
  expect(height(stairFoot)).toBeCloseTo(height(plaza));
  expect(height(midLanding) - height(plaza)).toBeCloseTo(1.704);
  expect(height(stop) - height(midLanding)).toBeCloseTo(1.704);

  const beyond = moveOnCampus(stop, Math.sin(start.yaw) * 3, Math.cos(start.yaw) * 3);
  expect(height(beyond)).toBeCloseTo(height(stop));
  expect(Math.hypot(beyond.x - stop.x, beyond.z - stop.z)).toBeLessThan(1.05);
});
