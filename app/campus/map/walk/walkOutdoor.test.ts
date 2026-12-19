import { describe, expect, it } from "vitest";
import geography from "./campus-geometry.json";
import { moveOnCampus } from "./campusGround";
import { futsalEntrance } from "./futsalEntrance";
import { complexSunkenOpening } from "./complexSunkenEntrance";
import { pavingAlong } from "./pavementFinish";
import { walkingGroundHeight } from "./walkSurface";
import { eastShoreTrees } from "./walkScenery";
import { distanceToEdge, insideRing } from "./groundMovement";
import { drawOutdoor, outdoorFootprints, outdoorPosts, outdoorSurfaceHeight, paulStairs } from "./walkOutdoor";
import { frame, type Frame, type MeshLayer, WorldMesh } from "./worldMesh";

const mesh = new WorldMesh();
drawOutdoor(mesh);
const geometry = mesh.finish();

function elevations(x: number, z: number, radius: number, layer: MeshLayer) {
  const values: number[] = [];
  for (const batch of geometry.ranges) {
    if (batch.layer !== layer) continue;
    for (let i = batch.start * 3; i < (batch.start + batch.count) * 3; i += 3) {
      if (Math.hypot(geometry.positions[i] - x, geometry.positions[i + 2] - z) < radius)
        values.push(geometry.positions[i + 1]);
    }
  }
  return values;
}

describe("outdoor landmarks", () => {
  it("takes the red course past the terrace tables and stops the upper tiles at the stair edge", () => {
    const [left, right] = complexSunkenOpening;
    const origin = { x: -0.5, z: 418.8 };
    for (const paving of [pavingAlong("brick", origin, { x: -3.3, z: 435.3 }), pavingAlong("slab", left, right)]) {
      const range = geometry.ranges.find(r => r.layer === "ground" && r.paving?.pattern === paving.pattern &&
        r.paving.frame.every((v, i) => v === paving.frame[i]));
      expect(range).toBeDefined();
      const { start, count } = range!;
      const points = Array.from({ length: count }, (_, i) => ({
        x: geometry.positions[(start + i) * 3], z: geometry.positions[(start + i) * 3 + 2],
      }));
      if (paving.frame[0] === origin.x) {
        expect(points.some(({ x, z }) => z === 430 && Math.abs(x + 3.43) < 0.001)).toBe(true);
        expect(points.every(p => outdoorFootprints.every(f => !insideRing(p.x, p.z, f.points)))).toBe(true);
      } else {
        for (const edge of [left, right]) expect(points.some(p => Math.hypot(p.x - edge.x, p.z - edge.z) < 0.001)).toBe(true);
      }
    }
  });

  it("renders finite triangles, with the fountain in its rotary and the medallion on walkable Solomon Square", () => {
    expect(geometry.positions.length).toBe(geometry.colors.length);
    expect(geometry.positions.length % 9).toBe(0);
    expect(geometry.positions.every(Number.isFinite)).toBe(true);
    expect(Math.max(...elevations(-143.45, 552.25, 1.2, "solid"))).toBeGreaterThan(5);
    expect(outdoorFootprints.some(b => insideRing(-150.6, 552.25, b.points))).toBe(true);
    expect(elevations(-80, 454, 10, "ground").length).toBeGreaterThan(150);
    expect(outdoorFootprints.some(b => insideRing(-80, 454, b.points))).toBe(false);
    expect(outdoorSurfaceHeight(-80, 454)).toBe(0);
  });

  it("connects the south sidewalk to Paul Hall's outdoor basement landing without gaps through the guards", () => {
    const at = frame(...paulStairs.at, paulStairs.yaw);
    const point = (u: number, d: number) => {
      const [x, , z] = at(u, 0, d);
      return { x, z };
    };
    const apron = point(-0.8, -0.92), halfway = point(-0.8, paulStairs.run / 2), landing = point(-0.8, 6.65);
    const grade = walkingGroundHeight(apron.x, apron.z);
    expect(grade).toBeCloseTo(0.055);
    expect(walkingGroundHeight(halfway.x, halfway.z) - grade).toBeCloseTo(-1.3);
    expect(walkingGroundHeight(landing.x, landing.z) - grade).toBeCloseTo(-2.6);
    let reached = apron;
    for (const target of [halfway, landing, halfway, apron]) {
      reached = moveOnCampus(reached, target.x - reached.x, target.z - reached.z);
      expect(Math.hypot(reached.x - target.x, reached.z - target.z)).toBeLessThan(0.02);
    }
    const outside = point(-10, 4.2), inside = point(-7, 4.2);
    const stopped = moveOnCampus(outside, inside.x - outside.x, inside.z - outside.z);
    expect(Math.hypot(stopped.x - inside.x, stopped.z - inside.z)).toBeGreaterThan(2);
    expect(Math.min(...elevations(landing.x, landing.z, 10, "stairwell"))).toBeLessThan(-2.5);
    expect(elevations(landing.x, landing.z, 10, "solid").every(y => y >= 0)).toBe(true);
  });

  it("keeps the east shore walk open and the western pavilion on its mapped shore", () => {
    expect(outdoorPosts.some(p => Math.hypot(p.x + 770, p.z - 330) < 2)).toBe(true);
    expect(Math.max(...elevations(-769.9, 330, 3, "solid"))).toBeGreaterThan(3);
    expect(outdoorPosts.every(p => Math.hypot(p.x + 676, p.z - 325.7) > 1)).toBe(true);
    expect(outdoorFootprints.some(b => insideRing(-676, 325.7, b.points))).toBe(false);
    expect(elevations(-341.6, 440.7, 5, "solid").length).toBeGreaterThan(50);
  });

  it("walks the mapped lakeside trail through each bend without meeting a rope or a post", () => {
    const road = geography.roads.find(r => r.id === 478968062 && r.nodes.some(n => n[0] === 4721396250))!;
    const start = road.nodes.findIndex(n => n[0] === 4721396250), end = road.nodes.findIndex(n => n[0] === 10281591099);
    const path = road.nodes.slice(start, end + 1).map(([, x, z]) => ({ x, z }));
    const bankPosts = outdoorPosts.filter(p => p.x > -730 && p.x < -670);
    expect(bankPosts.length).toBeGreaterThan(12);
    for (const p of bankPosts) {
      const clearance = Math.min(...path.slice(1).map((b, i) => distanceToEdge(p, path[i], b)));
      expect(clearance - p.radius).toBeGreaterThan(road.width / 2 + 0.65);
    }
    const water = geography.greenery.find(a => a.kind === "water")!.nodes.map(([, x, z]) => ({ x, z }));
    for (const tree of eastShoreTrees) {
      expect(insideRing(tree.x, tree.z, water)).toBe(false);
      const clearance = Math.min(...path.slice(1).map((b, i) => distanceToEdge(tree, path[i], b)));
      expect(clearance - tree.radius).toBeGreaterThan(road.width / 2 + 0.65);
    }
    const pavilionApproach = [{ x: -777.5, z: 329 }, { x: -773.6, z: 327.9 }, { x: -771.0, z: 329.4 }, { x: -769.97, z: 329.96 }];
    for (const route of [path, [...path].reverse(), pavilionApproach, [...pavilionApproach].reverse()]) {
      let position = route[0];
      for (const target of route.slice(1)) {
        position = moveOnCampus(position, target.x - position.x, target.z - position.z);
        expect(position.x).toBeCloseTo(target.x, 4);
        expect(position.z).toBeCloseTo(target.z, 4);
      }
    }
    expect(moveOnCampus({ x: -676, z: 317 }, -8, 0).x).toBeGreaterThan(-679);
  });

  it("supports the north-east lake deck at its modeled height and preserves its water boundary", () => {
    const target = frame(-685.3, 344.8, -Math.PI / 2 + 0.025);
    const point = (u: number, v: number) => {
      const [x, , z] = target(u, 0, v);
      return { x, z };
    };
    const apron = point(0, -3.6), transition = point(0, -0.8), deck = point(0, 4);
    const approach = [{ x: -681.4, z: 342.5 }, apron, transition, deck, point(0, 20.2), point(-5.9, 20.2)];
    let position = approach[0];
    for (const next of approach.slice(1)) {
      position = moveOnCampus(position, next.x - position.x, next.z - position.z);
      expect(position.x).toBeCloseTo(next.x, 4);
      expect(position.z).toBeCloseTo(next.z, 4);
    }
    expect(outdoorSurfaceHeight(apron.x, apron.z)).toBeCloseTo(0.045);
    expect(outdoorSurfaceHeight(transition.x, transition.z)).toBeGreaterThan(0.10);
    expect(walkingGroundHeight(deck.x, deck.z) - walkingGroundHeight(apron.x, apron.z)).toBeCloseTo(0.155);
    const water = point(-13, 20.2);
    const stopped = moveOnCampus(position, water.x - position.x, water.z - position.z);
    expect(Math.hypot(stopped.x - water.x, stopped.z - water.z)).toBeGreaterThan(4);
  });

  it("draws the track around open turf and the nets in their own two court areas", () => {
    expect(elevations(19, 332, 24, "ground")).toHaveLength(0);
    expect(elevations(-34, 347, 10, "ground").length).toBeGreaterThan(0);
    for (const [x, z] of [[-270.8, 719.3], [34, 619.2]]) {
      expect(elevations(x, z, 12, "solid").some(y => y > 1)).toBe(true);
      expect(elevations(x, z, 19, "ground").some(y => y > 0.06)).toBe(true);
    }
  });

  it("connects both sides of the gym and pine avenue crossings to the adjacent paving", () => {
    for (const route of [
      [{ x: -57.1, z: 368.3 }, { x: -55.1, z: 376.4 }, { x: -53.2, z: 384.2 }, { x: -47.4, z: 385.5 }],
      [{ x: -147.5, z: 374 }, { x: -142.4, z: 375.7 }, { x: -138, z: 378.3 }, { x: -133.3, z: 379.25 }, { x: -129, z: 380.4 }],
    ]) {
      for (const points of [route, [...route].reverse()]) {
        let p = points[0];
        for (const target of points.slice(1)) {
          p = moveOnCampus(p, target.x - p.x, target.z - p.z);
          expect(p.x).toBeCloseTo(target.x, 3);
          expect(p.z).toBeCloseTo(target.z, 3);
        }
      }
    }
    // Both ends of the longer crossing are visible beyond the old short paint.
    expect(elevations(-57, 369, 2.2, "terrain").some(y => y > 0.1)).toBe(true);
    expect(elevations(-53, 383.8, 2.2, "ground").some(y => y > 0.07)).toBe(true);
  });

  it("places basketball hoops north of the two futsal goals and keeps the east-side gate and public lane passable", () => {
    const basket = frame(79.4, 374.3, -0.285), futsal = frame(88.3, 343.8, -0.285);
    const pos = (at: Frame, right: number, forward: number) => {
      const [x, , z] = at(right, 0, forward);
      return { x, z };
    };
    for (const end of [-1, 1]) {
      const hoop = pos(basket, 0, end * (12.3 - 1.22)), goal = pos(futsal, 0, end * 14.65);
      expect(elevations(hoop.x, hoop.z, 0.45, "solid").some(y => Math.abs(y - 3.05) < 0.01)).toBe(true);
      expect(Math.max(...elevations(goal.x, goal.z, 1.65, "solid"))).toBeCloseTo(2.09);
    }
    for (const route of [
      [{ x: 96.1, z: 383.9 }, { x: 102.5, z: 365.1 }, { x: 109.6, z: 344.2 }],
      [pos(futsal, 9.7, 17.9), pos(futsal, 9.7, 9.45), pos(futsal, 0, 9.45)],
    ]) {
      let p = route[0];
      for (const target of route.slice(1)) {
        p = moveOnCampus(p, target.x - p.x, target.z - p.z);
        expect(p.x).toBeCloseTo(target.x, 3);
        expect(p.z).toBeCloseTo(target.z, 3);
      }
    }
    const apron = pos(futsal, 9.7, 0), inside = pos(futsal, 0, 0);
    const stopped = moveOnCampus(apron, inside.x - apron.x, inside.z - apron.z);
    expect(Math.hypot(stopped.x - inside.x, stopped.z - inside.z)).toBeGreaterThan(8.9);
  });

  it("walks between the public lane and the south terrace landing on all six treads, beside the closed field gate", () => {
    const from = futsalEntrance.start, toe = futsalEntrance.approach[2], at = frame(toe.x, toe.z, from.yaw);
    const sample = (u: number, d: number) => {
      const [x, , z] = at(u, 0, d);
      return { x, z };
    };
    const treads = Array.from({ length: 6 }, (_, i) => sample(0, (i + 0.5) * 1.85 / 6));
    for (const [i, p] of treads.entries()) expect(walkingGroundHeight(p.x, p.z)).toBeCloseTo((i + 1) * 0.18);
    const path = [{ x: 109.6, z: 344.2 }, { x: 114, z: 340.1 }, from, ...treads, futsalEntrance.landing];
    for (const route of [path, [...path].reverse()]) {
      let p = route[0];
      for (const goal of route.slice(1)) {
        p = moveOnCampus(p, goal.x - p.x, goal.z - p.z);
        expect(p.x).toBeCloseTo(goal.x, 3);
        expect(p.z).toBeCloseTo(goal.z, 3);
      }
    }
    expect(walkingGroundHeight(futsalEntrance.landing.x, futsalEntrance.landing.z)).toBeCloseTo(1.08);
    for (const [start, target] of [[sample(-3.4, -1), sample(-3.4, 1)], [sample(1.8, 1.65), sample(0, 1.65)],
      [sample(2.15, -2.4), sample(2.15, 0)]]) {
      const p = moveOnCampus(start, target.x - start.x, target.z - start.z);
      expect(Math.hypot(target.x - p.x, target.z - p.z)).toBeGreaterThan(0.9);
    }
  });
});
