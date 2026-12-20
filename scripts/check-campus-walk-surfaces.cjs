// Compare the drawn triangles to the same support function as the walking camera.
// Run with node scripts/check-campus-walk-surfaces.cjs [--check] [--details].
const assert = require("node:assert/strict");
require("ts-node").register({
  transpileOnly: true, skipProject: true,
  compilerOptions: { module: "Node16", moduleResolution: "Node16", target: "ES2022" },
});

const walk = name => require("../app/campus/map/walk/" + name);
const { roads, walkableBoundary } = walk("campusWorld");
const { insideRing } = walk("groundMovement");
const { moveOnCampus } = walk("campusGround");
const { eastGateRoadId, eastGateCenterline } = walk("eastGate");
const { westLakeTrailPoints } = walk("lakePaving");
const { outdoorPaths } = walk("walkOutdoor");
const { terrainHeight } = walk("terrain");
const { walkingGroundHeight } = walk("walkSurface");
const asphaltPattern = walk("pavementFinish").pavingAlong("asphalt", { x: 0, z: 0 }).pattern;
const { positions, colors, ranges } = walk("scene").createScene();
const cuts = [
  ["complexSunken", walk("complexSunkenEntrance").complexSunkenOpening],
  ["garage", walk("danielParkingEntrance").danielParkingOpening],
  ["theologyCourt", walk("theologyBasementEntrance").theologyBasementOpening],
];

// Keep the original R/S IDs. The current east gate exports the entire surveyed
// centreline, including the divider and checkpoint, not just the outer approach.
const lines = roads.map(({ id, points }, i) => ({
  key: "R" + i,
  points: id === eastGateRoadId ? eastGateCenterline : id === 1124331473 ? westLakeTrailPoints(points) : points,
}));
const approaches = {
  S0: walk("academicEntrances").samuelFrontWalk,
  S11: walk("animalLabEntrance").woodshopApproach,
  S12: walk("surveyedEntrances").artDesignFrontWalk,
  S13: walk("scienceOneEntrance").scienceOneTerraceWalk,
  S14: walk("educationEntrances").educationCornerWalk,
};
for (let i = 0; i <= 16; i++) {
  const key = "S" + i;
  lines.push({ key, points: approaches[key] ?? outdoorPaths[key].points.map(([x, z]) => ({ x, z })) });
}

// Spatial index in 8 m cells. Keep large triangles once, including the lawn.
const cell = n => Math.floor(n / 8);
const index = new Map(), broad = [];
for (const { start, count, layer, paving, finish } of ranges) {
  if (["sky", "shadow", "terrainShadow"].includes(layer)) continue;
  for (let i = 3 * start; i < 3 * (start + count); i += 9) {
    const x = positions[i], z = positions[i + 2];
    const u = positions[i + 3] - x, v = positions[i + 5] - z;
    const a = positions[i + 6] - x, b = positions[i + 8] - z;
    const det = u * b - v * a;
    if (Math.abs(det) < 1e-9) continue;
    const triangle = { x, z, u, v, a, b, det, i, layer, pattern: paving?.pattern ?? 0, finish };
    const west = cell(Math.min(x, x + u, x + a)), east = cell(Math.max(x, x + u, x + a));
    const south = cell(Math.min(z, z + v, z + b)), north = cell(Math.max(z, z + v, z + b));
    if ((east - west + 1) * (north - south + 1) > 80) {
      broad.push(triangle);
      continue;
    }
    for (let c = west; c <= east; c++) for (let r = south; r <= north; r++) {
      const key = c + "," + r;
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(triangle);
    }
  }
}

function hitsAt(x, z) {
  const hits = [];
  const nearby = index.get(cell(x) + "," + cell(z)) ?? [];
  for (const { x: x0, z: z0, u, v, a, b, det, i, layer, pattern, finish } of [...broad, ...nearby]) {
    const dx = x - x0, dz = z - z0;
    const f = (dx * b - dz * a) / det, g = (dz * u - dx * v) / det;
    if (f < -1e-7 || g < -1e-7 || f + g > 1.0000001) continue;
    const y = positions[i + 1] * (1 - f - g) + positions[i + 4] * f + positions[i + 7] * g;
    hits.push({ layer, pattern, finish, y, i });
  }
  return hits.sort((a, b) => a.i - b.i);
}

// Replay the old scanner on the same points for a like-for-like comparison.
function previousSurface(hits, foot) {
  let top;
  for (const hit of hits) {
    if (!["ground", "terrain", "solid"].includes(hit.layer)) continue;
    if (hit.layer === "solid" && (hit.y > foot + 0.08 || hit.y < foot - 0.25)) continue;
    if (top && hit.layer !== "ground" && top.layer !== "ground" && hit.y <= top.y) continue;
    top = hit;
  }
  return top;
}

function approachCount(x, z) {
  // Probe local contact only. A clear point does not prove route connectivity.
  return [[0.025, 0], [-0.025, 0], [0, 0.025], [0, -0.025]].filter(([dx, dz]) => {
    const to = moveOnCampus({ x: x - dx, z: z - dz }, dx, dz);
    return Math.hypot(to.x - x, to.z - z) <= 1e-6;
  }).length;
}

const mm = m => Math.round(m * 1000);

// Surveyed marks only. The RGB values are from the shaded mesh, not a
// screenshot. The final two optional values are projected stroke widths
// and lengths in mm where different markings share the same material.
// Each per-road count is an independent regression expectation.
const markings = [
  ["gate-stop", "roadApproaches.ts:181", { R1: 2, R2: 2 }, 52, "f8f1e1"],
  ["gate-stripes", "roadApproaches.ts:190", { R2: 10 }, 55, "f8f1e1"],
  ["gate-exit-stop", "roadApproaches.ts:94", { R8: 1 }, 54, "f8f1e1"],
  ["gate-arrows", "roadApproaches.ts:95", { R31: 13 }, 54, "f8f1e1 faf3e3"],
  ["rotary-splitter", "avenue.ts:184", { R12: 5, R18: 4, R23: 1 }, 52, "dab349"],
  ["rotary-arrows", "avenue.ts:161", { R12: 4, R18: 13 }, 52, "e7e3d8"],
  ["rotary-east-stripes", "avenue.ts:152", { R23: 8 }, 52, "e7e3d8"],
  ["rotary-north-stripes", "avenue.ts:149", { R24: 9 }, 52, "dab349"],
  ["rotary-stop", "avenue.ts:176", { R33: 2 }, 52, "e6e3d7"],
  ["science2-splitter", "scienceTwoRotary.ts:132", { R13: 3, R23: 3 }, 69, "deb24b"],
  ["science2-arrow", "scienceTwoRotary.ts:67", { R13: 6 }, 69, "e5e2d9"],
  ["science2-crossing", "scienceTwoRotary.ts:138", { R27: 6 }, 69, "e5e2d9"],
  ["gym-hatch", "eastParking.ts:360", { R14: 1 }, 56, "dfb24b"],
  ["accessible-bay", "eastParking.ts:168", { R20: 1, R21: 1 }, 63, "e2e1d6", 110],
  ["accessible-symbol", "eastParking.ts:187", { R20: 2 }, 63, "e2e1d6", 130, [450, 500]],
  ["accessible-aisle", "eastParking.ts:192", { R20: 2, R21: 4 }, 63, "e2e1d6", 130, [1000, 5000]],
  ["parking-row", "eastParking.ts:343", { R20: 1, R27: 2 }, 62, "e1ddd2"],
  ["student-turn", "eastParking.ts:232", { R23: 1 }, 67, "e2e1d6"],
  ["museum-stop", "museumLane.ts:53", { R23: 2 }, 69, "eeeadf", 280],
  ["museum-diamond", "museumLane.ts:40", { R23: 4 }, 69, "eeeadf", 130],
  ["science3-divider", "scienceThreeParking.ts:53", { R23: 89 }, 53, "edb837"],
  ["science3-crossing", "scienceThreeParking.ts:195", { R23: 9 }, 53, "e3e1d7"],
  ["science3-stop", "scienceThreeParking.ts:57", { R23: 2 }, 53, "eae7df"],
  ["library-stripes", "libraryRoad.ts:45", { R24: 8, R28: 8, R29: 8 }, 63, "e4b845 edead9"],
  ["library-divider", "libraryRoad.ts:95", { R24: 20 }, 59, "e2b04b"],
  ["library-hatch", "eastParking.ts:353", { R27: 3 }, 56, "e2e1d6"],
  ["shuttle-stripes", "shuttleStop.ts:217", { R27: 6 }, 54, "e3b83e"],
  ["shuttle-hatch", "shuttleStop.ts:219", { R27: 2 }, 56, "f2ecd4"],
  ["shuttle-transverse", "shuttleStop.ts:210", { R27: 2 }, 56, "e5e2d3"],
  ["west-cells", "westParking.ts:85", { R27: 3 }, 62, "e7e3da"],
];

function roadMarking(row, i) {
  const rgb = colors.slice(i, i + 3).reduce((sum, channel) => sum * 256 + channel, 0)
    .toString(16).padStart(6, "0");
  const edge = (a, b) => mm(Math.hypot(positions[a] - positions[b], positions[a + 2] - positions[b + 2]));
  const [width, length] = [edge(i, i + 3), edge(i + 3, i + 6), edge(i + 6, i)].sort((a, b) => a - b);
  const match = markings.find(([, , counts, y, inks, stroke, span]) =>
    counts[row.key] && row.surfaceMm === y && inks.split(" ").includes(rgb) &&
    (!stroke || width === stroke) && (!span || (length >= span[0] && length <= span[1])));
  if (!match) return false;
  row.marking = match[0];
  row.source = match[1];
  return true;
}

const threshold = 50;
const flagged = [];
function sample(key, station, x, z) {
  if (!insideRing(x, z, walkableBoundary)) return "outside";
  const base = terrainHeight(x, z), foot = walkingGroundHeight(x, z);
  const hits = hitsAt(x, z);
  const legacy = previousSurface(hits, foot);
  // The old scan rounded each height relative to terrain to the nearest mm.
  const gap = legacy ? mm(legacy.y - base) - mm(foot - base) : null;
  if (gap !== null && Math.abs(gap) <= threshold) return "within";
  const cut = cuts.find(([, ring]) => insideRing(x, z, ring))?.[0];
  const row = { key, station: mm(station) / 1000, x: mm(x) / 1000, z: mm(z) / 1000,
    footMm: mm(foot - base), gapMm: gap, original: legacy?.layer };
  flagged.push(row);
  const mark = reason => {
    row.reason = reason;
    return reason;
  };
  row.approaches = approachCount(x, z);
  if (!row.approaches) return mark("blocked");
  // The renderer clips the ground inside these openings. Compare the exposed
  // tread or landing to the walking height rather than the pavement above it.
  let top;
  for (const hit of hits) {
    if (cut ? hit.layer !== cut : !["ground", "terrain", "solid"].includes(hit.layer)) continue;
    if (hit.finish === "greenery" || (hit.layer === "solid" && hit.y > foot + 0.08)) continue;
    if (!top || hit.layer === "ground" || hit.y > top.y) top = hit;
  }
  if (!top) return mark("missing");
  row.layer = top.layer;
  row.pattern = top.pattern;
  row.surfaceMm = mm(top.y - base);
  row.correctedMm = mm(top.y - foot);
  if (cut) return mark(Math.abs(row.correctedMm) <= threshold ? "cut" : "review");
  if (legacy?.finish === "greenery" && Math.abs(row.correctedMm) <= threshold) return mark("foliage");
  // Asphalt under an unidentified surface is not enough to dismiss a height
  // discrepancy. Only registered paint can use the underlying road reading.
  if (!top.pattern && ["ground", "terrain"].includes(top.layer)) {
    const asphalt = hits.filter(h =>
      h.pattern === asphaltPattern && h.y <= top.y && ["ground", "terrain"].includes(h.layer));
    if (asphalt.length) {
      row.belowMm = mm(Math.max(...asphalt.map(h => h.y)) - foot);
      if (Math.abs(row.belowMm) <= threshold && roadMarking(row, top.i)) return mark("overlay");
    }
  }
  return mark("review");
}

const totals = { review: 0 }, summary = [];
for (const { key, points } of lines) {
  const counts = {};
  let length = 0;
  for (let j = 1; j < points.length; j++) {
    const start = points[j - 1], end = points[j];
    const dx = end.x - start.x, dz = end.z - start.z;
    const distance = Math.hypot(dx, dz), n = Math.ceil(distance / 0.25);
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n;
      const result = sample(key, length + distance * f, start.x + dx * f, start.z + dz * f);
      counts[result] = (counts[result] ?? 0) + 1;
      totals[result] = (totals[result] ?? 0) + 1;
    }
    length += distance;
  }
  summary.push({ key, meters: mm(length) / 1000, ...counts });
}

const samples = Object.values(totals).reduce((a, b) => a + b, 0);
const overlays = {};
for (const { key, marking } of flagged) {
  if (!marking) continue;
  const counts = overlays[marking] ??= {};
  counts[key] = (counts[key] ?? 0) + 1;
}
if (process.argv.includes("--check")) {
  assert.equal(summary.length, 69);
  assert.equal(totals.missing ?? 0, 0);
  assert.equal(flagged.length, samples - totals.within - totals.outside);
  assert(flagged.some(row => row.key === "S16" && row.reason === "cut"));
  assert(flagged.some(row => row.key === "R27" && row.reason === "foliage"));
  assert.equal(totals.review, 0, "unresolved paving heights: " +
    JSON.stringify(summary.filter(line => line.review)));
  for (const [name, , expected] of markings) {
    assert.deepEqual(overlays[name], expected, "changed road markings: " + name);
  }
  for (const row of flagged) {
    if (row.reason === "overlay") assert.equal(row.approaches, 4, JSON.stringify(row));
    if (row.reason !== "blocked") assert(Math.abs(row.correctedMm) <= 80, JSON.stringify(row));
  }
}
const report = { thresholdMm: threshold, samples, flagged: flagged.length, totals, summary, overlays };
if (process.argv.includes("--details")) report.details = flagged;
console.log(JSON.stringify(report, null, 2));
