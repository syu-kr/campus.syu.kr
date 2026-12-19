import type { WorldPoint } from "./campusWorld";
import { frame, type WorldMesh } from "./worldMesh";

// VWorld LoD4: all three roof decks are at ~69.3 m, the west plaza at
// ~48.4 m. D010's linked registry entry belongs to the administration hall.
export const danielComplexIds = new Set([381133970, 381133971, 381133972]);
export const danielDeckHeight = 20.9;
// The road frontage and the short west entrance share three window rows
// between the lobby and the upper glazed storey. Spacing is interpolated.
const upperStorey = (danielDeckHeight - 3.18) / 4;
export const danielGlassBand = 3.18 + 3 * upperStorey;
export const danielWindowRows = [4.32, 4.32 + upperStorey, 4.32 + 2 * upperStorey];

// The ArcGIS aerial and Kunwon project 308 show a glazed lens court inside
// Daniel's roof, with a garden on its south side. The court is set inside the
// existing ground outline to account for roof displacement in the aerial view.
const west = { x: 18.8, z: 451.5 }, east = { x: 40.1, z: 454.9 };
const courtNorth = [west, { x: 22.4, z: 453.8 }, { x: 26.9, z: 455.5 },
  { x: 32.5, z: 456.6 }, { x: 36.6, z: 456.2 }, east];
const courtSouth = [west, { x: 22.8, z: 449.5 }, { x: 27.7, z: 449.0 },
  { x: 33.1, z: 449.9 }, { x: 37.0, z: 451.75 }, east];
const court = [...courtNorth, ...courtSouth.slice(1, -1).reverse()];
const trim = 0xcfd7d1;

function cutSide(p: WorldPoint) {
  return (east.x - west.x) * (p.z - west.z) - (east.z - west.z) * (p.x - west.x);
}

function cutPoint(a: WorldPoint, b: WorldPoint): WorldPoint {
  const t = cutSide(a) / (cutSide(a) - cutSide(b));
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}

function courtTerrace(outline: readonly WorldPoint[], rim: readonly WorldPoint[], sign: number) {
  const isInside = (p: WorldPoint) => sign * cutSide(p) > 0;
  const n = outline.length;
  const edge = outline.findIndex((a, i) => !isInside(a) && isInside(outline[(i + 1) % n]));
  if (edge < 0) return [];

  const first = cutPoint(outline[edge], outline[(edge + 1) % n]);
  const section = [first];
  let i = (edge + 1) % n;
  while (isInside(outline[i])) {
    section.push(outline[i]);
    i = (i + 1) % n;
  }
  const last = cutPoint(section[section.length - 1], outline[i]);
  return [...section, last, ...(first.x < last.x ? [...rim].reverse() : rim)];
}

function rimWall(mesh: WorldMesh, points: readonly WorldPoint[], low: number, high: number, color: number) {
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const dx = b.x - a.x, dz = b.z - a.z;
    const at = frame(a.x, a.z, -Math.atan2(dz, dx));
    const w = Math.hypot(dx, dz);
    mesh.box(at, w * 0.5, low, 0.09, w + 0.02, high - low, 0.18, color);
  }
}

export function drawDanielComplexRoof(mesh: WorldMesh, outline: readonly WorldPoint[], h: number, id: number) {
  rimWall(mesh, outline, h - 0.04, h + 0.25, trim);
  if (id === 381133972) {
    const roof = courtTerrace(outline, courtNorth, 1);
    const garden = courtTerrace(outline, courtSouth, -1);
    mesh.floor(roof, h, 0xc1c4ba);
    mesh.floor(garden, h, 0x889073);
    mesh.floor(court, h - 3.6, 0xb09377);
    rimWall(mesh, court, h - 3.6, h - 0.08, 0x71898b);
    rimWall(mesh, court, h - 0.08, h + 0.32, trim);
  } else {
    mesh.floor(outline, h, id === 381133970 ? 0xc2ccca : 0xa9aea3);
    // The museum's oval roof has a short white service drum in the 2016 aerial.
    if (id === 381133970) mesh.column([12.9, h, 415.3], [12.9, h + 1.6, 415.3], 1.38, 1.38, 0xd5d4c9, 16);
  }
}
