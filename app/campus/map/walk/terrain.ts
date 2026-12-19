import geography from "./campus-geometry.json";
import { westRelief } from "./westRelief";
import dem from "./terrain-data.json";
import type { Vertex } from "./worldMesh";

// Mapzen Terrarium 13/6988/3170, sampled at pixel centres with bilinear interpolation
// on the campus x/z grid. The stored observations are absolute decimetres.
const { west, south, spacing } = dem;
const lastColumn = dem.decimetres[0].length - 1;
const lastRow = dem.decimetres.length - 1;
const east = west + spacing * lastColumn, north = south + spacing * lastRow;
const lake = geography.greenery.find(area => area.kind === "water")!.nodes;

function smooth(t: number) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

function shoreDistance(x: number, z: number) {
  let squared = Infinity, inside = false;
  for (let i = 0, j = lake.length - 1; i < lake.length; j = i++) {
    const [, ax, az] = lake[j], [, bx, bz] = lake[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    squared = Math.min(squared, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2);
    if ((az > z) !== (bz > z) && x < ax + (z - az) * dx / dz) inside = !inside;
  }
  return inside ? 0 : Math.sqrt(squared);
}

const heights = dem.decimetres.map((row, j) => row.map((reading, i) => {
  const x = west + spacing * i, z = south + spacing * j;
  // Smooth the raster's mixed land/water pixels onto a level shore and pavilion.
  const inland = smooth((shoreDistance(x, z) - 40) / 32);
  const altitude = dem.waterLevel + inland * (reading / 10 - dem.waterLevel);
  // Retain the campus building datum and blend outer scenery back into the backdrop.
  const fade = smooth((east - x) / 64) * smooth(Math.min(x - west, z - south, north - z) / 96);
  return (altitude - dem.baseline) * fade;
}));

type HeightGrid = {
  west: number; south: number; east: number; north: number; spacing: number;
  heights: number[][];
};
const westernGrid: HeightGrid = { west, south, east, north, spacing, heights };

// Terrarium 13/6988/3170 sampled along OSM 1485896224 and 1485896230.
// Each row is spaced 32 m northwards, starting at z = -32; x follows the road.
// The 64 m running mean reduces short DEM fluctuations. The rotary is the
// local zero so the graded avenue joins the existing central plaza datum.
const avenueStations = [
  [0, 46.0], [0, 46.0], [1.1, 48.0], [3.1, 49.8], [3.7, 49.8],
  [-0.7, 51.2], [-12.2, 52.0], [-36.8, 52.7], [-66.3, 58.7],
  [-82.1, 60.7], [-98.9, 60.7], [-115.8, 60.7], [-132.1, 61.2], [-145.1, 59.1],
] as const;
const rotaryAltitude = avenueStations[avenueStations.length - 1][1];
const avenueGrid: HeightGrid = { west: -272, south: -192, east: 144, north: 384, spacing: 16, heights: [] };
const sectionHeights = avenueStations.map(([, centre], i) => {
  if (i <= 1 || i === avenueStations.length - 1) return centre;
  return (avenueStations[i - 1][1] + 2 * centre + avenueStations[i + 1][1]) / 4;
});
for (let z = avenueGrid.south; z <= avenueGrid.north; z += avenueGrid.spacing) {
  const station = Math.max(0, (z + 32) / 32), i = Math.floor(station);
  const j = Math.min(i + 1, avenueStations.length - 1), t = station - i;
  const roadX = avenueStations[i][0] * (1 - t) + avenueStations[j][0] * t;
  const altitude = z <= 16 ? avenueStations[0][1] : sectionHeights[i] * (1 - t) + sectionHeights[j] * t;
  // Keep the road, walkways and gate apron on one cross-section. Blend only
  // its unmeasured verges and off-campus approach into the surrounding model.
  const row: number[] = [];
  for (let x = avenueGrid.west; x <= avenueGrid.east; x += avenueGrid.spacing) {
    const grade = (altitude - rotaryAltitude) * smooth((96 - Math.abs(x - roadX)) / 56) * smooth((z + 192) / 128);
    // The upper west fence backs onto a wooded bank. Estimate the shoulder
    // from the side views; retain the DEM grade at both kerbs and the rotary.
    const bank = smooth((roadX - x - 22) / 39) * smooth((x + 272) / 62);
    const crest = smooth((z - 128) / 84) * smooth((384 - z) / 51);
    row.push(grade + bank * crest * (11.5 + 1.8 * Math.cos(z / 19)));
  }
  avenueGrid.heights.push(row);
}

/** The mesh uses the same diagonal in each cell as the camera's supporting triangle. */
export function terrainHeight(x: number, z: number): number {
  const grid = x < east ? westernGrid : x < avenueGrid.west ? westRelief : avenueGrid;
  if (x <= grid.west || x >= grid.east || z <= grid.south || z >= grid.north) return 0;
  return gridHeight(grid, x, z);
}

function gridHeight({ west, south, spacing, heights }: HeightGrid, x: number, z: number) {
  const col = (x - west) / spacing, row = (z - south) / spacing;
  const i = Math.min(heights[0].length - 2, Math.floor(col)), j = Math.min(heights.length - 2, Math.floor(row));
  const u = col - i, v = row - j;
  const a = heights[j][i], b = heights[j][i + 1], c = heights[j + 1][i], d = heights[j + 1][i + 1];
  return u + v <= 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
}

type Polygon = readonly Vertex[];
type Draw = (a: Vertex, b: Vertex, c: Vertex, onTerrain: boolean) => void;

function split(polygon: Polygon, distance: (p: Vertex) => number): [Vertex[], Vertex[]] {
  const lower: Vertex[] = [], upper: Vertex[] = [];
  let last = polygon[polygon.length - 1], prev = distance(last);
  for (const p of polygon) {
    const current = distance(p);
    if (current * prev < 0) {
      const t = prev / (prev - current);
      const hit: Vertex = [last[0] + t * (p[0] - last[0]), last[1] + t * (p[1] - last[1]), last[2] + t * (p[2] - last[2])];
      lower.push(hit);
      upper.push(hit);
    }
    if (current <= 0) lower.push(p);
    if (current >= 0) upper.push(p);
    last = p;
    prev = current;
  }
  return [lower, upper];
}

function strips(grid: HeightGrid, polygon: Polygon, axis: 0 | 2, first: number, last: number,
  draw: (piece: Polygon) => void, emitFlat: (piece: Polygon) => boolean) {
  if (emitFlat(polygon)) return;
  const { spacing } = grid;
  const origin = axis === 0 ? grid.west : grid.south;
  const min = Math.min(...polygon.map(p => p[axis])), max = Math.max(...polygon.map(p => p[axis]));
  const lo = Math.max(first, Math.floor((min - origin) / spacing + 1e-9) + 1);
  const hi = Math.min(last, Math.ceil((max - origin) / spacing - 1e-9) - 1);
  if (lo > hi) { draw(polygon); return; }
  const middle = Math.floor((lo + hi) / 2);
  const [left, right] = split(polygon, p => p[axis] - (origin + middle * spacing));
  if (left.length >= 3) strips(grid, left, axis, lo, middle - 1, draw, emitFlat);
  if (right.length >= 3) strips(grid, right, axis, middle + 1, hi, draw, emitFlat);
}

// Cut broad ground, narrow paths and shadows on the same cell edges. Raising only the
// original OSM vertices lets the terrain pierce long road segments between their endpoints.
export function drapeTerrain(a: Vertex, b: Vertex, c: Vertex, draw: Draw) {
  drapeGrid(westernGrid, a, b, c, (p, q, r, onWesternGrid) => {
    if (onWesternGrid) draw(p, q, r, true);
    else drapeGrid(westRelief, p, q, r, (s, t, u, raised) => {
      if (raised) draw(s, t, u, true);
      else drapeGrid(avenueGrid, s, t, u, draw);
    });
  });
}

function flatGridLevel({ west, south, spacing, heights }: HeightGrid, minX: number, maxX: number, minZ: number, maxZ: number) {
  const left = Math.floor((minX - west) / spacing), right = Math.ceil((maxX - west) / spacing);
  const bottom = Math.floor((minZ - south) / spacing), top = Math.ceil((maxZ - south) / spacing);
  // Include interior corners so a plateau cannot hide a raised or sunken cell.
  const level = heights[bottom][left];
  for (let j = bottom; j <= top; j++) {
    for (let i = left; i <= right; i++) {
      if (heights[j][i] !== level) return undefined;
    }
  }
  return level;
}

function drapeGrid(grid: HeightGrid, a: Vertex, b: Vertex, c: Vertex, draw: Draw) {
  const { west, east, south, north, spacing } = grid;
  const minX = Math.min(a[0], b[0], c[0]), maxX = Math.max(a[0], b[0], c[0]);
  const minZ = Math.min(a[2], b[2], c[2]), maxZ = Math.max(a[2], b[2], c[2]);
  if (minX >= east || maxX <= west || minZ >= north || maxZ <= south) {
    draw(a, b, c, false);
    return;
  }
  function emitFlat(polygon: Polygon) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, , z] of polygon) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    if (minX >= east || maxX <= west || minZ >= north || maxZ <= south) {
      emit(polygon, false);
      return true;
    }
    const level = flatGridLevel(grid, Math.max(minX, west), Math.min(maxX, east), Math.max(minZ, south), Math.min(maxZ, north));
    if (level === undefined || (level !== 0 && (minX < west || maxX > east || minZ < south || maxZ > north))) return false;
    emit(polygon, level !== 0);
    return true;
  }
  function emit(polygon: Polygon, onTerrain: boolean) {
    const raised = onTerrain ? polygon.map(([x, y, z]): Vertex => [
      x, y + gridHeight(grid, Math.max(west, Math.min(east, x)), Math.max(south, Math.min(north, z))), z,
    ]) : polygon;
    for (let i = 2; i < raised.length; i++) {
      const [p, q, r] = [raised[0], raised[i - 1], raised[i]];
      if (Math.abs((q[0] - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (q[2] - p[2])) > 1e-8) draw(p, q, r, onTerrain);
    }
  }
  strips(grid, [a, b, c], 0, 0, grid.heights[0].length - 1, strip => {
    const x = strip.reduce((sum, p) => sum + p[0], 0) / strip.length;
    if (x <= west || x >= east) { emit(strip, false); return; }
    const i = Math.floor((x - west) / spacing);
    strips(grid, strip, 2, 0, grid.heights.length - 1, cell => {
      const z = cell.reduce((sum, p) => sum + p[2], 0) / cell.length;
      if (z <= south || z >= north) { emit(cell, false); return; }
      const j = Math.floor((z - south) / spacing);
      const h = grid.heights, level = h[j][i];
      // A level cell needs no diagonal subdivision, including raised plateaus.
      if (level === h[j][i + 1] && level === h[j + 1][i] && level === h[j + 1][i + 1]) {
        emit(cell, level !== 0);
        return;
      }
      // Equal diagonal sums also put the two halves of an inclined cell on one plane.
      if (level + h[j + 1][i + 1] === h[j][i + 1] + h[j + 1][i]) {
        emit(cell, true);
        return;
      }
      const diagonal = west + south + spacing * (i + j + 1);
      for (const piece of split(cell, p => p[0] + p[2] - diagonal)) emit(piece, true);
    }, emitFlat);
  }, emitFlat);
}
