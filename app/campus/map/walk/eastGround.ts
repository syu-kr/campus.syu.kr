import type { WorldPoint } from "./campusWorld";
import geometry from "./campus-geometry.json";
import { johnFront, museumArc } from "./southPassage";
import { complexSunkenOpening } from "./complexSunkenEntrance";
import { danielDeckHeight, danielWindowRows } from "./danielComplexRoof";
import { insideRing } from "./groundMovement";
import { drawMuseumLane, museumLaneFootprints } from "./museumLane";
import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";
import { drawFacultyBank, facultyBankFootprints, facultyBankHeight } from "./facultyBank";

const point = ([x, , z]: Vertex): WorldPoint => ({ x, z });
const outline = (pairs: number[][]) => pairs.map(([x, z]) => ({ x, z }));

// 1212020864/0868 and 1212020638. Stop at the existing sunken court walls.
// Neither approach establishes a path across that opening.
const [, stairHead, stairFoot, courtCorner, eastWall, northWall] = complexSunkenOpening;
const bridge = [eastWall, ...outline([[51.8, 436], [57, 437.1], [56.85, 432.7],
  [64.9, 433.7], [72.45, 438.0], [68.25, 444.5], [56.3, 442.4], [57.2, 439.4]]), northWall];
// TS15 joins the track-side footway and the south edge of the court.
const curbStart = { x: 10.98, z: 396.83 }, curbEnd = { x: 33.6, z: 403.9 };
const walkSplit = johnFront[1];
const south = [stairHead, { x: 15.1, z: 421.7 }, ...museumArc.slice().reverse(),
  // Follow the court wall back to the stair. A diagonal from the link
  // straight to the stair leaves a triangular gap in the raised footway.
  { x: 10.8, z: 398.4 }, curbStart, curbEnd, walkSplit, ...johnFront.slice(2), courtCorner, stairFoot];
const bridgeY = 0.15, southY = 0.061;
// Follow the southeast wall around to the Daniel link. The paving widens
// beyond the glazed bay and stops at the lawn in the reverse roadview.
const john = [curbEnd, ...outline([[40.4, 405.75], [44.6, 407.72], [49.1, 409.41], [53, 410.61],
  [56.94, 416.77], [58.86, 421.7], [60.6, 433.17]]), bridge[3],
  ...outline([[54.5, 422.3], [52.7, 418], [48.8, 412.8]]), johnFront[0], walkSplit];
// 1212020868/0872/0876: extend the road-side pavers to Daniel Hall's
// curved base between the glass link and the existing garage return.
const danielWall = geometry.buildings.find(b => b.id === 381133972)!.nodes
  .slice(0, 4).map(([, x, z]) => ({ x, z }));
const danielPavers = [bridge[6], bridge[7], ...danielWall.slice(1),
  ...outline([[44.73, 471.05], [45.59, 471.15], [46.59, 470.78], [52.31, 463.67], [53.70, 464.71]])];
const guide = outline([[70.26, 441.63], [57.11, 438.24], [52.26, 437.24], [51.42, 437.73]]);

function drawApproaches(mesh: WorldMesh) {
  mesh.batch("solid", bridge[1]);
  // The glazed link spans the existing narrow gap above head height.
  const glass = frame(55.1, 437.97, -0.18);
  mesh.box(glass, 0, 3.64, 0, 3.2, danielDeckHeight - 3.64, 2.88, 0x486c7c);
  mesh.quad(glass(-1.6, 3.64, -1.44), glass(1.6, 3.64, -1.44),
    glass(1.6, 3.64, 1.44), glass(-1.6, 3.64, 1.44), 0x788888);
  for (const y of [...danielWindowRows, danielDeckHeight - 0.31]) {
    mesh.box(glass, 0, y - 0.44, 0, 3.27, 0.22, 2.90, 0x778b8e);
  }
  for (const z of [-0.92, 0, 0.92]) mesh.box(glass, 1.62, 3.65, z, 0.06, danielDeckHeight - 3.65, 0.045, 0x839a9e);
  mesh.withPaving(pavingAlong("brick", bridge[1], bridge[2]), () => {
    mesh.floor(bridge, bridgeY, 0xb3b1a9);
    mesh.floor([bridge[3], bridge[4], bridge[5], bridge[2]], bridgeY + 0.002, 0xc9b19a);
  });
  mesh.withPaving(pavingAlong("brick", bridge[6], danielPavers.at(-1)!), () =>
    mesh.floor(danielPavers, bridgeY, 0xb3bdc1));
  const yellow = 0xe1ba4c;
  for (let i = 1; i < guide.length; i++) {
    const a = guide[i - 1], b = guide[i];
    const at = frame(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
    const d = Math.hypot(b.x - a.x, b.z - a.z), y = bridgeY + 0.01;
    const startY = i === 1 ? 0.181 : y;
    mesh.withPaving(pavingAlong("tactileBars", a, b), () =>
      mesh.quad(at(-0.16, startY, -0.04), at(-0.16, y, d), at(0.16, y, d), at(0.16, startY, -0.04), yellow));
  }
  for (const p of [guide[0], guide[3]]) {
    const at = frame(p.x, p.z, -0.24), y = p === guide[0] ? 0.185 : bridgeY + 0.014;
    mesh.withPaving(pavingAlong("tactileDots", p), () =>
      mesh.quad(at(-0.21, y, -0.4), at(-0.21, y, 0.4), at(0.21, y, 0.4), at(0.21, y, -0.4), yellow));
  }
  mesh.batch("solid", museumArc[0]);
  mesh.withPaving(pavingAlong("squareBlock", curbStart, curbEnd), () => {
    mesh.floor(south, southY, 0xbcb5a8);
    mesh.floor(john, southY, 0xc5b9a6);
    const lane = frame(curbStart.x,curbStart.z,-Math.atan2(curbEnd.z-curbStart.z,curbEnd.x-curbStart.x));
    // Buff block courses parallel to the kerb, and the drain at the lamp.
    for (const d of [0.76, 2.52]) {
      const y = southY+0.003;
      mesh.quad(lane(9,y,d),lane(9,y,d+0.52),lane(23,y,d+0.52),lane(23,y,d),0xcdb595);
    }
    for (let i=0; i<7; i++) {
      const x = 14.51+i*0.08;
      mesh.quad(lane(x,0.068,0.18),lane(x,0.068,0.57),lane(x+0.062,0.068,0.57),lane(x+0.062,0.068,0.18),0x444d47);
    }
  });
  for (let i = 0; i < 7; i++) {
    const a = john[i], b = john[i + 1];
    mesh.quad([a.x, 0, a.z], [a.x, southY, a.z], [b.x, southY, b.z], [b.x, 0, b.z], 0xaaa994);
    // Pale stone edging between the curved paving and the grass at John.
    if (i >= 4) {
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const rim = frame(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
      mesh.box(rim, 0.07, 0, len / 2, 0.16, 0.137, len, 0xaba99f);
    }
  }
  // R23 runs at a different angle to the facade. Keep the full 5.6 m
  // carriageway, placing the gutter and kerb outside the left edge.
  const road = geometry.roads.find(({ id }) => id === 968368469)!;
  const [, x, z] = road.nodes[5], [, endX, endZ] = road.nodes[6];
  const roadFrame = frame(x, z, Math.atan2(endX - x, endZ - z));
  const left = -road.width / 2;
  const start = 97.55, end = 118.30, length = end - start;
  mesh.box(roadFrame, left - 0.34, 0, start + length / 2, 0.16, 0.12, length, 0xc0c1ba);
  mesh.quad(roadFrame(left - 0.26, 0.036, start), roadFrame(left - 0.26, 0.036, end),
    roadFrame(left, 0.036, end), roadFrame(left, 0.036, start), 0xb6b1a7);
}

// The three timber risers at the west end face the museum road in 1212020650.
// Positive depth goes toward the track. Dimensions are fitted to the verge.
const deck = { x: 3.35, z: 389.65, yaw: Math.PI - 0.28 };
const at = frame(deck.x, deck.z, deck.yaw);
const tread = 0.44, steps = 3, stepTop = steps * tread, rise = 0.16, deckY = (steps + 1) * rise;
const left = -9.8, right = 4.6, rear = 6.3, half = 1.28;
const deckKerb = [at(left, 0, -0.82), at(left, 0, 0), at(right, 0, 0), at(right, 0, -0.82)].map(point);
const rails = [
  [left, stepTop, -half, stepTop], [half, stepTop, right, stepTop],
  [left, rear, right, rear], [left, stepTop, left, rear], [right, stepTop, right, rear],
  [-half, 0, -half, stepTop], [half, 0, half, stepTop],
];
const deckRails = rails.map(([u, v, x, z]) => ({
  points: [point(at(u, 0, v)), point(at(x, 0, z))],
}));

function deckHeight(x: number, z: number) {
  const dx = x - deck.x, dz = z - deck.z;
  const u = dx * Math.cos(deck.yaw) - dz * Math.sin(deck.yaw);
  const v = dx * Math.sin(deck.yaw) + dz * Math.cos(deck.yaw);
  if (v >= stepTop && v <= rear && u >= left && u <= right) return deckY;
  if (v >= 0 && v < stepTop && Math.abs(u) <= half) return (1 + Math.floor(v / tread)) * rise;
  if (insideRing(x, z, deckKerb)) return 0.045;
}

function drawDeck(mesh: WorldMesh) {
  mesh.batch("solid", deck);
  mesh.withPaving(pavingAlong("concrete", deck), () => mesh.floor(deckKerb, 0.045, 0xbab6aa));
  const wood = 0x794935;
  mesh.box(at, (left + right) / 2, 0, (rear + stepTop) / 2, right - left, deckY, rear - stepTop, 0x9d6c4f);
  for (let i = 0; i < steps; i++) {
    mesh.box(at, 0, 0, (i + 0.5) * tread, 2 * half, rise * (i + 1), tread, i % 2 ? 0xa97555 : 0x946248);
  }
  for (let z = stepTop + 0.24; z < rear; z += 0.24) {
    const y = deckY + 0.003;
    mesh.quad(at(left, y, z), at(left, y, z + 0.013), at(right, y, z + 0.013), at(right, y, z), wood);
  }
  for (const [x0, z0, x1, z1] of rails) {
    const fence = z0 === rear, color = fence ? 0x40815d : wood;
    const count = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.8);
    const base = z0 === 0 ? rise : deckY;
    const h = fence ? 1.94 : 1.0;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      mesh.box(at, x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, 0.12, base + (deckY - base) * t + h, 0.12, color);
    }
    for (const y of [0.24, h - 0.06]) {
      mesh.quad(at(x0, base + y, z0), at(x0, base + y + 0.09, z0),
        at(x1, deckY + y + 0.09, z1), at(x1, deckY + y, z1), color);
    }
    for (let i = 1; i < count * 6; i++) {
      const t = i / (count * 6), x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      const y = base + (deckY - base) * t;
      const dx = x0 === x1 ? 0 : 0.042, dz = x0 === x1 ? 0.042 : 0;
      mesh.quad(at(x, y + 0.24, z), at(x, y + h, z), at(x + dx, y + h, z + dz), at(x + dx, y + 0.24, z + dz), color);
    }
  }
  // Curved awning and the low metal rail on the drain beside it.
  for (const x of [left, -half]) {
    for (const z of [stepTop, rear]) mesh.box(at, x, deckY, z, 0.09, 2.14, 0.09, 0x505e59);
  }
  const cover = (u: number, t: number) => at(u, deckY + 2.14 + 0.53 * Math.sin(Math.PI * t),
    stepTop + t * (rear - stepTop));
  for (let i = 0; i < 8; i++) {
    mesh.quad(cover(left, i / 8), cover(left, (i + 1) / 8),
      cover(-half, (i + 1) / 8), cover(-half, i / 8), 0xc5b99c);
  }
  for (const y of [0.21, 0.45]) mesh.box(at, (left - half) / 2, y, 1.14, -half - left, 0.037, 0.04, 0x91a09a);
}

export const eastGroundFootprints = [...deckRails, ...facultyBankFootprints, ...museumLaneFootprints];

export function eastGroundHeight(x: number, z: number) {
  if (x >= 43 && x <= 69 && z >= 442 && z <= 472 && insideRing(x, z, danielPavers)) return bridgeY;
  if (x >= -3 && x <= 15 && z >= 380 && z <= 394) return deckHeight(x, z);
  if (x >= 49 && x <= 72 && z >= 432 && z <= 445 && insideRing(x, z, bridge)) return bridgeY;
  if (x >= 10 && x <= 40 && z >= 396 && z <= 425 && insideRing(x, z, south)) return southY;
  if (x >= 33 && x <= 61 && z >= 403 && z <= 434 && insideRing(x, z, john)) return southY;
  return facultyBankHeight(x, z);
}

export function drawEastGround(mesh: WorldMesh) {
  drawApproaches(mesh);
  drawMuseumLane(mesh);
  drawDeck(mesh);
  drawFacultyBank(mesh);
}
