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
const { positions, ranges } = walk("scene").createScene();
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

function blockedAt(x, z) {
  // Probe local contact only. A clear point does not prove route connectivity.
  return [[0.025, 0], [-0.025, 0], [0, 0.025], [0, -0.025]].every(([dx, dz]) => {
    const to = moveOnCampus({ x: x - dx, z: z - dz }, dx, dz);
    return Math.hypot(to.x - x, to.z - z) > 1e-6;
  });
}

const mm = m => Math.round(m * 1000);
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
  if (blockedAt(x, z)) return mark("blocked");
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
  // Untagged markings may be drawn over an asphalt strip. Keep the visible
  // paint and the higher of the tagged asphalt triangles as separate readings.
  if (!top.pattern && ["ground", "terrain"].includes(top.layer)) {
    const asphalt = hits.filter(h =>
      h.pattern === asphaltPattern && h.y <= top.y && ["ground", "terrain"].includes(h.layer));
    if (asphalt.length) {
      row.belowMm = mm(Math.max(...asphalt.map(h => h.y)) - foot);
      if (Math.abs(row.belowMm) <= threshold) return mark("overlay");
    }
  }
  return mark("review");
}

const totals = {}, summary = [];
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
if (process.argv.includes("--check")) {
  assert.equal(summary.length, 69);
  assert.equal(totals.missing ?? 0, 0);
  assert.equal(flagged.length, samples - totals.within - totals.outside);
  assert(flagged.some(row => row.key === "S16" && row.reason === "cut"));
  assert(flagged.some(row => row.key === "R27" && row.reason === "foliage"));
  const reviewLimits = { R23: 68, R28: 22, R29: 9, R35: 14, S3: 26, S4: 36, S16: 43 };
  for (const { key, review = 0 } of summary) {
    assert(review <= (reviewLimits[key] ?? 0), key + " review count " + review);
  }
  for (const row of flagged) {
    if (row.reason !== "blocked") assert(Math.abs(row.correctedMm) <= 80, JSON.stringify(row));
  }
}
const report = { thresholdMm: threshold, samples, flagged: flagged.length, totals, summary };
if (process.argv.includes("--details")) report.details = flagged;
console.log(JSON.stringify(report, null, 2));
