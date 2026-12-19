import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { drawParkingLine } from "./parkingMarkings";
import { pavingAlong } from "./pavementFinish";
import { drawScienceTwoSchoolRoad, scienceTwoSchoolRoadHeight } from "./scienceTwoSchoolRoad";
import type { WorldMesh } from "./worldMesh";

type Point = readonly [x: number, z: number];
const ground = ([x, z]: Point): WorldPoint => ({ x, z });
const white = 0xece9df, yellow = 0xe4b74d;
const roadY = 0.033, paintY = 0.069, vergeY = 0.137;
const center: Point = [21.58, 515.56];

// Register the 2025-10 orthophoto to the adjacent parking lane and building
// corner. June Kakao and October 2026 Naver confirm the arrowheads and crossings.
const carriageway: Point[] = [[-0.90, 524.05], [12.82, 530.33], [19.65, 527.25],
  [28.37, 526.04], [36.60, 526.67], [41.67, 529.96], [45.83, 522.78], [38.95, 518.71],
  [34.69, 514.05], [33.49, 509.17], [35.73, 500.02], [28.69, 497.65], [24.56, 503.70],
  [23.30, 503.74], [18.06, 504.01], [11.64, 505.83], [7.75, 508.66], [7.29, 514.22],
  [4.86, 519.54], [-1.73, 521.48]];
const roadRing = carriageway.map(ground);

export function rotaryLaneHeight(x: number, z: number) {
  return insideRing(x, z, roadRing) ? roadY : 0;
}

// Distinguish the stone lip from the yellow line outside it. The latter
// measures about 5.7 m from the centre in both aerial views.
const curbX = 5.26, curbZ = 5.20;
const island = Array.from({ length: 36 }, (_, i): Point => {
  const angle = 2 * Math.PI * i / 36;
  return [center[0] + Math.cos(angle) * curbX, center[1] + Math.sin(angle) * curbZ];
});
const islandRing = island.map(ground);
const islandLawn = islandRing.map(({ x, z }) => ({
  x: center[0] + (x - center[0]) * 0.967,
  z: center[1] + (z - center[1]) * 0.967,
}));
export const scienceTwoRotaryAsphalt = { paving: pavingAlong("asphalt", ground(center)), color: 0x858482 };
const islandKerb = pavingAlong("concrete", ground(center));

// Outer curves and inner triangles from the orthophoto, checked against
// Kakao 1212020904 (east leg) and 1212020896 (south leg).
const splitterLines: Point[][] = [
  [[27.20, 523.98], [31.89, 523.32], [35.62, 523.41], [38.84, 523.84],
    [35.24, 520.48], [31.93, 516.46], [30.61, 518.92], [29.05, 521.66]],
  [[30.04, 522.14], [35.43, 522.14], [31.84, 519.16]],
  [[24.93, 505.21], [27.39, 506.67], [28.24, 503.60], [29.47, 499.49], [26.87, 502.46]],
  [[25.93, 504.88], [27.16, 505.63], [28.24, 501.47]],
];
// Hollow white diamond in the gray exit lane, beside the eastern splitter.
// Four corners traced from the October 2025 ortho; visible from both ends in June 2026.
const eastExitDiamond: Point[] = [[35.32, 518.09], [35.67, 519.50], [38.14, 521.06], [37.55, 519.68]];

export function scienceTwoRotaryPavementHeight(x: number, z: number) {
  if (Math.abs(x - center[0]) <= curbX && Math.abs(z - center[1]) <= curbZ && insideRing(x, z, islandRing)) return vergeY;
  return scienceTwoSchoolRoadHeight(x, z);
}

const arrows: [tail: Point, bend: Point, head: Point, tip: Point][] = [
  [[19.69, 523.29], [17.79, 522.83], [17.06, 522.28], [15.90, 521.08]],
  [[13.14, 514.85], [13.70, 512.56], [14.26, 511.73], [15.11, 510.28]],
  [[22.52, 507.13], [24.47, 507.69], [25.20, 508.07], [26.62, 508.94]],
  [[29.38, 517.38], [28.66, 519.16], [28.09, 520.00], [26.94, 521.24]],
];

function laneArrow(mesh: WorldMesh, [tail, bend, head, tip]: (typeof arrows)[number]) {
  const shaft = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6, from = 1 - t;
    const x = from * from * tail[0] + 2 * from * t * bend[0] + t * t * head[0];
    const z = from * from * tail[1] + 2 * from * t * bend[1] + t * t * head[1];
    const dx = from * (bend[0] - tail[0]) + t * (head[0] - bend[0]);
    const dz = from * (bend[1] - tail[1]) + t * (head[1] - bend[1]);
    const scale = 0.135 / Math.hypot(dx, dz);
    return [ground([x - dz * scale, z + dx * scale]), ground([x + dz * scale, z - dx * scale])];
  });
  mesh.floor([...shaft.map(edge => edge[0]), ...shaft.map(edge => edge[1]).reverse()], paintY, white);
  const length = Math.hypot(tip[0] - head[0], tip[1] - head[1]);
  const x = -(tip[1] - head[1]) / length * 0.38, z = (tip[0] - head[0]) / length * 0.38;
  mesh.floor([ground([head[0] - x, head[1] - z]), ground(tip), ground([head[0] + x, head[1] + z])], paintY, white);
}

// Endpoints are the centers of the first and last painted bars.
const scienceTwoParkingCrossing = { start: [-0.17, 522.41] as Point, end: [12.91, 528.34] as Point };
const schoolCrossings = [
  { start: [49.50, 535.80], end: [53.80, 531.30] },
  { start: [63.80, 542.80], end: [67.50, 539.10] },
] satisfies (typeof scienceTwoParkingCrossing)[];

function zebra(mesh: WorldMesh, { start, end }: typeof scienceTwoParkingCrossing, count: number, depth: number, width: number) {
  const dx = end[0] - start[0], dz = end[1] - start[1], length = Math.hypot(dx, dz);
  const x = -dz / length * depth / 2, z = dx / length * depth / 2;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1), px = start[0] + dx * t, pz = start[1] + dz * t;
    drawParkingLine(mesh, [px - x, pz - z], [px + x, pz + z], paintY, white, width);
  }
  return [x, z] as const;
}

export function drawScienceTwoRotary(mesh: WorldMesh) {
  mesh.batch("ground", ground(center));
  mesh.withPaving(scienceTwoRotaryAsphalt.paving, () =>
    mesh.floor(roadRing, roadY, scienceTwoRotaryAsphalt.color));
  // 1212020907 / 0904 looking down: one round cover just outside the
  // arrow shaft and another on the rotary side of the parking crossing.
  // Keep both flush, under the paint and out of the walk height map.
  for (const [x, z] of [[17.54, 523.58], [10.75, 525.47]]) {
    for (const [r, y, color] of [[0.37, 0.044, 0x535455], [0.337, 0.047, 0x797471],
      [0.265, 0.05, 0x635f5d], [0.24, 0.053, 0x74716c], [0.075, 0.056, 0x575858]]) {
      mesh.floor(Array.from({ length: 16 }, (_, i) => ({
        x: x + Math.cos(i * Math.PI / 8) * r, z: z + Math.sin(i * Math.PI / 8) * r,
      })), y, color);
    }
  }
  mesh.floor(islandLawn, vergeY, 0xa3b774);
  // The October reverse view shows a pale cap inside the yellow ring.
  mesh.withPaving(islandKerb, () => {
    for (let i = 0; i < island.length; i++) {
      const j = (i + 1) % island.length;
      const [a, b, c, d] = [islandRing[i], islandLawn[i], islandLawn[j], islandRing[j]];
      mesh.quad([a.x, vergeY, a.z], [b.x, vergeY, b.z], [c.x, vergeY, c.z], [d.x, vergeY, d.z], 0xd5d4ce);
    }
  });
  const outside = ([x, z]: Point): Point => [center[0] + (x - center[0]) * 1.09, center[1] + (z - center[1]) * 1.09];
  for (let i = 0; i < island.length; i++) {
    const [ax, az] = island[i], [bx, bz] = island[(i + 1) % island.length];
    mesh.quad([ax, roadY, az], [ax, vergeY, az], [bx, vergeY, bz], [bx, roadY, bz], 0xaaa9a2);
    drawParkingLine(mesh, outside(island[i]), outside(island[(i + 1) % island.length]), paintY, yellow, 0.125);
  }

  for (const arrow of arrows) laneArrow(mesh, arrow);
  for (const outline of splitterLines) {
    for (let i = 0; i < outline.length; i++) drawParkingLine(mesh, outline[i], outline[(i + 1) % outline.length], paintY, yellow, 0.16);
  }
  for (let i = 0; i < eastExitDiamond.length; i++) {
    drawParkingLine(mesh, eastExitDiamond[i], eastExitDiamond[(i + 1) % eastExitDiamond.length], paintY, white, 0.17);
  }
  const [x, z] = zebra(mesh, scienceTwoParkingCrossing, 14, 2.45, 0.49);
  const { start, end } = scienceTwoParkingCrossing;
  // A thin white line joins the ends of these bars on the parking side.
  drawParkingLine(mesh, [start[0] + x, start[1] + z], [end[0] + x, end[1] + z], paintY, white, 0.105);
  for (const crossing of schoolCrossings) zebra(mesh, crossing, 6, 2.28, 0.42);
  drawScienceTwoSchoolRoad(mesh);
}
