import { expect, it } from "vitest";
import geometry from "./campus-geometry.json";
import { drawSupplementBuilding, drawSupplementDetails, supplementalBuildings } from "./buildingsSupplement";
import { buildings, landmarks, startingView } from "./campusWorld";
import { moveOnCampus } from "./campusGround";
import { greenhouseGrowingRange, greenhouseMain, greenhousePosts, greenhouseRearAddition, scienceOneServiceShed, workyardShed } from "./greenhouseGeometry";
import { northCourtKerbHeight } from "./eastParking";
import { insideRing } from "./groundMovement";
import { eastGateRoadFrame } from "./eastGate";
import { perimeterResidences } from "./perimeterResidences";
import { terrainHeight } from "./terrain";
import { drawWestMemorialExterior } from "./westBuildingExteriors";
import { openRing, ringArea, WorldMesh } from "./worldMesh";
import type { WorldPoint } from "./campusWorld";

const mapped = geometry.buildings.map(({ nodes, ...building }) => ({
  ...building, points: nodes.map(([, x, z]) => ({ x, z })),
}));

function intersects(first: WorldPoint[], second: WorldPoint[]) {
  function turn(a: WorldPoint, b: WorldPoint, p: WorldPoint) {
    return (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
  }
  return first.some(a => insideRing(a.x, a.z, second)) || second.some(b => insideRing(b.x, b.z, first))
    || first.some((a, i) => second.some((c, j) => {
      const b = first[(i + 1) % first.length], d = second[(j + 1) % second.length];
      return turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
    }));
}

it("keeps supplemental building IDs and footprints distinct from mapped buildings", () => {
  expect(supplementalBuildings.filter(b => b.sourceId)).toHaveLength(3);
  const ids = new Set(mapped.map(b => b.id));
  const mappedOutlines = buildings.filter(b => ids.has(b.id));
  for (const [i, roof] of supplementalBuildings.entries()) {
    expect(ids.has(roof.id)).toBe(false);
    ids.add(roof.id);
    expect(ringArea(openRing(roof.points))).toBeGreaterThan(25);
    expect(roof.version > 0).toBe(roof.sourceId !== null);
    for (const other of [...mappedOutlines, ...supplementalBuildings.slice(0, i)]) {
      expect(intersects(roof.points, other.points), `${roof.id} overlaps ${other.id}`).toBe(false);
    }
  }
});

it("places the public courtyard approach between the brick buildings", () => {
  const [areum] = supplementalBuildings;
  expect(insideRing(60.8, 566.8, areum.points)).toBe(true);
  for (const [x0, z0, x1, z1] of [[82, 548, 75, 558], [75, 558, 70, 577]]) {
    for (let t = 0; t <= 1; t += 0.02) {
      expect([...mapped, ...supplementalBuildings].some(b => insideRing(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, b.points))).toBe(false);
    }
  }
});

it("replaces the two estimated blocks with seven unique GIS exteriors and keeps the forecourt clear", () => {
  const at = (x: number, z: number) => buildings.filter(b => insideRing(x, z, b.points));
  expect(perimeterResidences).toHaveLength(7);
  for (const [x, z, id, area, height] of [
    [-530, 401, 8000000022, 155.17, 7.85], [-518, 396, 8000000008, 155.20, 7.85],
    [-501, 394, 8000000023, 154.23, 7.85], [-516, 335, 8000000009, 284.37, 8.4],
    [198, 386, 8000000024, 225.97, 8.01], [202, 368, 8000000025, 213.06, 8.01],
    [204, 352, 8000000026, 216.04, 8.01],
  ]) {
    const matches = at(x, z);
    expect(matches.map(b => b.id)).toEqual([id]);
    const b = matches[0], ring = openRing(b.points);
    expect(ringArea(ring)).toBeCloseTo(area, 2);
    expect(b.height).toBe(height);
    const mesh = new WorldMesh();
    mesh.batch("solid", ring[0]);
    expect(drawSupplementBuilding(mesh, b)).toBe(true);
    const y = mesh.finish().positions.filter((_, i) => i % 3 === 1);
    const peak = Math.max(...y);
    expect(peak - terrainHeight(ring[0].x, ring[0].z)).toBeCloseTo(height, 4);
    // One pyramid above the lower roof of each of the two blue-tiled buildings.
    if (id === 8000000025 || id === 8000000026) expect(y.filter(v => v === peak)).toHaveLength(4);
  }
  for (const [x, z] of [[-518, 404], [-526, 397], [-509, 396], [118, 576]]) expect(at(x, z)).toHaveLength(0);
  for (const [u, v] of [[6.83, 3.64], [0, 23.75], [-8.12, 35.4]]) {
    const [x, , z] = eastGateRoadFrame(u, 0, v);
    expect(at(x, z)).toHaveLength(0);
  }
});

it("stops at the corrected exteriors and leaves the southeast walking strip open", () => {
  for (const [x, z, dx, dz] of [
    [-518, 406, 0, -10], [-501, 406, 0, -12], [-535, 407, 0, -10],
    [-515, 349, 0, -15], [185, 387, 10, 0], [190, 373, 7, 0],
  ]) {
    const stop = moveOnCampus({ x, z }, dx, dz);
    expect(Math.hypot(stop.x - x, stop.z - z)).toBeGreaterThan(0.5);
    expect(Math.hypot(stop.x - x - dx, stop.z - z - dz)).toBeGreaterThan(1);
    expect(perimeterResidences.some(b => insideRing(stop.x, stop.z, b.points))).toBe(false);
  }
  const point = moveOnCampus({ x: 184.2, z: 341.1 }, 8.3, 0.82);
  expect(point.x).toBeCloseTo(192.5);
  expect(point.z).toBeCloseTo(341.92);
});

it("aligns the three Daniel roof decks above the plaza without filling the lower court", () => {
  for (const id of [381133970, 381133971, 381133972]) {
    const building = buildings.find(b => b.id === id)!;
    expect(building.height).toBeCloseTo(20.9);
    const mesh = new WorldMesh();
    mesh.batch("solid", building.points[0]);
    expect(drawSupplementBuilding(mesh, building)).toBe(true);
    const heights = mesh.finish().positions.filter((_, i) => i % 3 === 1);
    expect(heights.some(h => Math.abs(h - 20.9) < 0.001)).toBe(true);
    if (id === 381133972) expect(heights.some(h => Math.abs(h - 17.3) < 0.001)).toBe(true);
  }
});

it("keeps the multi-purpose hall crown below the neighboring church ridge", () => {
  const mesh = new WorldMesh();
  drawWestMemorialExterior(mesh);
  const { positions } = mesh.finish();
  const roof = positions.filter((_, i) => i % 3 === 1 && positions[i - 1] > -400);
  expect(Math.max(...roof)).toBeCloseTo(8.9);
});

it("builds distinct church, residence and glasshouse exteriors and leaves ordinary buildings to their renderer", () => {
  const mesh = new WorldMesh();
  const renderedIds = new Set([...supplementalBuildings.map(b => b.id), 1535572116, 1535572122, 382309965, 1019613106, 382309970, 381133967, 382309968,
    382309971, 1535572118, 381133970, 381133971, 381133972]);
  for (const building of buildings) {
    mesh.batch("solid", building.points[0]);
    expect(drawSupplementBuilding(mesh, building)).toBe(renderedIds.has(building.id));
  }
  drawSupplementDetails(mesh);
  const result = mesh.finish();
  expect(result.positions.length).toBeGreaterThan(0);
  expect(result.positions.every(Number.isFinite)).toBe(true);
  expect(result.ranges.every(range => ["solid", "ground", "terrain"].includes(range.layer))).toBe(true);
});

it("models the registered greenhouse with a high brick part and a separate low glazed range", () => {
  for (const [exterior, area, tallestVertex] of [
    [greenhouseMain, 268.70, 13.4], [greenhouseGrowingRange, 547.22, 10.628],
    [greenhouseRearAddition, 35.51, 4.4], [workyardShed, 193.88, 4.4], [scienceOneServiceShed, 28.02, 2.55],
  ] as const) {
    const building = buildings.find(b => b.id === exterior.id)!;
    expect(building.points).toEqual(exterior.points);
    expect(ringArea(openRing(building.points))).toBeCloseTo(area, 1);
    const mesh = new WorldMesh();
    mesh.batch("solid", building.points[0]);
    expect(drawSupplementBuilding(mesh, building)).toBe(true);
    const elevations = mesh.finish().positions.filter((_, i) => i % 3 === 1);
    expect(Math.max(...elevations)).toBeCloseTo(tallestVertex);
  }
});

function greenhouseVertices(id: number) {
  const mesh = new WorldMesh();
  mesh.batch("solid");
  drawSupplementBuilding(mesh, buildings.find(b => b.id === id)!);
  const { positions, colors } = mesh.finish();
  return Array.from({ length: positions.length / 3 }, (_, i) => ({
    x: positions[i * 3], y: positions[i * 3 + 1], z: positions[i * 3 + 2],
    r: colors[i * 3], g: colors[i * 3 + 1], b: colors[i * 3 + 2],
  }));
}

it("matches the thirteen glasshouse feet to their collisions and leaves all twelve gaps open", () => {
  const vertices = greenhouseVertices(greenhouseGrowingRange.id);
  const feet = vertices.filter(v => Math.abs(v.y - 0.13) < 0.001);
  expect(greenhousePosts).toHaveLength(13);
  for (const [i, post] of greenhousePosts.entries()) {
    expect(northCourtKerbHeight(post.x, post.z)).toBeCloseTo(0.13);
    const corners = feet.filter(v => Math.hypot(v.x - post.x, v.z - post.z) < 0.24);
    expect(new Set(corners.map(v => [v.x, v.z].join(","))).size).toBe(4);
    // Approach both supports from inside each bay. A missing collider
    // lets the camera reach the centre of the drawn foot.
    if (!i) continue;
    const previous = greenhousePosts[i - 1];
    const mid = { x: (previous.x + post.x) / 2, z: (previous.z + post.z) / 2 };
    for (const p of [previous, post]) {
      const hit = moveOnCampus(mid, p.x - mid.x, p.z - mid.z);
      const gap = Math.hypot(hit.x - p.x, hit.z - p.z);
      expect(gap).toBeGreaterThanOrEqual(0.35 + p.radius - 0.001);
      expect(gap).toBeLessThan(0.35 + p.radius + 0.22);
    }
    const through = moveOnCampus({ x: mid.x - 0.12, z: mid.z + 1 }, 0.12, -1.3);
    expect(through.x).toBeCloseTo(mid.x, 3);
    expect(through.z).toBeCloseTo(mid.z - 0.3, 3);
  }
});

it("puts the dark end of row two towards the east and the pale band only on row three", () => {
  const ridge = (id: number) => greenhouseVertices(id).filter(v => v.y > 3.09);
  const second = ridge(8000000007);
  expect(second.some(v => v.x < -48 && v.r > 150)).toBe(true);
  expect(second.some(v => v.x > -32 && v.r < 85)).toBe(true);
  expect(second.some(v => v.x > -36 && v.r > 150)).toBe(false);
  expect(ridge(8000000010).some(v => v.x > -43 && v.x < -42 && v.r > 180)).toBe(true);
  expect(ridge(8000000011).some(v => v.r > 180)).toBe(false);
});

it("keeps a single round pane above the eastern glass and two upper openings along the west lane", () => {
  const glass = greenhouseVertices(greenhouseMain.id).filter(v => v.b > v.r + 22 && v.y > 9);
  const east = glass.filter(v => v.x > -69 && v.z > 660 && v.z < 674);
  expect(east.length).toBeGreaterThan(0);
  expect(east.every(v => Math.hypot(v.x + 67.37, v.z - 662.47, v.y - 10.98) < 0.75)).toBe(true);
  const west = glass.filter(v => v.x < -81 && v.z < 674);
  expect(new Set(west.map(v => v.z)).size).toBe(4);
  expect(west.every(v => v.z < 665)).toBe(true);
});

it("routes the woodshop stop along the lane beside the confirmed shed", () => {
  const start = startingView("woodshop"), stop = landmarks.woodshop;
  const points = [start, { x: -90.1, z: 689.5 }, stop];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const reached = moveOnCampus(a, b.x - a.x, b.z - a.z);
    expect(reached.x).toBeCloseTo(b.x, 2);
    expect(reached.z).toBeCloseTo(b.z, 2);
  }
});

it("renders registered peaks at the wood workshop and food lab and applies the neighboring height", () => {
  for (const [id, height] of [[8000000005, 5.5], [8000000004, 8.1]]) {
    const building = buildings.find(item => item.id === id)!;
    expect(building.height).toBe(height);
    const mesh = new WorldMesh();
    mesh.batch("solid", building.points[0]);
    expect(drawSupplementBuilding(mesh, building)).toBe(true);
    const elevations = mesh.finish().positions.filter((_, i) => i % 3 === 1);
    expect(Math.max(...elevations)).toBeCloseTo(height);
  }
  expect(buildings.find(item => item.id === 382309985)?.height).toBe(7.7);
});
