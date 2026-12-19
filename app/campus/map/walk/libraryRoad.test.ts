import { expect, it } from "vitest";
import { moveOnCampus } from "./campusGround";
import type { WorldPoint } from "./campusWorld";
import { libraryRoadFrame, libraryRoadYaw, promenadeLabels, promenadeTrunks } from "./libraryPromenade";
import { libraryIsland, libraryRoadLabels, libraryRoadPosts, drawLibraryRoad } from "./libraryRoad";
import { solomonFixturePosts } from "./plazaFixtures";
import { pavementHeightAt } from "./walkSurface";
import { frame, WorldMesh } from "./worldMesh";

function pass(start: WorldPoint, end: WorldPoint) {
  const p = moveOnCampus(start, end.x - start.x, end.z - start.z);
  expect(Math.hypot(p.x - end.x, p.z - end.z)).toBeLessThan(0.005);
}

it("keeps through traffic clear of the four plaza posts and the rounded island", () => {
  const approach = { x: -113.9, z: 461.6 }, branch = { x: -92.1, z: 473.4 };
  pass(approach, branch);
  pass(branch, approach);
  pass(approach, { x: -108.6, z: 471.2 });
  pass({ x: -108.6, z: 471.2 }, { x: -121.5, z: 508.4 });
  expect(solomonFixturePosts.filter(p => p.radius === 0.084 && p.x < -100)
    .every(p => p.z > 461.6 && p.x > -110)).toBe(true);
  const nose = libraryIsland.points[6];
  const hit = moveOnCampus({ x: nose.x, z: nose.z - 2 }, 0, 2);
  expect(Math.hypot(hit.x - nose.x, hit.z - nose.z)).toBeGreaterThan(0.34);
});

it("separates the two library panels at the median and adds no step to the paint", () => {
  const mesh = new WorldMesh();
  drawLibraryRoad(mesh);
  const { positions, ranges } = mesh.finish();
  const lanes = new Set<string>();
  for (const range of ranges.filter(r => r.layer === "ground")) {
    for (let j = range.start; j < range.start + range.count; j++) {
      const [x, y, z] = positions.subarray(j * 3, j * 3 + 3);
      if (Math.abs(y - 0.063) > 1e-5) continue;
      expect(pavementHeightAt(x, z)).toBe(0);
      if (z < 450) lanes.add("plaza");
      else {
        const u = ((x + 108.6) * 37.2 + (z - 471.2) * 12.9) / Math.hypot(37.2, 12.9);
        expect(u <= -4.42 || u >= -2.34).toBe(true);
        lanes.add(u < -4 ? "south" : "north");
      }
    }
  }
  expect(lanes).toEqual(new Set(["plaza", "north", "south"]));
});

it("places separate posts outside the zebra and preserves the entrance to the parking apron", () => {
  expect(libraryRoadLabels.map(l => l.text)).toEqual(["20", "천천히", "SLOW", "P"]);
  expect(libraryRoadLabels[0].groundAnchor).toBe(libraryRoadLabels[1].groundAnchor);
  pass({ x: -131.9, z: 504.8 }, { x: -118.9, z: 509.3 });
  const at = frame(-133, 530.45, Math.atan2(-3.9, 11));
  const point = (u: number) => {
    const [x, , z] = at(u, 0, 7);
    return { x, z };
  };
  pass(point(3.5), point(15));
  pass(point(15), point(3.5));
  for (const post of libraryRoadPosts) {
    const hit = moveOnCampus({ x: post.x, z: post.z - 1 }, 0, 1);
    expect(post.z - hit.z).toBeGreaterThan(0.35);
  }
});

it("keeps the clock on the median and a clear approach on both sides of it", () => {
  const point = (u: number, v: number) => {
    const [x, , z] = libraryRoadFrame(u, 0, v);
    return { x, z };
  };
  expect(promenadeLabels.filter(l => l.surface === "clockFace")).toHaveLength(2);
  const [a, b] = promenadeLabels;
  expect(a.right[0]).toBeCloseTo(-b.right[0]);
  const post = { x: (a.center[0] + b.center[0]) / 2, z: (a.center[2] + b.center[2]) / 2 };
  const start = point(0, 36.25);
  const end = moveOnCampus(start, post.x - start.x, post.z - start.z);
  expect(Math.hypot(end.x - post.x, end.z - post.z)).toBeGreaterThan(0.64);
  for (const u of [-6.8, 0]) pass(point(u, 3), point(u, 62));
  for (const v of [38.6, 39.4, 40.2]) pass(point(-11, v), point(2.7, v));
});

it("leaves the dial above the near banner in the corrected LA08 sightline", () => {
  const mesh = new WorldMesh();
  drawLibraryRoad(mesh);
  const { positions } = mesh.finish();
  const [x, y, z] = promenadeLabels[0].center;
  const forward = (dx: number, dz: number) => dx * Math.sin(libraryRoadYaw) + dz * Math.cos(libraryRoadYaw);
  // Kakao 1212021738, projected to this model at walking eye height.
  const eyeX = -120.49, eyeZ = 497.94, eyeY = 1.8;
  const d = forward(x - eyeX, z - eyeZ);
  const [poleX, , poleZ] = libraryRoadFrame(-3.91, 0, 34.45);
  const front = forward(poleX - eyeX, poleZ - eyeZ);
  const lineX = eyeX + (x - eyeX) * front / d, lineZ = eyeZ + (z - eyeZ) * front / d;
  expect(Math.hypot(lineX - poleX, lineZ - poleZ)).toBeGreaterThan(0.6);
  let top = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const [vx, vy, vz] = positions.subarray(i, i + 3);
    const delta = Math.hypot(vx - poleX, vz - poleZ);
    if (delta > 0.2 && delta < 1 && vy < 5) top = Math.max(top, vy);
  }
  expect(top).toBeGreaterThan(3);
  expect(top).toBeLessThan(eyeY + (y - 0.55 - eyeY) * front / d);
});

it("keeps the opposing bowl planters solid and clear of both library landings", () => {
  const bowls = promenadeTrunks.filter(p => p.radius === 0.48);
  expect(bowls).toHaveLength(2);
  for (const p of bowls) {
    const hit = moveOnCampus({x: p.x - 1.7, z: p.z}, 1.7, 0);
    expect(p.x - hit.x).toBeGreaterThan(0.79);
  }
  const [x, , z] = libraryRoadFrame(-11, 0, 39.4);
  const [u, , v] = libraryRoadFrame(5.18, 0, 39.4);
  pass({x, z}, {x: u, z: v});
  pass({x: u, z: v}, {x, z});
});
