import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { centennialBodyFootprint, centennialEastPostFootprints, centennialSouthAxis } from "./centennialGeometry";
import { centennialSouthPavingHeight, drawCentennialLandscape } from "./centennialLandscape";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// VR 01 and SYU's September 2026 front and overhead photographs show the
// entrance on the main-gate side, the three stair openings and the east ramp.
// Kakao 1212021726 shows the eastern crossing at the entrance to the court.
// The facade datum follows the GIS perimeter and canopy. Tread and ramp
// dimensions still come from comparing the photos with that perimeter.
const origin = centennialSouthAxis;
const { yaw } = origin;
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const at = frame(origin.x, origin.z, yaw);
const courtY = 0.033, upperY = courtY + 0.70, doorFace = origin.glassDepth;
const stairFoot = -6.42, stairHead = -4.17, count = 5;
const halfLanding = 11.95, rampEnd = 24.2, rampFront = -3.15, rampBack = -1.15;
const tread = (stairHead - stairFoot) / count;

export const centennialColumns = [-9.6, -3.15, 3.15, 9.6] as const;
export const centennialFacadeColumns = Array.from({ length: 8 }, (_, i) =>
  origin.width * ((i + 0.55) / 8 - 0.5));
export const centennialDoorThreshold = upperY;

function point(x: number, z: number): WorldPoint {
  const [east, , north] = at(x, 0, z);
  return { x: east, z: north };
}

export const centennialEntrance = {
  start: { ...point(0, -23.1), yaw, pitch: 0.09 },
  door: point(0, doorFace - 0.5),
  approach: [point(0, -23.1), point(0, stairFoot), point(0, stairHead), point(0, doorFace - 0.5)],
};

export const centennialRampApproach = [
  point(57.73, -28.55), point(50.15, -28.55), point(50.15, -18.8), point(26, -19.4), point(25.6, -6.1), point(25.6, -2.15),
  point(halfLanding - 0.85, -2.15), point(7, -2.15), point(6.55, 2.55), point(0, 2.55), centennialEntrance.door,
];

export const centennialBuildingFootprint = centennialBodyFootprint;

const rect = (left: number, right: number, front: number, rear: number) => ({
  points: [point(left, front), point(left, rear), point(right, rear), point(right, front)],
});
export const centennialEntranceFootprints = [
  ...centennialColumns.map(x => rect(x - 1.33, x + 1.33, origin.canopyFront - 0.32, origin.canopyFront + 1.76)),
  ...centennialFacadeColumns.map(x => rect(x - 1.18, x + 1.18, 0.24, 1.74)),
  rect(-origin.width / 2, -origin.width / 2 + 2.3, 0.1, 4.35),
  rect(origin.width / 2 - 2.33, origin.width / 2, 0.1, 4.35),
  rect(halfLanding + 0.22, rampEnd - 0.35, rampFront - 0.11, rampFront),
  rect(halfLanding + 0.22, rampEnd - 0.35, rampBack, rampBack + 0.11),
  rect(16.7, 18.4, -5.28, -4.72),
  ...[-30.65, -26.67, -25.3].map(z => rect(51.56, 51.68, z - 0.06, z + 0.06)),
  ...centennialEastPostFootprints,
];

// Orange pavers from the overhead image: a transverse walk, a central
// approach between lawns and the two short links to the surrounding lanes.
const forecourt = [
  [-12.05, 12.05, -16.8, stairFoot],
  [-30.7, 51.1, -25.3, -16.8],
  [-2.60, 0.10, -32.55, -25.3],
  [12.05, 26.9, -4.72, -0.62],
  [24.3, 26.9, -17.1, -4.72],
] as const;
const rampY = (x: number) => upperY - (x - halfLanding) * (upperY - courtY) / (rampEnd - halfLanding);
const curbRow = [[-32.95, 0], [-32.05, 0.12], [-31.05, 0.12], [-30.05, 0],
  [-27, 0], [-25.95, 0.12], [-17.65, 0.12], [-16.65, 0]] as const;
const curbStart = 47.8, curbInner = 50.6, curbEdge = 52.5;

function crossingPavementY(side: number, depth: number) {
  const across = Math.max(0, side - curbInner) / (curbEdge - curbInner);
  // Follow the same two triangles as the pavement so diagonal movement
  // traverses the corner of the lowered kerb at the displayed height.
  for (let i = 1; i < curbRow.length; i++) {
    const [a, low] = curbRow[i - 1], [b, high] = curbRow[i];
    if (depth >= a && depth <= b) {
      const along = (depth - a) / (b - a);
      return courtY + Math.max(0, across - along) * low + Math.min(across, along) * high;
    }
  }
  return courtY;
}

export function centennialEntranceHeight(x: number, z: number) {
  const dx = x - origin.x, dz = z - origin.z;
  const side = dx * cos - dz * sin, depth = dx * sin + dz * cos;
  if (depth >= stairFoot - 0.01 && depth <= doorFace && Math.abs(side) <= halfLanding) {
    if (depth >= stairHead) return upperY;
    if (depth < stairFoot) return courtY;
    return courtY + (upperY - courtY) * (Math.floor((depth - stairFoot) / tread) + 1) / count;
  }
  if (side > halfLanding && side <= rampEnd && depth >= rampFront && depth <= rampBack) return rampY(side);
  if (side >= curbStart && side <= curbEdge && depth >= curbRow[0][0] && depth <= curbRow[curbRow.length - 1][0]) {
    return crossingPavementY(side, depth);
  }
  if (forecourt.some(([l, r, f, b]) => side >= l && side <= r && depth >= f && depth <= b)) return courtY;
  return centennialSouthPavingHeight(x, z);
}

export function drawCentennialEntrance(mesh: WorldMesh) {
  const stone = 0xc9c5b9, riser = 0xb7b3a9, paver = 0xc59f7f, darker = 0x797971;
  function paving(left: number, right: number, front: number, back: number, y: number, color: number) {
    mesh.quad(at(left, y, front), at(left, y, back), at(right, y, back), at(right, y, front), color);
  }
  mesh.batch("ground", origin);
  const blocks = pavingAlong("brick", origin, point(0, 1));
  for (const [i, [l, r, f, b]] of forecourt.entries()) {
    mesh.withPaving(blocks, () => {
      paving(l, r, f, b, courtY, i === 2 ? darker : paver);
      if (i > 1) return;
      for (let x = -28.5; x < r - 0.15; x += 6.18) {
        const edge = Math.max(x, l), end = Math.min(x + 1.65, r);
        if (end > edge) paving(edge, end, f, b, courtY + 0.0018, darker);
      }
    });
  }
  // At the eastern driveway, painted bars carry the pavers' line across asphalt.
  // 1212021726 facing south: cross both lanes up to the plaza spur posts.
  for (let x = 52.58; x < 62.6; x += 0.84) {
    paving(x, x + 0.46, -30.03, -27.03, courtY + 0.006, 0xe5e0d2);
  }

  mesh.batch("solid", origin);
  for (let i = 1; i < curbRow.length; i++) {
    const [a, low] = curbRow[i - 1], [b, high] = curbRow[i];
    mesh.withPaving(blocks, () => paving(curbStart, curbInner, a, b, courtY + 0.002, paver));
    const near = at(curbEdge, courtY + low, a), far = at(curbEdge, courtY + high, b);
    mesh.quad(at(curbInner, courtY, a), at(curbInner, courtY, b), far, near, stone);
    mesh.quad(at(curbEdge, 0.023, a), near, far, at(curbEdge, 0.023, b), riser);
  }
  for (const z of [-30.65, -26.67, -25.3]) {
    const base = crossingPavementY(51.62, z);
    mesh.column(at(51.62, base, z), at(51.62, base + 0.68, z), 0.055, 0.052, 0xb1b7aa, 6);
  }
  const nosing = 0xd0ccc1;
  for (let i = 0; i < count; i++) {
    const z = stairFoot + i * tread, y = courtY + (upperY - courtY) * (i + 1) / count;
    const left = -halfLanding, right = halfLanding, bottom = y - (upperY - courtY) / count;
    paving(left, right, z, z + tread, y, stone);
    mesh.quad(at(left, bottom, z), at(left, y, z), at(right, y, z), at(right, bottom, z), riser);
    for (const x of [left, right]) {
      mesh.quad(at(x, courtY, z), at(x, y, z), at(x, y, z + tread), at(x, courtY, z + tread), riser);
    }
    paving(left, right, z, z + 0.035, y + 0.001, nosing);
  }
  paving(-halfLanding, halfLanding, stairHead, doorFace, upperY, stone);
  for (let x = -11.5; x < halfLanding; x += 1.1) paving(x, x + 0.02, stairHead, doorFace, upperY + 0.001, 0xb0aca2);
  for (let z = -2.92; z < doorFace; z += 0.92) paving(-halfLanding, halfLanding, z, z + 0.02, upperY + 0.001, 0xb0aca2);
  for (const side of [-1, 1]) {
    const x = side * halfLanding;
    mesh.quad(at(x, courtY, stairHead), at(x, upperY, stairHead), at(x, upperY, doorFace), at(x, courtY, doorFace), riser);
  }

  const rampRight = rampEnd, rampLeft = halfLanding;
  mesh.quad(at(rampLeft, upperY, rampFront), at(rampLeft, upperY, rampBack),
    at(rampRight, courtY, rampBack), at(rampRight, courtY, rampFront), 0xbcbab2);
  function railVertex(x: number, offset: number, z: number): Vertex {
    return at(x, offset + rampY(x), z);
  }
  for (const z of [rampFront, rampBack]) {
    mesh.triangle(at(rampLeft, courtY, z), at(rampLeft, upperY, z), at(rampRight, courtY, z), riser);
    for (let x = rampLeft + 0.32; x < rampRight - 0.25; x += 1.85) {
      mesh.column(railVertex(x, 0, z), railVertex(x, 0.87, z), 0.026, 0.022, 0x969d96);
    }
    for (const height of [0.53, 0.87]) {
      const a = railVertex(rampLeft + 0.25, height, z), b = railVertex(rampRight - 0.3, height, z);
      mesh.quad([a[0], a[1] - 0.035, a[2]], a, b, [b[0], b[1] - 0.035, b[2]], 0x939e98);
    }
  }
  mesh.box(at, 17.55, courtY, -5, 1.64, 0.57, 0.48, 0x4d514c);

  // Two short rows of tactile blocks lie on the covered landing by the doors.
  const yellow = 0xd0b357;
  paving(-1.4, 1.4, 2.93, 3.31, upperY + 0.003, yellow);
  for (let x = -1.29; x <= 1.35; x += 0.16) {
    for (const z of [3.014, 3.19]) paving(x, x + 0.046, z, z + 0.046, upperY + 0.005, 0xe3c67b);
  }
  drawCentennialLandscape(mesh);
}
