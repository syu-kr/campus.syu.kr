import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { drawEastParking } from "./eastParking";
import { insideRing } from "./groundMovement";
import { museumEntrance } from "./museumEntrance";
import { studentStoreEntrance } from "./studentStoreEntrance";
import { outdoorPaths } from "./walkOutdoor";
import { pavementHeightAt } from "./walkSurface";
import { WorldMesh } from "./worldMesh";

function walkBothWays(a: WorldPoint, b: WorldPoint, level?: number) {
  for (const [from, to] of [[a, b], [b, a]]) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const n = Math.ceil(Math.hypot(dx, dz) / 0.025);
    let current = from;
    for (let i = 0; i < n; i++) {
      current = moveOnCampus(current, dx / n, dz / n);
      if (level !== undefined) expect(pavementHeightAt(current.x, current.z)).toBeCloseTo(level, 3);
    }
    expect(Math.hypot(current.x - to.x, current.z - to.z)).toBeLessThan(0.02);
  }
}

it("keeps all three Daum audit lines on the raised sidewalk in either direction", () => {
  walkBothWays({ x: 93.846, z: 564.185 }, { x: 96.931, z: 566.906 }, 0.145);
  walkBothWays({ x: 94.26, z: 563.51 }, { x: 97.2, z: 566.16 }, 0.145);
  walkBothWays({ x: 93.45, z: 564.83 }, { x: 96.67, z: 567.62 }, 0.145);
});

it("keeps the recessed Arum window apron and the west art door linked to the parking surface", () => {
  walkBothWays({ x: 67.067, z: 565.70 }, { x: 69.187, z: 567.223 }, 0.045);
  walkBothWays({ x: -127.738, z: 619.002 }, { x: -129.36, z: 623.31 }, 0.043);
});

it("keeps the beds, lawn lantern and Science III landing returns solid", () => {
  for (const [x, z, tx, tz] of [
    [-131.31, 619.82, -131.31, 622.52],
    [56.84, 411.23, 56.84, 412.62],
    [100.76, 471.3, 104.11, 473.48],
    [105.60, 463.83, 108.96, 466.01],
  ]) {
    const end = moveOnCampus({ x, z }, tx - x, tz - z);
    expect(Math.hypot(end.x - tx, end.z - tz)).toBeGreaterThan(0.25);
    expect(Math.hypot(end.x - x, end.z - z)).toBeGreaterThan(0.48);
  }
});

it("covers all nine annex bars and the spaces between them with asphalt", () => {
  const mesh = new WorldMesh();
  drawEastParking(mesh);
  const { positions, ranges } = mesh.finish();
  const asphalt: WorldPoint[][] = [];
  for (const r of ranges.filter(r => r.paving?.pattern === 1)) {
    for (let i = r.start * 3; i < (r.start + r.count) * 3; i += 9) {
      if (positions[i] < -20 || positions[i] > 18) continue;
      asphalt.push([0, 3, 6].map(j => ({ x: positions[i + j], z: positions[i + j + 2] })));
    }
  }
  const d = Math.hypot(11.3, 3.66);
  for (let i = 0; i <= 90; i++) for (const offset of [-1.01, 0, 1.01]) {
    const x = -14.35 + 11.3 * i / 90 - offset * 3.66 / d;
    const z = 579.70 + 3.66 * i / 90 + offset * 11.3 / d;
    expect(asphalt.some(ring => insideRing(x, z, ring))).toBe(true);
  }
});

it("keeps both complex approaches outside the sunken court and rounds both ramp corners", () => {
  walkBothWays({ x: 71, z: 441.8 }, { x: 56, z: 438.15 }, 0.15);
  // The former x=21 line crosses the museum wall. Approach the same
  // landing along the actual bend beneath the overhead link.
  const approach = [
    { x: 21, z: 400.1 }, { x: 28.38, z: 405.4 }, { x: 29.22, z: 411.9 },
    { x: 29.65, z: 416.05 }, { x: 29.1, z: 419.8 }, { x: 24.5, z: 422.4 },
    { x: 21, z: 423.3 },
  ];
  for (let i = 1; i < approach.length; i++) walkBothWays(approach[i-1], approach[i], 0.061);
  expect(moveOnCampus({ x: 56, z: 438.15 }, -18, -3.85).x).toBeGreaterThan(50);
  // A long movement can slide along the curved wall. It must deflect
  // east around the museum rather than passing through x=21.
  const deflected = moveOnCampus(approach[0], 0, 7);
  expect(deflected.x).toBeGreaterThan(21.3);
  expect(deflected.z).toBeLessThan(406.2);
  expect(moveOnCampus({ x: 21, z: 400 }, 0, 28).z).toBeLessThan(424);
  expect(moveOnCampus(approach[6], 0, 5).z).toBeLessThan(424);
  walkBothWays({ x: 39, z: 478.5 }, { x: 42, z: 481.7 }, 0.145);
  walkBothWays({ x: 46.7, z: 472.6 }, { x: 52.6, z: 464.9 }, 0.145);
});

it("climbs the timber deck by the stairs and keeps the side and track rails solid", () => {
  walkBothWays({ x: 3.6, z: 390.5 }, { x: 2.39, z: 386.3 });
  expect(pavementHeightAt(2.39, 386.3)).toBeCloseTo(0.64);
  expect(moveOnCampus({ x: 3, z: 392 }, 0, -15).z).toBeGreaterThan(382);
  expect(moveOnCampus({ x: 10, z: 395 }, 0, -17).z).toBeGreaterThan(389);
});

it("climbs the faculty steps up to the screen while keeping the bank out of the route", () => {
  const start = { x: -232.94, z: 685.2 };
  const top = moveOnCampus(start, -4.76, 12.3);
  expect(top.z).toBeGreaterThan(695);
  expect(top.z).toBeLessThan(696.2);
  expect(pavementHeightAt(top.x, top.z)).toBeCloseTo(1.65);
  walkBothWays(start, top);
  expect(moveOnCampus({ x: -262, z: 688 }, 0, 26).z).toBeLessThan(694);
});

it("follows Newstart's south frontage past the posts without joining the wooded entrance", () => {
  walkBothWays({ x: 143, z: 338.4 }, { x: 165, z: 340.4 }, 0.045);
  expect(pavementHeightAt(151, 342)).toBeCloseTo(0.045);
  expect(pavementHeightAt(151, 349)).toBe(0);
});

const s15 = outdoorPaths.S15.points.map(([x, z]) => ({ x, z }));

it("walks from CU along S15 and back through the southern junction to the museum door", () => {
  const south = s15[0];
  const corner = { x: -7.26, z: 394.96 }, curb = { x: -3.43, z: 392.68 };
  const route = [...studentStoreEntrance.approach].reverse().concat(
    s15, s15.slice(0, -1).reverse(), corner, curb, museumEntrance.approach);
  let current = route[0];
  for (const target of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
    current = moveOnCampus(current, target.x - current.x, target.z - current.z);
    expect(Math.hypot(current.x - target.x, current.z - target.z)).toBeLessThan(0.005);
  }

  // The CU apron has its own 45 mm level before the museum's 61 mm blocks.
  expect(pavementHeightAt(south.x, south.z)).toBeCloseTo(0.045);
  walkBothWays(south, corner);
  walkBothWays(corner, curb, 0.061);
  walkBothWays(curb, museumEntrance.approach[0], 0.061);
  // The former start is still against the shop wall.
  const stop = moveOnCampus(south, -11 - south.x, 395 - south.z);
  expect(Math.hypot(stop.x + 11, stop.z - 395)).toBeGreaterThan(0.35);
});

it("admits every 25 cm S15 midpoint from all four directions regardless of paving height", () => {
  for (let i = 1; i < s15.length; i++) {
    const a = s15[i - 1], dx = s15[i].x - a.x, dz = s15[i].z - a.z;
    const count = Math.ceil(Math.hypot(dx, dz) / 0.25);
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count, x = a.x + dx * t, z = a.z + dz * t;
      for (const [u, v] of [[0.025, 0], [-0.025, 0], [0, 0.025], [0, -0.025]]) {
        const p = moveOnCampus({ x: x - u, z: z - v }, u, v);
        expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(1e-6);
      }
    }
  }
});

it("leaves the gym ramp outside the shelters", () => {
  expect(moveOnCampus({ x: -110.6, z: 363 }, 0, -5).z).toBeGreaterThan(360);
  walkBothWays({ x: -84.66, z: 351.02 }, { x: -96.32, z: 347.43 });
});
