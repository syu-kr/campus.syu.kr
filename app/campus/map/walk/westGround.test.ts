import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { beltTrunks } from "./canopyBelts";
import { edenRodemFixtures, edenRodemPavement, rodemLaneLevel } from "./edenRodemLane";
import { distanceToEdge, insideRing } from "./groundMovement";
import { drawMusicEntrance } from "./musicEntrance";
import { drawPenielEntrance } from "./penielEntrance";
import { drawRodemEntrance } from "./rodemEntrance";
import { drapeTerrain, terrainHeight } from "./terrain";
import { pavementHeightAt, walkingGroundHeight } from "./walkSurface";
import { drawWestGround, facultyLane, westGroundHeight } from "./westGround";
import { facultyWalk } from "./walkOutdoor";
import { drawWestParking } from "./westParking";
import { frame, WorldMesh } from "./worldMesh";

const mesh = new WorldMesh();
drawWestParking(mesh);
facultyWalk.draw(mesh, "brick", 0xb98671);
drawRodemEntrance(mesh);
drawPenielEntrance(mesh);
drawMusicEntrance(mesh);
drawWestGround(mesh);
const { ranges, positions } = mesh.finish();
const paved: WorldPoint[][] = [];
for (const r of ranges) {
  if (!r.paving || !["ground", "terrain"].includes(r.layer)) continue;
  for (let i = r.start * 3; i < (r.start + r.count) * 3; i += 9) {
    paved.push([i, i + 3, i + 6].map(j => ({ x: positions[j], z: positions[j + 2] })));
  }
}

function walk(a: WorldPoint, b: WorldPoint) {
  for (const [from, to] of [[a, b], [b, a]]) {
    const p = moveOnCampus(from, to.x - from.x, to.z - from.z);
    expect(Math.hypot(p.x - to.x, p.z - to.z), JSON.stringify([from, to])).toBeLessThan(0.01);
  }
}

function checkLine(a: WorldPoint, b: WorldPoint, offset = 0) {
  const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
  const point = (t: number) => ({ x: a.x + dx * t - dz * offset / length, z: a.z + dz * t + dx * offset / length });
  walk(point(0), point(1));
  const steps = Math.ceil(length / 0.05);
  for (let i = 0; i < steps; i++) {
    const { x, z } = point((i + 0.5) / steps);
    if (pavementHeightAt(x, z) <= 0 || !paved.some(r => insideRing(x, z, r))) {
      throw new Error(`Missing pavement or support at ${x}, ${z}`);
    }
  }
}

it("keeps the curved lane open on both sides without paving over the clearing", () => {
  const { points, width } = facultyLane;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    for (const offset of [-1.4, 0, 1.4]) checkLine(a, b, offset);
    expect(beltTrunks.every(t => distanceToEdge(t, a, b) > width / 2 + t.radius + 0.35)).toBe(true);
  }
  expect(westGroundHeight(-399, 421)).toBeUndefined();
});

it("joins the Rodem bend to the Eden road through the nine observed roadview positions", () => {
  // 1606, 1611, 1615, 1619, 1622, 1627, 1631, 1635, 1640. The western
  // woodland trail remains separate from this continuous asphalt lane.
  const route = [[-462.9,508.6], [-462.48,497.12], [-462.49,487.1], [-456.51,479.48],
    [-447.72,474.66], [-438.14,472.25], [-428.15,471.03], [-418.16,470.22],
    [-408.18,469.01], [-398.19,467.79], [-388.4,466.1], [-379.0,464.8]].map(([x,z]) => ({x,z}));
  for (let i = 1; i < route.length; i++) {
    const a = route[i-1], b = route[i];
    expect(pavementHeightAt(b.x, b.z)).toBe(rodemLaneLevel);
    for (const offset of [-0.75, 0, 0.75]) checkLine(a, b, offset);
  }
  expect(beltTrunks.some(p => insideRing(p.x, p.z, edenRodemPavement))).toBe(false);
  for (const [x,z] of [[-484.2,466.9], [-453.7,459.6], [-436.4,456.1]]) {
    expect(insideRing(x, z, edenRodemPavement)).toBe(false);
  }
});

it("follows the R49 dirt surface and both bevels where it crosses the lane edge", () => {
  for (const [x, z] of [[-484.2, 466.9], [-453.7, 459.6], [-436.4, 456.1], [-392.9, 461.7]])
    expect(pavementHeightAt(x, z)).toBe(0.023);
  // Middle of one straight kerb segment. Sample the bevels at half width.
  const x = (-418.42 - 408.35) / 2, z = (467.49 + 466.32) / 2;
  const length = Math.hypot(10.07, 1.17);
  for (const offset of [0.01, 0.15])
    expect(pavementHeightAt(x - offset * 1.17 / length, z - offset * 10.07 / length)).toBeCloseTo(0.062, 4);
});

it("keeps the roadside mirror, call post and both lamp bases solid", () => {
  for (const {points: [a,,b]} of edenRodemFixtures) {
    const x = (a.x + b.x)/2, z = (a.z + b.z)/2;
    const at = moveOnCampus({x: x + 1, z}, -1, 0);
    expect(Math.hypot(at.x - x, at.z - z)).toBeGreaterThan(0.35);
  }
});

it("follows the raised woodland curb past the gravel mouth without blocking either branch", () => {
  // At the gravel fan and across from the short red spur respectively.
  for (const [x, z] of [[-469.11, 487.88], [-433.37, 469.035]]) {
    expect(pavementHeightAt(x, z)).toBeCloseTo(rodemLaneLevel + 0.09, 4);
    expect(pavementHeightAt(x, z - 0.25)).toBe(0);
  }
  const bend = { x: -462.49, z: 487.1 }, fan = { x: -466.6, z: 488.6 };
  checkLine(bend, fan);
  checkLine(fan, { x: -471, z: 491.6 });
  checkLine({ x: -433.3, z: 469.4 }, { x: -433.3, z: 476.9 });
});

it("keeps the red spur on the north side and both bridge rails outside the lane", () => {
  expect(pavementHeightAt(-433.3, 476.25)).toBe(0.047);
  expect(pavementHeightAt(-433.3, 472)).toBe(rodemLaneLevel);
  expect(pavementHeightAt(-433.3, 467.7)).toBe(0);
  for (const sign of [-1, 1]) {
    const here = { x: -455.44, z: 402.55 };
    const stopped = moveOnCampus(here, sign * 3, -sign * 4);
    const distance = Math.hypot(stopped.x - here.x, stopped.z - here.z);
    expect(distance).toBeGreaterThan(1.7);
    expect(distance).toBeLessThan(2.1);
  }
});

it("keeps the faculty court paved between the grey junction and the red forecourt", () => {
  const route = [[-490.13,417.4], [-481.35,412.99], [-479.4,418.7], [-477,425],
    [-468,424.5], [-458.2,422], [-452,424]].map(([x,z]) => ({x,z}));
  for (let i = 1; i < route.length; i++) checkLine(route[i-1], route[i]);
  for (const p of route.slice(3)) expect(pavementHeightAt(p.x, p.z)).toBe(0.059);
  expect(westGroundHeight(-471,432)).toBeUndefined();
});

it("crosses the grey fork once and stays on brick between S8 and the faculty court", () => {
  checkLine({ x: -478, z: 410 }, { x: -478, z: 420 });
  checkLine({ x: -478, z: 420 }, { x: -470, z: 420 });
  checkLine({ x: -470, z: 420 }, { x: -463, z: 416 });
  expect(pavementHeightAt(-478, 413.33)).toBe(0.031);
  expect(pavementHeightAt(-473, 417)).toBe(0.031);
  for (const x of [-470, -466, -463, -460]) {
    for (let z = 415; z <= 420; z += 0.25) expect(pavementHeightAt(x, z)).toBe(0.059);
  }
  expect(westGroundHeight(-468, 413.4)).toBeUndefined();
});

it("keeps both sides of the forecourt and music junction paved across the old wedges", () => {
  for (const x of [-478, -476, -474]) checkLine({ x, z: 411 }, { x, z: 421 });
  for (const x of [-228, -226, -223, -219]) checkLine({ x, z: 607.75 }, { x, z: 598 });
});

it("joins the block aprons at Rodem and wraps around the Peniel pine", () => {
  checkLine({ x: -463, z: 525.9 }, { x: -454, z: 535.7 });
  checkLine({ x: -442.3, z: 567 }, { x: -432.4, z: 567 });
  for (const offset of [-0.45, 0, 0.45]) {
    checkLine({ x: -462.1, z: 525.8 }, { x: -459, z: 531.1 }, offset);
    checkLine({ x: -459, z: 531.1 }, { x: -453.7, z: 535.7 }, offset);
  }
  expect(moveOnCampus({ x: -437.9, z: 573.4 }, 4, 0).x).toBeLessThan(-436.5);
});

it("keeps the S8 brick bend clear of the back of the faculty stair bank", () => {
  const { points } = facultyWalk;
  for (let i = 1; i < points.length; i++) {
    for (const offset of [-0.85, 0, 0.85]) {
      const a = points[i - 1], b = points[i];
      const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
      for (let j = 1; j < 20; j++) {
        const x = a.x + dx * j / 20 - dz * offset / length;
        const z = a.z + dz * j / 20 + dx * offset / length;
        if (!facultyWalk.contains(x, z)) continue;
        const height = walkingGroundHeight(x, z);
        expect(height).toBeGreaterThanOrEqual(facultyWalk.height);
        expect(height).toBeLessThanOrEqual(0.059);
      }
    }
    checkLine(points[i - 1], points[i]);
  }
});

it("ascends and descends the visible faculty stairs with continuous support at the crest", () => {
  const at = frame(-443.98, 413.94, -0.665);
  for (const u of [-0.52, 0, 0.52]) {
    const point = (v: number) => {
      const [x, , z] = at(u, 0, v);
      return { x, z };
    };
    walk(point(-2), point(6.1));
    let last = 0;
    for (let i = 0; i <= 120; i++) {
      const { x, z } = point(i / 20);
      const height = walkingGroundHeight(x, z);
      expect(height - last).toBeLessThanOrEqual(0.27);
      expect(height).toBeGreaterThanOrEqual(last);
      last = height;
    }
    expect(last).toBeGreaterThan(2);
  }
});

it("raises the wooded ridge and east lake bank while keeping the unverified interior unpaved", () => {
  checkLine({ x: -288.1, z: 392.8 }, { x: -288, z: 398.5 });
  for (const offset of [-0.4, 0, 0.4]) {
    checkLine({ x: -291, z: 403.3 }, { x: -294.6, z: 405.05 }, offset);
    checkLine({ x: -294.6, z: 405.05 }, { x: -297.4, z: 406.42 }, offset);
  }
  expect(terrainHeight(-341.6, 440.7)).toBeGreaterThan(terrainHeight(-304, 410));
  expect(terrainHeight(-304, 410)).toBeGreaterThan(terrainHeight(-288, 398));
  expect(westGroundHeight(-306, 410)).toBeUndefined();
  expect(walkingGroundHeight(-667, 322) - walkingGroundHeight(-676, 322)).toBeGreaterThan(1);
  drapeTerrain([-390, 0, 440], [-332, 0, 482], [-280, 0, 393], (a, b, c) => {
    const x = (a[0] + b[0] + c[0]) / 3, z = (a[2] + b[2] + c[2]) / 3;
    expect((a[1] + b[1] + c[1]) / 3).toBeCloseTo(terrainHeight(x, z), 5);
  });
});
