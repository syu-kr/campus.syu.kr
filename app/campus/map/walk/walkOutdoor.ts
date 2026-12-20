import { drawLabSidePath, labSidePath } from "./labSidePath";
import { designSidePath } from "./designEntrance";
import { paulNorthFrame } from "./paulNorthEntrance";
import { complexSunkenOpening } from "./complexSunkenEntrance";
import { pavedApron, pavedWalk } from "./pavedWalk";
import { gardenApproach, gardenBand, gardenCenter, gardenPaving } from "./churchPenielLandscape";
import type { WorldPoint } from "./campusWorld";
import geography from "./campus-geometry.json";
import { distanceToEdge, insideRing } from "./groundMovement";
import { drawPlazaPaving } from "./plazaPaving";
import { drawFutsalEntrance, futsalEntranceFootprints } from "./futsalEntrance";
import { drawParkingLine } from "./parkingMarkings";
import { pavingAlong } from "./pavementFinish";
import { auditoriumFountain } from "./rotaryLayout";
import { drawLakePaving, lakePavingHeight } from "./lakePaving";
import { drawLakeLandscape, drawLakePavilionRoof, lakeSlopeTrees, westLakePavilion } from "./lakeLandscape";
import { drawTennisLandscape, studentScreenFootprint, studentTennisHedge, tennisLandscapeTrunks } from "./tennisLandscape";
import { frame, type Frame, type Vertex, WorldMesh } from "./worldMesh";

// Metres east/north of the main gate. Positions and finishes follow the outdoor
// photographs. Tread counts and fixture sizes are estimates.
type XZ = readonly [number, number];
type Path = { points: readonly XZ[]; width: number; color: number };
type Landing = { at: XZ; yaw: number; width: number; length: number; color: number };
type Flight = { at: XZ; yaw: number; width: number; run: number; rise: number; count: number };
const stone = 0xc4bcae, brick = 0xb9917f, ivory = 0xe6dfcd;
const point = ([x, z]: XZ): WorldPoint => ({ x, z });
const local = (p: XZ, yaw = 0) => frame(p[0], p[1], yaw);

const fountain: XZ = [auditoriumFountain.x, auditoriumFountain.z];
const oyat: XZ = [-341.6, 440.7];
const pavilion = westLakePavilion;
// Register the outer edge of the renovated opening to the southwest end of the OSM wall.
const paulOutline = geography.buildings.find(building => building.id === 382309962)!.nodes;
const [, paulWestX, paulWestZ] = paulOutline[3], [, paulEastX, paulEastZ] = paulOutline[2];
const paulYaw = -Math.atan2(paulEastZ - paulWestZ, paulEastX - paulWestX);
const paulSouthWall = frame(paulWestX, paulWestZ, paulYaw);
const [paulMouthX, , paulMouthZ] = paulSouthWall(14.35, 0, -7.40);
export const paulStairs: Flight = { at: [paulMouthX, paulMouthZ], yaw: paulYaw, width: 17.4, run: 5.1, rise: -2.6, count: 15 };
export const paulLandingDepth = 2.3;
const paulStairFrame = local(paulStairs.at, paulStairs.yaw);
const paulStairBack = paulStairs.run + paulLandingDepth;
const paulApronHeight = 0.055;
const paulPaving = [
  { x: 12.30, z: -0.92, w: 52.4, d: 1.84, color: 0xb7b8ad },
  { x: 15.55, z: 1.53, w: 13.7, d: 3.06, color: 0xc6c2b2 },
  { x: -11.2, z: 2.63, w: 4.35, d: 5.25, color: 0xd3d2c6 },
];

// June 2026 gym-side panorama 1212020743: gray-green blocks between the two
// clipped hedge islands, with a light stone lip at the paved entry.
const rotaryParkWalk: Path = { points: [[-138, 378.3], [-133.3, 379.25], [-129, 380.4]], width: 1.65, color: 0x889386 };

// Keep the survey IDs stable. S0 and S11–14 follow their own court, ramp or
// sidewalk geometry. A second flat strip here would cross walls and stairs.
export const outdoorPaths = {
  // Survey corridor within the larger paved forecourt in LibrarySouthPath.
  S1: { points: [[-87.5, 478.7], [-89, 486]], width: 5.3, color: 0x93918a },
  // Follow the shoulder beside the planting bed. PaulNorthPath draws the
  // actual grey entry apron and asphalt without an overlapping red strip.
  S2: { points: [31.5, 2.65, -2.65, -24].map(u => {
    const [x,,z] = paulNorthFrame(u, 0, -9.29);
    return [x,z] as XZ;
  }), width: 1.68, color: 0xa9a49a },
  S3: { points: [[-397, 597], [-380, 599], gardenApproach(2), gardenApproach(0), [-364, 602], [-353, 607]], width: 3.2, color: brick },
  // Round the western end of the church lawn, outside the blue parking bay.
  S4: { points: [[-374, 609], gardenApproach(1), gardenApproach(3), [-372.4, 590.25],
    [-371.1, 588.55], [-368.1, 587.1], [-365, 587]], width: 2.8, color: brick },
  S5: { points: [[-58, 545], [-62, 552], [-65, 562], [-68, 577]], width: 2.7, color: stone },
  S6: { points: [[-59.5, 545], [-49.5, 546.7], [-12.33, 561.07]], width: 2.6, color: brick },
  // Track side of the three trunks, south of the parking row (June 2026, 1212020743).
  S7: { points: [[-60, 365], [-54, 365.65], [-47, 364.75], [-39, 366.05], [-32, 367.85],
    [-25, 370.6], [-20, 372.1], [7, 379.8], [40, 390.7]], width: 2.3, color: stone },
  S8: { points: [[-471, 417], [-463, 416], [-457, 418], [-452, 424]], width: 2.5, color: brick }, // faculty housing apron
  S9: designSidePath,
  S10: labSidePath,
  // Follow the CU apron at its junction with the museum paving, clear of the shop's projecting wall.
  S15: { points: [[-10, 395.4], [-9, 405], [-8, 417], [-8, 432], [-9, 446]], width: 4.2, color: 0xc2b7a7 },
  S16: { points: [[-10, 427], [1, 428], [12, 429], [22, 432]], width: 4.0, color: stone }, // Daniel/Yohan plaza
} satisfies Record<string, Path>;

// June 2026 Kakao 1212020907 / 1069 / 1077. The north-west brick
// diagonal shares the clock apron, not the south-west stone courses.
export const clockDiagonal = pavedWalk([{ x: -2.6, z: 522.03 }, { x: -49.5, z: 546.7 }], 2.85, 0.056);
export const esraFrontWalk = pavedWalk(outdoorPaths.S6.points.map(point), outdoorPaths.S6.width, 0.056);

export const facultyWalk = pavedWalk(outdoorPaths.S8.points.map(point), outdoorPaths.S8.width, 0.05);
const trackWalk = outdoorPaths.S7.points.map(point);

const landings: Landing[] = [
  { at: [-369.5, 600], yaw: 0.35, width: 14, length: 14, color: brick },
  { at: [-7.5, 419.5], yaw: -0.17, width: 10, length: 28, color: 0xc6bfaf },
  { at: [9, 430.2], yaw: -0.09, width: 28, length: 9.4, color: 0xc9c0ae },
];

// Bottom edge at "at"; positive local z climbs toward a facade.
const stairs: Flight[] = [
  { at: [93, 463.9], yaw: -0.58, width: 5.6, run: 2.5, rise: 0.50, count: 4 }, // third science hall
];

// Direction of a person crossing the carriageway; bars are perpendicular to this axis.
const crossings = [
  { at: [-142.4, 375.7], yaw: 1.24, width: 3.35, length: 8.65, bars: 14 },
  { at: [-55.1, 376.4], yaw: 0.24, width: 3.5, length: 16.75, bars: 19 },
] satisfies (Omit<Landing, "color"> & { bars?: number })[];

// The east shore bends twice. Offset the mapped trail itself so posts and rope stay
// beyond its full width, including the turn from OSM 10281591101 to 10281591100.
function lakesidePosts(): XZ[] {
  const road = geography.roads.find(r => r.id === 478968062 && r.nodes.some(n => n[0] === 4721396250));
  if (!road) return [];
  const first = road.nodes.findIndex(n => n[0] === 4721396250), last = road.nodes.findIndex(n => n[0] === 10281591099);
  if (last <= first) return [];
  const nodes = road.nodes.slice(first, last + 1);
  const normals = nodes.slice(1).map((b, i) => {
    const a = nodes[i], dx = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dz);
    return { x: -dz / len, z: dx / len };
  });
  const offset = road.width / 2 + 1.05;
  const edge = nodes.map(([, x, z], i) => {
    const a = normals[Math.max(i - 1, 0)], b = normals[Math.min(i, normals.length - 1)];
    const k = offset / (1 + a.x * b.x + a.z * b.z);
    return { x: x + (a.x + b.x) * k, z: z + (a.z + b.z) * k };
  });
  const posts: XZ[] = [[edge[0].x, edge[0].z]];
  for (let i = 1; i < edge.length; i++) {
    const a = edge[i - 1], b = edge[i];
    const spans = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 5.2);
    for (let j = 1; j <= spans; j++) posts.push([a.x + (b.x - a.x) * j / spans, a.z + (b.z - a.z) * j / spans]);
  }
  return posts;
}
const shorePosts = lakesidePosts();
// The shorter uphill run is visible opposite the blue notice in VR B1.
const inlandShorePosts: XZ[] = [[-673.25, 311.3], [-673.12, 316.6],
  [-673.31, 321.7], [-674.05, 326.3], [-675.05, 331.25]];
// The green fence beside the gym crossing runs along the field, with access at its ends.
const fieldFence = { at: [-20.5, 359.8] as XZ, yaw: -0.288, width: 41.0 };

function rect(mesh: WorldMesh, at: Frame, x: number, z: number, w: number, d: number, y: number, color: number) {
  mesh.quad(at(x - w / 2, y, z - d / 2), at(x - w / 2, y, z + d / 2),
    at(x + w / 2, y, z + d / 2), at(x + w / 2, y, z - d / 2), color);
}

function strip(mesh: WorldMesh, a: XZ, b: XZ, width: number, y: number, color: number) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  rect(mesh, frame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(dx, dz)), 0, 0, width, Math.hypot(dx, dz), y, color);
}

function circle(center: XZ, r: number, n = 36): WorldPoint[] {
  return Array.from({ length: n }, (_, i) => {
    const a = i * Math.PI * 2 / n;
    return { x: center[0] + r * Math.cos(a), z: center[1] + r * Math.sin(a) };
  });
}

function disk(mesh: WorldMesh, at: Frame, x: number, z: number, r: number, y: number, color: number, n = 36) {
  const first = at(x + r, y, z);
  for (let i = 1; i < n - 1; i++) {
    const a = i * Math.PI * 2 / n, b = (i + 1) * Math.PI * 2 / n;
    mesh.triangle(first, at(x + r * Math.cos(b), y, z + r * Math.sin(b)), at(x + r * Math.cos(a), y, z + r * Math.sin(a)), color);
  }
}

function ring(mesh: WorldMesh, at: Frame, outer: number, inner: number, y: number, color: number, n = 42,
  x = 0, z = 0, start = 0, sweep = Math.PI * 2) {
  for (let i = 0; i < n; i++) {
    const a = start + i * sweep / n, b = start + (i + 1) * sweep / n;
    const vertex = (r: number, t: number) => at(x + r * Math.cos(t), y, z + r * Math.sin(t));
    mesh.quad(vertex(inner, a), vertex(inner, b), vertex(outer, b), vertex(outer, a), color);
  }
}

// School VR 35 and the orthophoto show paired bench tables beside the through paths.
const terrace = frame(-9, 426, -0.17);
const terraceFloor = rectanglePoints(terrace, 0, 0, 14, 17);
const deck = frame(-10.4, 433.15, -0.17);
const deckEnd = (v: number) => 5.45 - 0.16 * v * v;
const deckFootprint = [[-1.95, 0], [-1.14, 3.68], ...[3.68, 2.75, 1.84, 0.92, 0].map(v => [deckEnd(v), v])]
  .map(([u, v]) => { const [x, , z] = deck(u, 0, v); return { x, z }; });
const tableWidth = 2.1, benchOffset = 0.8, benchDepth = 0.36;
const terraceTables = [
  [-12, 421], [-13, 425.6], [-14, 431],
  [-3.3, 421.5], [-4.2, 425.1], [-5.1, 431.6],
].map(([x, z]) => ({ center: { x, z }, at: frame(x, z, -0.17) }));

// VR 35-1 and the orthophoto put the curved red course east of the tables.
// The pale runs point to the stair head, ending at a warm threshold.
const [headLeft, headRight] = complexSunkenOpening;
const headDx = headRight.x - headLeft.x, headDz = headRight.z - headLeft.z;
const upperFrame = frame((headLeft.x + headRight.x) / 2, (headLeft.z + headRight.z) / 2, Math.atan2(-headDz, headDx));
const upperWidth = Math.hypot(headDx, headDz), upperDepth = 16.8;
export const upperCourt = pavedApron(rectanglePoints(upperFrame, 0, -upperDepth / 2, upperWidth, upperDepth), 0.054);

function drawUpperCourt(mesh: WorldMesh) {
  const at = upperFrame, width = upperWidth;
  mesh.withPaving(pavingAlong("slab", headLeft, headRight), () => {
    rect(mesh, at, 0, -upperDepth / 2, width, upperDepth, upperCourt.height, 0xc6c3b9);
    for (let i = 0; i < 10; i++) {
      const u = i - 4.5;
      rect(mesh, at, u, -upperDepth / 2, 0.48, upperDepth, 0.056, i % 2 ? 0xe5c9a4 : 0xe2ded3);
      if (i % 3 === 0) rect(mesh, at, u + 0.33, -8.1, 0.18, 4.5, 0.057, 0x887f75);
    }
    rect(mesh, at, 0, -1.38, width, 0.22, 0.057, 0xe9e1cb);
    rect(mesh, at, 0, -0.635, width, 1.27, 0.057, 0xb27e54);
  });

  // Join adjacent panels along one shared edge at each bend. The thin
  // dark channel is on the stair side, clear of the furniture.
  const course: XZ[] = [[-0.5, 418.8], [-1.77, 425.4], [-2.65, 430], [-3.3, 435.3]];
  mesh.withPaving(pavingAlong("brick", point(course[0]), point(course[3])), () => {
    for (let i = 1; i < course.length; i++) {
      const [x, z] = course[i - 1], [u, v] = course[i];
      mesh.quad([x - 0.78, 0.058, z], [u - 0.78, 0.058, v], [u + 0.78, 0.058, v], [x + 0.78, 0.058, z], 0xb9877b);
      mesh.quad([x + 0.78, 0.058, z], [u + 0.78, 0.058, v], [u + 0.93, 0.058, v], [x + 0.93, 0.058, z], 0x625e55);
    }
  });
}

function drawTerrace(mesh: WorldMesh) {
  mesh.batch("ground");
  const [a, b] = terraceFloor;
  mesh.withPaving(pavingAlong("slab", a, b), () => {
    rect(mesh, terrace, 0, 0, 14, 17, 0.054, 0xc1b9ae);
    for (let i = -4; i <= 4; i++) {
      rect(mesh, terrace, 0, i * 1.9, 14, 0.46, 0.056, i % 2 ? 0xe2c8a7 : 0x99928c);
    }
  });
  drawUpperCourt(mesh);
  // VR 35-1: a low, fan-shaped timber apron north of the paired tables.
  // Keep the two paved aisles and the stair-side brick inlay clear.
  mesh.floor(deckFootprint, 0.065, 0x734b37);
  for (let i = 0; i < 23; i++) {
    const v = i * 0.16;
    mesh.quad(deck(-1.95 + v * 0.22, 0.071, v), deck(-1.95 + (v + 0.15) * 0.22, 0.071, v + 0.15),
      deck(deckEnd(v + 0.15), 0.071, v + 0.15), deck(deckEnd(v), 0.071, v), i % 3 ? 0xb17b55 : 0xb98159);
  }
  mesh.batch("solid", { x: -10.4, z: 433.15 });
  mesh.box(deck, 0.35, 0.414, 3.32, 3.06, 0.1, 0.42, 0x714635);
  for (const u of [-1, 0.35, 1.7]) mesh.box(deck, u, 0.06, 3.32, 0.14, 0.36, 0.34, 0x664032);
  for (const { at, center } of terraceTables) {
    mesh.batch("solid", center);
    for (const seat of [-1, 0, 1]) {
      const z = seat * benchOffset, depth = seat ? benchDepth : 0.76, height = seat ? 0.46 : 0.78;
      for (const side of [-1, 1]) {
        mesh.box(at, side * (tableWidth / 2 - 0.11), 0.05, z, 0.22, height, depth, 0xd5d1ca);
      }
      mesh.box(at, 0, height - 0.04, z, tableWidth - 0.44, 0.09, depth, 0x654d42);
    }
  }
}

function pavers(mesh: WorldMesh) {
  // The renderer uses painter's order for the ground; keep paths below plaza inlays even across sector boundaries.
  mesh.batch("ground");
  for (const area of landings) {
    mesh.withPaving(pavingAlong(area.color === brick ? "brick" : "slab", point(area.at)), () =>
      rect(mesh, local(area.at, area.yaw), 0, 0, area.width, area.length, 0.045, area.color));
  }
  for (const path of Object.values(outdoorPaths)) {
    if (path === outdoorPaths.S1 || path === outdoorPaths.S2 || path === outdoorPaths.S10 ||
      path === outdoorPaths.S6 || path === outdoorPaths.S8 || path === outdoorPaths.S9) continue;
    const draw = () => {
      for (let i = 1; i < path.points.length; i++) strip(mesh, path.points[i - 1], path.points[i], path.width, 0.05, path.color);
      for (const at of path.points.slice(1, -1)) disk(mesh, local(at), 0, 0, path.width / 2, 0.05, path.color, 10);
    };
    const finish = path.color === brick ? "brick" : path === outdoorPaths.S7 ? "concrete" : "slab";
    mesh.withPaving(pavingAlong(finish, point(path.points[0]), point(path.points[1])), draw);
  }
  clockDiagonal.draw(mesh, "brick", 0xb98271, 0.09);
  facultyWalk.draw(mesh, "brick", outdoorPaths.S8.color);
  esraFrontWalk.draw(mesh, "brick", 0xb98271, 0.09);
  drawLabSidePath(mesh);
  const [mouth, bend, parking] = rotaryParkWalk.points;
  const tiles = pavingAlong("brick", point(mouth), point(parking));
  mesh.withPaving(tiles, () => {
    strip(mesh, mouth, bend, rotaryParkWalk.width, 0.05, rotaryParkWalk.color);
    strip(mesh, bend, parking, rotaryParkWalk.width, 0.05, rotaryParkWalk.color);
    disk(mesh, local(bend), 0, 0, rotaryParkWalk.width / 2, 0.05, rotaryParkWalk.color, 10);
  });
  const lip = local(parking, Math.atan2(parking[0] - bend[0], parking[1] - bend[1]));
  rect(mesh, lip, 0, -0.13, rotaryParkWalk.width, 0.25, 0.051, 0xb9b4a8);
  drawPlazaPaving(mesh);
  // The rest of the court is covered by the brick paving and raised beds.
  const { outer, inner, height } = gardenBand;
  const band = (p: WorldPoint): Vertex => [p.x, height, p.z];
  for (let i = 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length;
    mesh.quad(band(inner[i]), band(inner[j]), band(outer[j]), band(outer[i]), 0xddc4a8);
  }
  for (const crossing of crossings) {
    const at = local(crossing.at, crossing.yaw);
    const step = crossing.bars ? crossing.length / crossing.bars : 0.88;
    const margin = crossing.bars ? step / 2 : 0.35;
    for (let offset = -crossing.length / 2 + margin; offset < crossing.length / 2; offset += step)
      rect(mesh, at, 0, offset, crossing.width, Math.min(0.45, step * 0.52), 0.073, 0xf2f0df);
  }
}

function stairFlight(mesh: WorldMesh, stair: Flight) {
  mesh.batch("solid", point(stair.at));
  const at = local(stair.at, stair.yaw);
  const tread = stair.run / stair.count, riser = stair.rise / stair.count;
  for (let i = 0; i < stair.count; i++) {
    const y = (i + 1) * riser, z = (i + 0.5) * tread;
    mesh.box(at, 0, 0, z, stair.width, y, tread, i % 2 ? 0xc4bdb0 : 0xcac4b7);
    rect(mesh, at, 0, z - tread / 2 + 0.04, stair.width, 0.06, y + 0.008, 0xe0d9c7);
  }
}

// The 2024 completed-work photo shows a paved court below two open side guards,
// and the May 2026 aerial shows the pale apron joining the south walkway.
function paulStairwell(mesh: WorldMesh) {
  const paul = paulStairs, at = paulStairFrame, half = paul.width / 2, back = paulStairBack;
  const paleStone = 0xd0cec4, grayStone = 0xa6aaa5, rail = 0x2c3635;
  const top = paulApronHeight, bottom = top + paul.rise;

  mesh.batch("ground");
  // The stair mouth stays open from the continuous grade-level strip.
  for (const { x, z, w, d, color } of paulPaving) rect(mesh, at, x, z, w, d, top, color);
  rect(mesh, at, -11.2, 2.63, 4.03, 4.92, top + 0.004, 0x83945d);

  mesh.batch("stairwell", point(paul.at));
  for (const side of [-1, 1]) {
    const x = half * side;
    const face = (y0: number, y1: number, color: number) => mesh.quad(at(x, y0, 0), at(x, y1, 0),
      at(x, y1, back), at(x, y0, back), color);
    face(bottom, top, side < 0 ? 0xb6b7b0 : grayStone);
  }
  const tread = paul.run / paul.count;
  for (let i = 0; i < paul.count; i++) {
    const near = i * tread, far = near + tread;
    const y = top + paul.rise * i / paul.count, next = top + paul.rise * (i + 1) / paul.count;
    rect(mesh, at, 0, (near + far) / 2, paul.width, tread, y, i % 2 ? 0xd8d6cc : paleStone);
    mesh.quad(at(-half, y, far), at(half, y, far), at(half, next, far), at(-half, next, far), 0xa3a6a2);
    // Leave both outer treads and the center aisle clear of the separate blue seat pads.
    if (i === 3 || i === 7 || i === 11) {
      for (const side of [-1, 1]) {
        const center = side * 4.22;
        for (let pad = 0; pad < 4; pad++)
          rect(mesh, at, center + (pad - 1.5) * 1.06, (near + far) / 2, 1.03, 0.27, y + 0.045, 0x326baf);
      }
    }
  }
  const landingMiddle = paul.run + paulLandingDepth / 2;
  rect(mesh, at, 0, landingMiddle, paul.width, paulLandingDepth, bottom, 0xc8c9bf);
  for (const x of [-7.12, -2.65, 1.82, 6.20]) rect(mesh, at, x, landingMiddle, 1.48, paulLandingDepth - 0.16, bottom + 0.009, 0x828986);
  rect(mesh, at, 4.70, landingMiddle, 0.38, 0.46, bottom + 0.013, 0x948571);
  rect(mesh, at, 4.70, landingMiddle - 0.52, 0.12, 0.59, bottom + 0.012, 0x525f5d);

  const facade = back - 0.024;
  const doorFace = (x0: number, x1: number, y0: number, y1: number, d: number, color: number) =>
    mesh.quad(at(x0, y0, d), at(x0, y1, d), at(x1, y1, d), at(x1, y0, d), color);
  doorFace(-half, half, bottom, top, facade, 0xc5c7c1);
  for (const x of [-6.525, -2.175, 2.175, 6.525]) {
    const left = x - 1.25, right = x + 1.25;
    doorFace(left - 0.08, right + 0.08, bottom + 0.02, -0.29, facade - 0.015, 0xa8b4ae);
    doorFace(left, right, bottom + 0.08, -0.41, facade - 0.031, 0x334f4c);
    doorFace(x - 0.026, x + 0.026, bottom + 0.08, -0.42, facade - 0.042, 0xacb9ac);
    doorFace(left, right, -0.78, -0.73, facade - 0.042, 0x9da9a1);
    const shade = facade - 1.0;
    const a = at(left - 0.27, 0.008, facade), b = at(left - 0.27, -0.28, shade);
    const c = at(right + 0.27, -0.28, shade), d = at(right + 0.27, 0.008, facade);
    mesh.painted(a, b, c, [0x6a9bc8, 0x38668b, 0x38668b]);
    mesh.painted(a, c, d, [0x6a9bc8, 0x38668b, 0x6a9bc8]);
  }

  // Keep the above-grade guards in the ordinary solid layer, outside the B1 shader mask.
  mesh.batch("solid", point(paul.at));
  for (const side of [-1, 1]) {
    const x = (half + 0.13) * side;
    rect(mesh, at, x, back / 2, 0.26, back, top + 0.026, 0xd2d2c9);
    const slat = (d0: number, d1: number, y0: number, y1: number) => mesh.quad(at(x, y0, d0), at(x, y1, d0),
      at(x, y1, d1), at(x, y0, d1), rail);
    slat(0.07, back - 0.08, 1.01, 1.06);
    slat(0.07, back - 0.08, 0.16, 0.205);
    for (let d = 0.084; d <= back - 0.09; d += 0.42)
      mesh.triangle(at(x, 0.15, d), at(x, 1.04, d - 0.034), at(x, 1.04, d + 0.034), rail);
  }
}

// The walk remains outdoors. Smooth each staircase for the camera while the mesh keeps individual treads.
export function outdoorSurfaceHeight(x: number, z: number) {
  if (Math.abs(x - gardenCenter.x) < 5.5 && Math.abs(z - gardenCenter.z) < 5.5) {
    if (insideRing(x, z, gardenPaving.points)) return gardenPaving.height;
    if (insideRing(x, z, gardenBand.outer) && !insideRing(x, z, gardenBand.inner)) return gardenBand.height;
  }
  if (x > -14 && x < -4 && z > 432 && z < 438 && insideRing(x, z, deckFootprint)) return 0.071;
  if (x > -18 && x < 0 && z > 416 && z < 436 && insideRing(x, z, terraceFloor)) return 0.054;
  if (x >= -60 && x <= 40 && z >= 363 && z <= 392) {
    const here = { x, z };
    for (let i = 1; i < trackWalk.length; i++) {
      if (distanceToEdge(here, trackWalk[i - 1], trackWalk[i]) <= outdoorPaths.S7.width / 2) return 0.05;
    }
  }
  const lakeshore = lakePavingHeight(x, z);
  if (lakeshore) return lakeshore;
  for (const stair of allStairs) {
    const dx = x - stair.at[0], dz = z - stair.at[1];
    const forward = dx * stair.sine + dz * stair.cosine;
    const right = dx * stair.cosine - dz * stair.sine;
    if (stair === allStairs[0]) {
      if (Math.abs(right) <= stair.width / 2 && forward >= 0 && forward <= paulStairBack)
        return paulApronHeight + stair.rise * Math.min(1, forward / stair.run);
      if (right >= -14.0 && right <= 39.0 && forward >= -1.84 && forward <= 5.26 &&
        paulPaving.some(p => Math.abs(right - p.x) <= p.w / 2 && Math.abs(forward - p.z) <= p.d / 2))
        return paulApronHeight;
      continue;
    }
    if (Math.abs(right) > stair.width / 2 || forward < 0) continue;
    const landing = 0.25;
    if (forward <= stair.run + landing) return stair.rise * Math.min(1, forward / stair.run);
  }
  return 0;
}
const allStairs = [paulStairs, ...stairs].map(s => ({ ...s, sine: Math.sin(s.yaw), cosine: Math.cos(s.yaw) }));

function drawFountain(mesh: WorldMesh) {
  const at = local(fountain);
  // Trace the open rotary from the October 2025 north-up image. The mapped
  // road centre lines alone left green wedges at the foot of the basin.
  const apron: XZ[] = [[-175, 568], [-171, 555], [-165, 551], [-162.4, 552], [-158, 545],
    [-152.8, 540.5], [-144.6, 529.2], [-133.2, 533], [-128.8, 539.3], [-123.2, 541.4], [-115.4, 549.7],
    [-119, 560], [-122.2, 570.4], [-125, 579.2], [-129, 582], [-135, 583], [-154, 579], [-167.4, 574.2]];
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", point(fountain)), () => mesh.floor(apron.map(point), 0.033, 0x858582));
  // The June 2026 view from the fire bay also shows the westbound arrow
  // between the triangles, beyond the four curved circulation arrows.
  const arrows: [tail: XZ, bend: XZ, head: XZ, tip: XZ][] = [
    [[-154.0, 561.1], [-155.2, 559.7], [-155.9, 558.2], [-156.3, 556.4]],
    [[-150.4, 542.6], [-149.1, 541.5], [-147.6, 540.6], [-145.6, 539.6]],
    [[-134.0, 542.8], [-133.4, 544.5], [-132.8, 546.2], [-132.5, 548.0]],
    [[-135.4, 563.6], [-136.7, 564.7], [-138.4, 565.4], [-140.1, 565.9]],
    [[-144.2, 568.1], [-145.9, 567.6], [-147.6, 567.2], [-149.2, 566.8]],
  ];
  const paintHeight = 0.038, whitePaint = 0xe7e4de;
  for (const [tail, bend, head, tip] of arrows) {
    drawParkingLine(mesh, tail, bend, paintHeight, whitePaint, 0.22);
    drawParkingLine(mesh, bend, head, paintHeight, whitePaint, 0.22);
    const dx = tip[0] - head[0], dz = tip[1] - head[1];
    const scale = 0.37 / Math.hypot(dx, dz);
    mesh.triangle([head[0] - dz * scale, paintHeight, head[1] + dx * scale], [tip[0], paintHeight, tip[1]],
      [head[0] + dz * scale, paintHeight, head[1] - dx * scale], whitePaint);
  }
  mesh.batch("solid", point(fountain));
  const edge = (r: number, y: number, angle: number) => at(r * Math.cos(angle), y, r * Math.sin(angle));
  // June 2026 views show a recessed blue liner and a pale coping over individual gray stones.
  const sides = 36, turn = 2 * Math.PI / sides;
  // Keep the observed ring thickness while enlarging the pool, rather than
  // stretching its central sculpture, coping and hedge by the same factor.
  const rim = auditoriumFountain.rim, liner = rim - 1.22;
  for (let i = 0; i < sides; i++) {
    const a = i * turn, b = (i + 1) * turn;
    mesh.quad(edge(rim - 0.07, 0, a), edge(rim - 0.07, 0.56, a),
      edge(rim - 0.07, 0.56, b), edge(rim - 0.07, 0, b), 0x515959);
    // Offset joints in the two courses. Each face narrows independently
    // against the mortar backing, below the continuous pale coping.
    const shades = [0x858783, 0x707674, 0xa19e93, 0x939490, 0x717d7a];
    for (let row = 0; row < 2; row++) {
      const count = 2 + (i + row) % 2;
      const joint = (j: number) => a + turn * (j + (j > 0 && j < count ? 0.19 * Math.sin(i * 11 + j) : 0)) / count;
      for (let j = 0; j < count; j++) {
        const low = row ? 0.297 : 0.033, high = row ? 0.539 : 0.28;
        const r = rim - 0.02 - 0.012 * Math.cos(i * 5 + j);
        mesh.quad(edge(r, low, joint(j) + 0.003), edge(r, high, joint(j) + 0.006),
          edge(r, high, joint(j + 1) - 0.002), edge(r, low, joint(j + 1) - 0.006), shades[(i + 2 * j + row) % shades.length]);
      }
    }
    mesh.quad(edge(rim, 0.55, a), edge(rim, 0.66, a), edge(rim, 0.66, b), edge(rim, 0.55, b), 0xb6afa1);
    mesh.quad(edge(liner - 0.12, 0.17, b), edge(liner, 0.66, b),
      edge(liner, 0.66, a), edge(liner - 0.12, 0.17, a), 0x22bce4);
  }
  ring(mesh, at, rim, liner, 0.66, 0xcbbda5, sides);
  disk(mesh, at, 0, 0, liner - 0.1, 0.175, 0x5cd7ec, sides);

  // The east access break and the smaller breaks around the rim keep the coping visible.
  mesh.withFinish("greenery", () => {
    const gaps = new Set([11, 24, 36, 37]);
    for (let i = 0; i < 38; i++) {
      if (gaps.has(i)) continue;
      const a = i * Math.PI / 19, b = (i + 1) * Math.PI / 19;
      const outerA = edge(rim - 0.26, 0.66, a), outerB = edge(rim - 0.26, 0.66, b);
      const innerA = edge(liner + 0.04, 0.66, a), innerB = edge(liner + 0.04, 0.66, b);
      const height = (index: number) => 0.98 + 0.021 * ((index % 38) % 4);
      const crownOuterA = edge(rim - 0.44, height(i), a), crownOuterB = edge(rim - 0.44, height(i + 1), b);
      const crownInnerA = edge(liner + 0.2, height(i) + 0.029, a), crownInnerB = edge(liner + 0.2, height(i + 1) + 0.029, b);
      mesh.quad(outerA, crownOuterA, crownOuterB, outerB, 0x587b32);
      mesh.quad(crownInnerA, crownInnerB, crownOuterB, crownOuterA, [0x688a34, 0x77943e, 0x709036][i % 3]);
      mesh.quad(innerB, crownInnerB, crownInnerA, innerA, 0x64843b);
      if (gaps.has(i + 1)) mesh.quad(outerB, crownOuterB, crownInnerB, innerB, 0x597931);
      if (gaps.has((i + 37) % 38)) mesh.quad(innerA, crownInnerA, crownOuterA, outerA, 0x597931);
    }
  });
  // A fluted lower bowl and spaced ribs support the ledge below the globe.
  mesh.column(at(0, 0.17, 0), at(0, 0.42, 0), 1.15, 1.23, 0x526b71, 24, false);
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18, b = (i + 1) * Math.PI / 18;
    mesh.quad(edge(1.24, 0.42, a), edge(1.99, 1.58, a), edge(1.99, 1.58, b), edge(1.24, 0.42, b),
      i % 2 ? 0x69848a : 0x526e78);
  }
  // The narrow shadow under each projecting lip breaks up the pale edge.
  mesh.column(at(0, 1.51, 0), at(0, 1.58, 0), 1.98, 2.01, 0x384b4e, 28, false);
  mesh.column(at(0, 1.58, 0), at(0, 1.73, 0), 2.00, 1.98, 0xbab8a7, 28);
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.12) * Math.PI / 4, b = (i + 0.89) * Math.PI / 4;
    const A = edge(1.02, 1.73, a), B = edge(1.02, 1.73, b);
    const C = edge(1.52, 3.00, a), D = edge(1.52, 3.00, b);
    mesh.quad(A, C, D, B, 0x819396);
    mesh.triangle(A, edge(0.65, 1.73, a), C, 0x54656a);
    mesh.triangle(B, D, edge(0.65, 1.73, b), 0x54656a);
  }
  mesh.column(at(0, 2.92, 0), at(0, 2.98, 0), 1.70, 1.79, 0x394d50, 26, false);
  mesh.column(at(0, 2.98, 0), at(0, 3.19, 0), 1.79, 1.96, 0xa6a69b, 26);
  // 1212021189, 1204 and 1208. Radial metal strips run from the
  // bright upper cap through the equator into the dark lower bowl.
  const layers = 8;
  for (let i = 0; i < layers; i++) {
    const low = (i / layers - 0.5) * Math.PI, high = ((i + 1) / layers - 0.5) * Math.PI;
    mesh.column(at(0, 4.16 + 0.98 * Math.sin(low), 0), at(0, 4.16 + 0.98 * Math.sin(high), 0),
      1.10 * Math.cos(low), 1.10 * Math.cos(high), [0x414b42, 0x4c574b, 0x686b55, 0x7d7b60,
        0xb49a6e, 0xd1b37a, 0xd9bf87, 0xdcca9b][i], 20, false);
    const seam = (lat: number, az: number) => edge(1.112 * Math.cos(lat), 4.16 + 0.99 * Math.sin(lat), az);
    for (let j = 0; j < 20; j++) {
      const a = j * Math.PI / 10, b = a + 0.028;
      mesh.quad(seam(low, a), seam(high, a), seam(high, b), seam(low, b), i < 4 ? 0x394c46 : 0x89795a);
    }
  }
  for (const side of [-1, 1]) {
    const body = at(side * 0.29, 5.15, side * 0.05), head = at(side * 0.12, 5.29, side * 0.12);
    const shoulder = at(side * 0.31, 5.24, side * 0.10);
    mesh.triangle(body, head, at(side * 0.38, 5.25, -side * 0.14), 0x424d46);
    mesh.quad(body, shoulder, at(side * 0.55, 5.64, side * 0.16), at(side * 0.48, 5.36, -side * 0.01), 0x48504a);
    mesh.triangle(body, at(side * 0.41, 5.49, -side * 0.23), shoulder, 0x52584b);
  }

  // The recent street views show the rings of nozzles with the spray turned off.
  for (const [radius, count] of [[2.82, 24], [3.13, 28]]) {
    ring(mesh, at, radius + 0.022, radius - 0.022, 0.26, 0x607f88, count);
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI * 2 / count;
      mesh.quad(edge(radius, 0.22, a - 0.008), edge(radius, 0.44, a - 0.006),
        edge(radius, 0.44, a + 0.006), edge(radius, 0.22, a + 0.008), 0xa7b9bb);
    }
  }
}

function roundedRectangle(a: Frame, w: number, d: number, r: number): XZ[] {
  const result: XZ[] = [];
  for (let i = 0; i < 4; i++) {
    const t = i * Math.PI / 2, cx = (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r);
    const cz = (i < 2 ? 1 : -1) * (d / 2 - r);
    for (let j = 0; j <= 6; j++) {
      const angle = t + Math.PI * j / 12;
      const [x, , z] = a(cx + r * Math.cos(angle), 0, cz + r * Math.sin(angle));
      result.push([x, z]);
    }
  }
  return result;
}

// OSM 1484838183 still labels the southern court "basketball". The university's
// 2022 opening photos and aerial markings place futsal there and basketball north.
const futsal = { at: [88.3, 343.8] as XZ, yaw: -0.285, width: 16, length: 29.3 };
const basketball = { at: [79.4, 374.3] as XZ, yaw: -0.285, width: 14.5, length: 24.6 };
const courtWhite = 0xf2efde;
// Goal centres sit on the painted end lines, 2% inside the long OSM pitch edges.
const pitch = frame(18.55, 331.5, -Math.atan2(27.7, 95.3));
const soccerGoals = [-1, 1].map(end => {
  const [x, , z] = pitch(end * 0.48 * Math.hypot(95.3, 27.7), 0, 0);
  return { x, z, at: frame(x, z, end * Math.PI / 2 - Math.atan2(27.7, 95.3)) };
});
// The shorter east fence has a pedestrian gate toward its north end (opening photo).
// Keep its opening clear in both the rendered panels and the movement geometry.
const futsalFrame = local(futsal.at, futsal.yaw);
const basketFrame = local(basketball.at, basketball.yaw);
export const courtSurfaces = [
  { at: futsalFrame, center: -0.7, width: 18.1, depth: 35.3, color: 0x65814c },
  { at: basketFrame, center: 1.85, width: 17.4, depth: 33.2, color: 0x64a18b },
].map(({ at, center, width, depth, color }) => ({
  color,
  points: [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([side, end]) => {
    const [x, , z] = at(side * width / 2, 0, center + end * depth / 2);
    return { x, z };
  }),
}));
const courtFenceRuns = [
  { x: -8.95, z: -0.7, length: 35.2, across: false, height: 3.7 },
  { x: 0, z: -18.3, length: 17.9, across: true, height: 3.7 },
  { x: 0, z: 16.9, length: 17.9, across: true, height: 3.7 },
  { x: 8.95, z: -4.85, length: 26.9, across: false, height: 1.45 },
  { x: 8.95, z: 13.6, length: 6.6, across: false, height: 1.45 },
].map(panel => ({ ...panel, court: futsal, base: 0 }));
// From the public lane in June 2026, the upper green fence remains visible above
// the east spectator terraces, as does the north fence along the basketball apron.
const spectatorStand = { front: 10.35, centerZ: -0.7, length: 31.2, rows: 5, depth: 0.74, rise: 0.29 };
const standDepth = spectatorStand.rows * spectatorStand.depth, standHeight = spectatorStand.rows * spectatorStand.rise;
courtFenceRuns.push(
  { court: futsal, x: spectatorStand.front + standDepth, z: spectatorStand.centerZ, length: spectatorStand.length, across: false, base: standHeight, height: 1.41 },
  { court: basketball, x: 0, z: 18.45, length: 17.4, across: true, base: 0, height: 2.1 },
);
const fencePanels = courtFenceRuns.map(panel => {
  const [x, , z] = local(panel.court.at, panel.court.yaw)(panel.x, 0, panel.z);
  return { ...panel, x, z, at: frame(x, z, panel.court.yaw + (panel.across ? Math.PI / 2 : 0)) };
});

function goalNet(mesh: WorldMesh, at: Frame, width: number, height: number, depth: number) {
  const net = (x: number, y: number) => at(x, y, depth * (1 - 0.65 * y / height));
  const columns = Math.round(width / 0.29), rows = Math.round(height / 0.27);
  for (let i = 0; i <= columns; i++) {
    const x = width * i / columns - width / 2;
    mesh.quad(net(x, 0.07), net(x, height), net(x + 0.025, height), net(x + 0.025, 0.07), courtWhite);
    mesh.quad(at(x, height, 0), net(x, height), net(x + 0.025, height), at(x + 0.025, height, 0), courtWhite);
  }
  for (let i = 1; i <= rows; i++) {
    const y = height * i / rows;
    mesh.quad(net(-width / 2, y), net(width / 2, y), net(width / 2, y + 0.025), net(-width / 2, y + 0.025), courtWhite);
  }
}

function courtFixtures(mesh: WorldMesh) {
  for (const goal of soccerGoals) {
    const { at } = goal;
    mesh.batch("solid", goal);
    for (const x of [-3.66, 3.66]) {
      mesh.box(at, x, 0, 0, 0.11, 2.44, 0.11, courtWhite);
      mesh.box(at, x, 0, 0.8, 0.065, 0.065, 1.6, courtWhite);
    }
    mesh.box(at, 0, 2.44, 0, 7.43, 0.11, 0.11, courtWhite);
    goalNet(mesh, at, 7.32, 2.44, 1.6);
  }
  mesh.batch("solid", point(futsal.at));
  const stand = spectatorStand;
  for (let i = 0; i < stand.rows; i++) {
    const x = stand.front + (i + 0.5) * stand.depth;
    mesh.box(futsalFrame, x, 0, stand.centerZ, stand.depth, (i + 1) * stand.rise, stand.length, i % 2 ? 0x8c897a : 0x969487);
  }
  for (const panel of fencePanels) {
    mesh.batch("solid", panel);
    const { at, base, height, length } = panel, half = length / 2, spans = Math.ceil(length / 3.1);
    for (let i = 0; i <= spans; i++) {
      const z = length * i / spans - half;
      mesh.box(at, 0, base, z, 0.08, height, 0.08, 0x347950);
    }
    for (const y of [base + 0.15, base + height - 0.08])
      mesh.quad(at(0, y, -half), at(0, y + 0.055, -half), at(0, y + 0.055, half), at(0, y, half), 0x599363);
    for (let z = -half + 0.32; z < half; z += 0.38)
      mesh.quad(at(0, base + 0.15, z), at(0, base + height - 0.08, z), at(0, base + height - 0.08, z + 0.017), at(0, base + 0.15, z + 0.017), 0x679775);
  }
  for (const end of [-1, 1]) {
    const at = futsalFrame, z = end * futsal.length / 2;
    mesh.batch("solid", point(futsal.at));
    for (const x of [-1.5, 1.5]) {
      for (let i = 0; i < 5; i++) mesh.box(at, x, i * 0.4, z, 0.09, 0.4, 0.09, i % 2 ? 0xd3473c : courtWhite);
      mesh.box(at, x, 0, z + end * 0.475, 0.05, 0.06, 0.95, courtWhite);
    }
    for (let i = 0; i < 7; i++) mesh.box(at, (i - 3) * (3.08 / 7), 2, z, 3.08 / 7, 0.09, 0.09, i % 2 ? 0xd3473c : courtWhite);
    goalNet(mesh, (x, y, depth) => at(x, y, z + end * depth), 3, 2, 0.95);

    mesh.batch("solid", point(basketball.at));
    const basket = basketFrame, baseline = end * basketball.length / 2;
    mesh.box(basket, 0, 0, baseline + end * 0.65, 0.16, 3.45, 0.16, 0x677e73);
    mesh.box(basket, 0, 3.34, baseline - end * 0.12, 0.12, 0.11, 1.55, 0x758e82);
    mesh.box(basket, 0, 2.9, baseline - end * 0.92, 1.8, 1.06, 0.07, 0xe1e6dc);
    ring(mesh, basket, 0.25, 0.21, 3.05, 0xd25a35, 14, 0, baseline - end * 1.22);
  }
}

function pairedCourts(mesh: WorldMesh) {
  mesh.batch("ground");
  for (const court of courtSurfaces) mesh.floor(court.points, 0.046, court.color);
  for (const court of [futsal, basketball]) {
    const at = local(court.at, court.yaw), w = court.width, d = court.length;
    const paint = (x: number, z: number, width: number, depth: number) => rect(mesh, at, x, z, width, depth, 0.066, courtWhite);
    paint(0, 0, w, 0.12);
    ring(mesh, at, 1.85, 1.72, 0.066, courtWhite, 24);
    for (const end of [-1, 1]) {
      const z = end * d / 2, start = end > 0 ? Math.PI : 0;
      paint(end * w / 2, 0, 0.12, d);
      paint(0, z, w, 0.12);
      if (court === futsal) {
        ring(mesh, at, 5.1, 4.97, 0.066, courtWhite, 20, 0, z, start, Math.PI);
      } else {
        for (const side of [-1, 1]) paint(side * 2.4, z - end * 2.75, 0.12, 5.5);
        paint(0, z - end * 5.5, 4.8, 0.12);
        ring(mesh, at, 1.82, 1.70, 0.066, courtWhite, 14, 0, z - end * 5.5, start, Math.PI);
        ring(mesh, at, 6.32, 6.20, 0.066, courtWhite, 24, 0, z - end * 1.22, start, Math.PI);
        for (const side of [-1, 1]) paint(side * 6.26, z - end * 0.61, 0.12, 1.22);
      }
    }
  }
  courtFixtures(mesh);
}

function sports(mesh: WorldMesh) {
  const at = frame(18.7, 331.6, -0.288);
  mesh.batch("ground");
  const edges = (margin: number) => roundedRectangle(at, 99.3 + 2 * margin, 62.8 + 2 * margin, 3.6 + margin);
  const inner = edges(0), outer = edges(5.5);
  for (let i = 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length;
    const corner = ([x, z]: XZ): Vertex => [x, 0.049, z];
    mesh.quad(corner(inner[i]), corner(outer[i]), corner(outer[j]), corner(inner[j]), 0xb67862);
  }
  for (const m of [0.18, 1.5, 2.8, 4.1, 5.38]) {
    const line = edges(m);
    for (let i = 0; i < line.length; i++) strip(mesh, line[i], line[(i + 1) % line.length], 0.065, 0.055, 0xe0baa3);
  }
  mesh.batch("solid", point(fieldFence.at));
  const fence = local(fieldFence.at, fieldFence.yaw), half = fieldFence.width / 2;
  for (let i = 0; i <= 11; i++) {
    const x = -half + fieldFence.width * i / 11;
    mesh.column(fence(x, 0, 0), fence(x, 2.18, 0), 0.055, 0.055, 0x48846a, 5);
  }
  for (const y of [0.18, 0.80, 1.45, 2.12]) mesh.box(fence, 0, y, 0, fieldFence.width, 0.045, 0.04, 0x65937b);
  for (let x = -half + 0.42; x < half - 0.1; x += 0.5) {
    mesh.quad(fence(x, 0.18, 0), fence(x, 2.14, 0), fence(x + 0.025, 2.14, 0), fence(x + 0.025, 0.18, 0), 0x689b7e);
  }
  for (const court of courts) {
    const courtFrame = local(court.at, court.yaw);
    mesh.batch("ground");
    rect(mesh, courtFrame, 0, 0, court.count * 15.1 + 1.6, 32, 0.046, court.border);
    for (let i = 0; i < court.count; i++) {
      const cx = (i - (court.count - 1) / 2) * 15.1;
      rect(mesh, courtFrame, cx, 0, 10.97, 23.77, 0.052, court.surface);
      for (const side of [-1, 1]) {
        for (const sideline of [4.115, 5.485]) rect(mesh, courtFrame, cx + side * sideline, 0, 0.10, 23.8, 0.063, ivory);
        rect(mesh, courtFrame, cx, side * 11.885, 11.0, 0.10, 0.063, ivory);
        rect(mesh, courtFrame, cx, side * 6.4, 8.23, 0.10, 0.063, ivory);
      }
      rect(mesh, courtFrame, cx, 0, 0.10, 12.8, 0.063, ivory);
    }
    mesh.batch("solid", point(court.at));
    for (let i = 0; i < court.count; i++) {
      const cx = (i - (court.count - 1) / 2) * 15.1;
      for (const x of [-6.4, 6.4]) mesh.column(courtFrame(cx + x, 0, 0), courtFrame(cx + x, 1.08, 0), 0.06, 0.06, 0x58655d);
      // Open mesh catches the light while preserving the view through the net.
      for (let x = cx - 6.3; x < cx + 6.35; x += 0.42)
        mesh.quad(courtFrame(x, 0.15, 0), courtFrame(x, 0.94, 0), courtFrame(x + 0.024, 0.94, 0), courtFrame(x + 0.024, 0.15, 0), 0x535e54);
      for (const y of [0.16, 0.43, 0.70, 0.94]) {
        const top = y + (y > 0.9 ? 0.055 : 0.025);
        mesh.quad(courtFrame(cx - 6.4, y, 0), courtFrame(cx - 6.4, top, 0),
          courtFrame(cx + 6.4, top, 0), courtFrame(cx + 6.4, y, 0), y > 0.9 ? ivory : 0x535e54);
      }
    }
  }
  pairedCourts(mesh);
}

// The brochure locates C behind Zion Hall and D east of the science halls.
const courts = [
  { at: [-270.8, 719.3] as XZ, yaw: 0.14, count: 3, border: 0xc8ad81, surface: 0xbda57f },
  { at: [34.0, 619.2] as XZ, yaw: -0.30, count: 2, border: 0xb98f76, surface: 0x8ca483 },
];

const benches = [
  { at: [oyat[0] - 3.2, oyat[1] - 2.1], yaw: 0.53, width: 3.15 },
  { at: [oyat[0] + 0.4, oyat[1] - 3.4], yaw: 0.13, width: 3.15 },
  { at: [oyat[0] + 3.4, oyat[1] - 1.8], yaw: -0.97, width: 3.0 },
  { at: [oyat[0] - 2.0, oyat[1] + 2.8], yaw: -0.35, width: 2.8 },
] satisfies { at: XZ; yaw: number; width: number }[];

function lakeWater(mesh: WorldMesh) {
  const ring = geography.greenery.find(area => area.kind === "water")!.nodes.map(([, x, z]) => ({ x, z }));
  // This interior point sees every edge of the OSM lake polygon, including its western notch.
  const center = { x: -734, z: 299 };
  mesh.batch("solid", center);
  const surface = (p: WorldPoint): Vertex => [p.x, 0.025, p.z];
  function tint(p: WorldPoint, light = 0) {
    const shore = Math.min(...ring.map((a, i) => distanceToEdge(p, a, ring[(i + 1) % ring.length])));
    const deep = Math.min(1, shore / 14), west = Math.min(1, Math.max(0, (center.x - p.x) / 30));
    return (Math.round(132 - 16 * deep - 20 * west + light) << 16) |
      (Math.round(166 - 4 * deep - 15 * west + light) << 8) |
      Math.round(151 + 14 * deep - 16 * west + light);
  }
  const midway = (p: WorldPoint) => ({ x: p.x * 0.66 + center.x * 0.34, z: p.z * 0.66 + center.z * 0.34 });
  const panel = (a: WorldPoint, b: WorldPoint, c: WorldPoint) =>
    mesh.painted(surface(a), surface(b), surface(c), [tint(a), tint(b), tint(c)]);
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length], innerA = midway(a), innerB = midway(b);
    panel(a, innerB, b);
    panel(a, innerA, innerB);
    panel(innerA, center, innerB);
  }
  // Dispersed, tapered highlights leave most of the sheltered water undisturbed.
  for (let i = 1; i <= 74; i++) {
    const x = -772 + ((i * 0.754877666) % 1) * 87, z = 260 + ((i * 0.569840296) % 1) * 79;
    const p = { x, z }, length = 0.85 + ((i * 0.414213562) % 1) * 1.65;
    if (!insideRing(x, z, ring) || ring.some((a, j) => distanceToEdge(p, a, ring[(j + 1) % ring.length]) < length + 0.3)) continue;
    const base = tint(p), glint = tint(p, 10 + i % 6), y = 0.048;
    const tip: Vertex = [x - 0.12, y, z - length], end: Vertex = [x + 0.13, y, z + length];
    const edge: Vertex = [x - 0.08, y, z], crest: Vertex = [x + 0.07, y, z + 0.12];
    mesh.painted(tip, edge, crest, [base, base, glint]);
    mesh.painted(crest, edge, end, [glint, base, base]);
  }
}

function lakeside(mesh: WorldMesh) {
  lakeWater(mesh);
  drawLakePaving(mesh);
  for (const row of [shorePosts, inlandShorePosts]) {
    for (let i = 0; i < row.length; i++) {
      const [x, z] = row[i];
      mesh.batch("solid", { x, z });
      mesh.column([x, 0, z], [x, 0.84, z], 0.10, 0.085, 0x87694a, 6);
      if (!i) continue;
      const [px, pz] = row[i - 1];
      for (const height of [0.36, 0.72]) {
        for (let k = 0; k < 3; k++) {
          const rope = (t: number, h: number): Vertex =>
            [px + (x - px) * t, height - 0.38 * t * (1 - t) + h, pz + (z - pz) * t];
          mesh.quad(rope(k / 3, 0), rope(k / 3, 0.034), rope((k + 1) / 3, 0.034), rope((k + 1) / 3, 0), 0xbdb4a1);
        }
      }
    }
  }
  drawLakeLandscape(mesh);
  mesh.batch("solid", point(pavilion));
  const shelter = local(pavilion);
  mesh.column(shelter(0, 0, 0), shelter(0, 0.2, 0), 2.5, 2.5, 0xa9a294, 6);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, x = 1.88 * Math.cos(a), z = 1.88 * Math.sin(a);
    mesh.column(shelter(x, 0.2, z), shelter(x, 2.48, z), 0.14, 0.13, 0x8b543a, 8);
  }
  drawLakePavilionRoof(mesh);
  mesh.batch("ground");
  const hill = local(oyat, 0.20);
  disk(mesh, hill, 0, 0, 4.9, 0.048, 0xb0ab95, 13);
  for (let i = 0; i < 17; i++) {
    const angle = i * 2.4, radius = Math.sqrt((i + 1) / 18) * 4.35;
    disk(mesh, hill, Math.sin(angle) * radius, Math.cos(angle) * radius, 0.56 + (i % 3) * 0.10, 0.055, i % 2 ? 0xc1baa6 : 0x9e9e8d, 5 + i % 3);
  }
  mesh.batch("solid", point(oyat));
  for (const [x, z, w, h] of [[-0.7, 0.3, 1.1, 0.48], [0.1, 0.3, 1.2, 0.72], [0.75, 0.4, 0.8, 0.64]]) {
    mesh.column(hill(x, 0, z), hill(x, h, z), w * 0.57, w * 0.43, 0xa49b82, 5);
  }
  for (const bench of benches) {
    const b = local(bench.at, bench.yaw);
    for (const s of [-1, 1]) mesh.box(b, s * (bench.width / 2 - 0.45), 0.03, 0, 0.25, 0.37, 0.38, 0x665744);
    for (const z of [-0.16, 0, 0.16]) mesh.box(b, 0, 0.40, z, bench.width, 0.10, 0.15, 0x83674e);
  }
}

function rectanglePoints(at: Frame, x: number, z: number, w: number, d: number) {
  return [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([sx, sz]) => {
    const [px, , pz] = at(x + sx * w / 2, 0, z + sz * d / 2);
    return { x: px, z: pz };
  });
}

export const outdoorFootprints = [
  { points: rectanglePoints(deck, 0.35, 3.32, 3.06, 0.42) },
  ...terraceTables.map(({ at }) => ({ points: rectanglePoints(at, 0, 0, tableWidth, 2 * benchOffset + benchDepth) })),
  ...futsalEntranceFootprints,
  studentTennisHedge, studentScreenFootprint,
  { points: circle(fountain, auditoriumFountain.rim) },
  ...fencePanels.map(panel => ({ points: rectanglePoints(panel.at, 0, 0, 0.08, panel.length) })),
  { points: rectanglePoints(futsalFrame, spectatorStand.front + standDepth / 2, spectatorStand.centerZ, standDepth, spectatorStand.length) },
  { points: rectanglePoints(local(fieldFence.at, fieldFence.yaw), 0, 0, fieldFence.width, 0.12) },
  ...shorePosts.slice(1).map(([x, z], i) => {
    const [ax, az] = shorePosts[i], dx = x - ax, dz = z - az;
    const at = frame((ax + x) / 2, (az + z) / 2, Math.atan2(dx, dz));
    return { points: rectanglePoints(at, 0, 0, 0.065, Math.hypot(dx, dz)) };
  }),
  ...benches.map(b => ({ points: rectanglePoints(local(b.at, b.yaw), 0, 0, b.width, 0.47) })),
  { points: rectanglePoints(local(oyat, 0.2), 0, 0.3, 2.2, 0.85) },
  ...[-1, 1].map(s => ({ points: rectanglePoints(paulStairFrame, s * (paulStairs.width / 2 + 0.13), paulStairBack / 2, 0.26, paulStairBack) })),
  { points: rectanglePoints(paulStairFrame, 0, paulStairBack + 0.03, paulStairs.width, 0.14) },
  ...courts.flatMap(c => Array.from({ length: c.count }, (_, i) => ({ points:
    rectanglePoints(local(c.at, c.yaw), (i - (c.count - 1) / 2) * 15.1, 0, 12.8, 0.12) }))),
];
export const outdoorPosts = [
  ...[...shorePosts, ...inlandShorePosts].map(([x, z]) => ({ x, z, radius: 0.10 })),
  ...lakeSlopeTrees,
  ...tennisLandscapeTrunks,
  ...soccerGoals.flatMap(goal => [-3.66, 3.66].map(side => {
    const [x, , z] = goal.at(side, 0, 0);
    return { x, z, radius: 0.08 };
  })),
  ...[-1, 1].flatMap(end => {
    const posts = [basketFrame(0, 0, end * (basketball.length / 2 + 0.65)),
      ...[-1.5, 1.5].map(x => futsalFrame(x, 0, end * futsal.length / 2))];
    return posts.map(([x, , z]) => ({ x, z, radius: 0.09 }));
  }),
  ...Array.from({ length: 6 }, (_, i) => ({ x: pavilion[0] + 1.88 * Math.cos(i * Math.PI / 3),
    z: pavilion[1] + 1.88 * Math.sin(i * Math.PI / 3), radius: 0.14 })),
];

export function drawOutdoor(mesh: WorldMesh) {
  pavers(mesh);
  drawTerrace(mesh);
  sports(mesh);
  drawTennisLandscape(mesh);
  drawFutsalEntrance(mesh);
  for (const stair of stairs) stairFlight(mesh, stair);
  paulStairwell(mesh);
  drawFountain(mesh);
  lakeside(mesh);
}
