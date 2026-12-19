import { expect, it } from "vitest";
import { greenery } from "./campusWorld";
import { drapeTerrain, terrainHeight } from "./terrain";
import { WorldMesh, type Vertex } from "./worldMesh";

it("follows the surveyed DEM profile from the gate to the upper rotary and keeps the central campus datum", () => {
  const gate = terrainHeight(0, 0), junction = terrainHeight(0.5, 117.4);
  const upperAvenue = terrainHeight(-116.1, 320.6), rotary = terrainHeight(-148.9, 393.9);
  expect(rotary - gate).toBeCloseTo(13.1, 1);
  expect(junction - gate).toBeGreaterThan(4);
  expect(upperAvenue - junction).toBeGreaterThan(9);
  expect(rotary).toBe(0);
  expect(terrainHeight(-38.3, 447.7)).toBe(0);
  expect(terrainHeight(138.6, 574.8)).toBe(0);
  // Same grade under both kerbs at the entrance and through the bend.
  for (const [x, z] of [[0, 25], [-65, 223], [-116, 321]]) {
    expect(terrainHeight(x - 6, z)).toBeCloseTo(terrainHeight(x + 6, z), 6);
  }
});

it("drapes long approach surfaces onto the same grade walked by the camera", () => {
  const triangles: Vertex[][] = [];
  drapeTerrain([0, 0.023, -32], [-80, 0.023, 258], [-74, 0.023, 258], (a, b, c) => triangles.push([a, b, c]));
  expect(triangles.length).toBeGreaterThan(9);
  for (const [a, b, c] of triangles) {
    const x = (a[0] + b[0] + c[0]) / 3, z = (a[2] + b[2] + c[2]) / 3;
    expect((a[1] + b[1] + c[1]) / 3).toBeCloseTo(0.023 + terrainHeight(x, z), 6);
  }
});

it("retains one face across the diagonal of a level, raised cell", () => {
  const patches: Vertex[][] = [];
  drapeTerrain([1, 0.04, 1], [15, 0.04, 1], [14, 0.04, 15], (a, b, c, raised) => {
    expect(raised).toBe(true);
    patches.push([a, b, c]);
  });
  expect(patches).toHaveLength(1);
  for (const [x, y, z] of patches[0]) expect(y).toBeCloseTo(terrainHeight(x, z) + 0.04, 7);
});

it("retains one face across multiple level, raised rows and columns", () => {
  const face: [Vertex, Vertex, Vertex] = [[-730, 0.04, 325], [-712, 0.04, 325], [-728, 0.04, 343]];
  const patches: Vertex[][] = [];
  drapeTerrain(...face, (a, b, c, raised) => {
    expect(raised).toBe(true);
    patches.push([a, b, c]);
  });
  expect(patches).toHaveLength(1);
  expect(patches[0].map(([x, , z]) => [x, z])).toEqual(face.map(([x, , z]) => [x, z]));
  for (const [x, y, z] of patches[0]) expect(y).toBeCloseTo(terrainHeight(x, z) + 0.04, 7);
});

it("retains an off-grid vertical paving face such as a curb", () => {
  const face: [Vertex, Vertex, Vertex] = [[-200, 0, 500], [-200, 0.12, 500], [-195, 0.12, 500]];
  const patches: Vertex[][] = [];
  drapeTerrain(...face, (a, b, c, raised) => {
    expect(raised).toBe(false);
    patches.push([a, b, c]);
  });
  expect(patches).toEqual([face]);
});

it("retains one face across an inclined planar cell on the approach", () => {
  const patches: Vertex[][] = [];
  drapeTerrain([1, 0.04, 17], [15, 0.04, 17], [14, 0.04, 31], (a, b, c, raised) => {
    expect(raised).toBe(true);
    patches.push([a, b, c]);
  });
  expect(patches).toHaveLength(1);
  expect(terrainHeight(14, 31)).toBeGreaterThan(terrainHeight(1, 17));
  for (const [x, y, z] of patches[0]) expect(y).toBeCloseTo(terrainHeight(x, z) + 0.04, 7);
});

it("keeps one ground face when all crossed cells are at the campus datum", () => {
  const face: [Vertex, Vertex, Vertex] = [[-270, 0.04, 70], [-215, 0.04, 70], [-215, 0.04, 110]];
  const patches: Vertex[][] = [];
  drapeTerrain(...face, (a, b, c, raised) => {
    expect(raised).toBe(false);
    patches.push([a, b, c]);
  });
  expect(patches).toEqual([face]);
});

it("keeps a level face intact across the edge of the elevation survey", () => {
  const face: [Vertex, Vertex, Vertex] = [[-305, 0.04, 70], [-215, 0.04, 70], [-215, 0.04, 110]];
  const patches: Vertex[][] = [];
  drapeTerrain(...face, (a, b, c, raised) => {
    expect(raised).toBe(false);
    patches.push([a, b, c]);
  });
  expect(patches).toEqual([face]);
});

it("still subdivides a face whose flat vertices span raised terrain", () => {
  const face: [Vertex, Vertex, Vertex] = [[-148, 0.04, 96], [141, 0.04, 96], [140, 0.04, 136]];
  expect(face.every(([x, , z]) => terrainHeight(x, z) === 0)).toBe(true);
  const raisedPatches: Vertex[][] = [];
  drapeTerrain(...face, (a, b, c, raised) => {
    if (raised) raisedPatches.push([a, b, c]);
  });
  expect(raisedPatches.length).toBeGreaterThan(1);
});

it("rises up Unsan road while retaining the building datum and a level lake", () => {
  expect(terrainHeight(-480, 310)).toBe(0);
  expect(terrainHeight(-38, 448)).toBe(0);
  expect(terrainHeight(-501, 300)).toBeCloseTo(0, 1);
  expect(terrainHeight(-600, 260)).toBeGreaterThan(10);
  const water = greenery.find(a => a.kind === "water")!;
  for (const p of [...water.points, { x: -676, z: 325.7 }, { x: -769.9, z: 330 }]) {
    expect(terrainHeight(p.x, p.z)).toBeCloseTo(26.9, 6);
  }
});

it("clips a path to the same triangular surface supporting the camera across cell and campus boundaries", () => {
  const path: [Vertex, Vertex, Vertex] = [[-665, 0.023, 256], [-470, 0.023, 333], [-665, 0.023, 261]];
  const area = (a: Vertex, b: Vertex, c: Vertex) =>
    Math.abs((a[0] - b[0]) * (c[2] - b[2]) - (a[2] - b[2]) * (c[0] - b[0])) / 2;
  let total = 0, slopes = 0, flats = 0;
  drapeTerrain(...path, (a, b, c, raised) => {
    const x = (a[0] + b[0] + c[0]) / 3, z = (a[2] + b[2] + c[2]) / 3;
    expect((a[1] + b[1] + c[1]) / 3 - terrainHeight(x, z)).toBeCloseTo(0.023, 7);
    total += area(a, b, c);
    if (raised) slopes++; else flats++;
  });
  expect(slopes).toBeGreaterThan(10);
  expect(flats).toBeGreaterThan(0);
  expect(total).toBeCloseTo(area(...path), 7);
});

it("lifts rigid lakeside objects as a unit and separates the western terrain from the central basement rendering", () => {
  const mesh = new WorldMesh(), shore = { x: -676, z: 325.7 };
  mesh.batch("ground");
  mesh.triangle([-680, 0, 325], [-676, 0, 325], [-676, 0, 330], 0x668866);
  mesh.triangle([-40, 0, 445], [-38, 0, 445], [-38, 0, 448], 0x668866);
  mesh.batch("solid", shore);
  mesh.triangle([-676, 0, 325.7], [-677, 4, 325.7], [-675, 4, 325.7], 0x886644);
  const { positions, ranges } = mesh.finish();
  expect(ranges.map(r => r.layer)).toEqual(["ground", "terrain", "solid"]);
  const solid = ranges.find(r => r.layer === "solid")!;
  const base = positions[solid.start * 3 + 1];
  expect(base).toBeCloseTo(terrainHeight(shore.x, shore.z), 5);
  expect(positions[solid.start * 3 + 4] - base).toBeCloseTo(4, 5);
});
