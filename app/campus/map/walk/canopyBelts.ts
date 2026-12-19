import { buildings, greenery, roads, walkableBoundary, type WorldPoint } from "./campusWorld";
import { infillTrees, lowPlanting, sportsBanks } from "./canopyDetails";
import { canopyShade } from "./canopyShape";
import { edenSouthApproach } from "./edenEntrance";
import { edenRodemLaneHeight } from "./edenRodemLane";
import { distanceToEdge, insideRing } from "./groundMovement";
import { westLakeTrailPoints } from "./lakePaving";
import { eastShoreTrees, sceneTrees, seededRandom } from "./walkScenery";
import { facultyLane } from "./westGround";
import type { Vertex, WorldMesh } from "./worldMesh";

type Tree = WorldPoint & {
  radius: number; height: number; spread: number; pine: boolean;
  foreground: boolean; phase: number;
};
type Position = readonly [x: number, z: number];
const point = ([x, z]: Position) => ({ x, z });

// June 2026 Kakao 1212021799 / 0293: the narrow planted island sits EAST
// of the slab walk. Keep the flag circle, the sightline to the columns and
// the pale lawn between the diagonal drive and the walk open.
const hallPines: Position[] = [
  [-151.3, 418.1], [-148.7, 419.9], [-145.3, 421.5], [-146.7, 430.6],
  [-145.1, 439.2], [-139.9, 448.7], [-137.1, 456.3], [-143.7, 464.8],
  [-129.8, 447.3], [-124.2, 457.7],
  // 1212020306: the shaded strip *between* the two asphalt branches.
  [-190.5, 433.8], [-185.6, 428.2], [-179.5, 423.1], [-193.8, 429.4],
  [-202.5, 437.2], [-207.7, 431.2], [-214.8, 442.8],
];
const hallBroadleaf: Position[] = [
  [-152.6, 435.3], [-153.4, 444.9], [-135.7, 435.5], [-133.2, 463.9],
  [-199.6, 429.3], [-210.7, 437.7], [-190.8, 418.7],
];

// A second layer behind the surveyed trunks along the stone verge. The
// open X-shaped lawn, the north-wing path and the parking aisle stay clear.
const sayGrove: Position[] = [
  [-286.2, 490.9], [-277.5, 487.6], [-268.5, 483.9], [-260.5, 489.1],
  [-273.4, 496.6], [-266.1, 493.8], [-258.0, 497.3], [-250.2, 500.9],
  [-271.7, 503.1], [-265.3, 500.7], [-261.2, 506.5], [-253.8, 509.6],
  [-278.6, 513.9], [-272.9, 510.8], [-266.4, 514.3], [-259.2, 516.1],
  [-252.7, 519.3], [-272.2, 519.4], [-268.3, 525.8], [-261.8, 523.1],
  [-254.7, 528.1], [-273.5, 531.2], [-266.3, 534.6], [-259.2, 536.8],
  [-273.3, 539.8], [-267.6, 544.6], [-277.3, 547.5], [-283.0, 555.7],
  [-287.4, 563.9], [-277.4, 558.8], [-270.5, 551.9], [-245.3, 532.9],
  [-247.7, 524.7], [-241.7, 518.3], [-244.6, 509.4], [-258.1, 543.1],
];

// Winter imagery is sparse under deciduous crowns. SYU B1/B2 and the
// 2026-08-06 drone view show an open stone bank, a shaded approach and
// strong foliage behind the rope. Do not add trunks between water and deck.
const shore: Position[] = [
  [-676.8, 293.4], [-673.9, 301.0], [-671.6, 310.9], [-667.1, 316.2],
  [-668.7, 325.8], [-669.3, 334.0], [-674.5, 341.4], [-681.2, 349.1],
  [-685.4, 354.9], [-700.8, 351.1],
];

const belts = [
  // East of the lake, then behind the two banks. The distant tree line
  // continues outside the walking boundary, as does the existing forest.
  [[-704, 391], [-670, 395], [-575, 453], [-534, 478], [-521, 291],
    [-575, 239], [-635, 205], [-677, 202], [-715, 211], [-715, 255],
    [-681, 286], [-678, 334], [-702, 352]],
  [[-838, 207], [-714, 204], [-707, 254], [-767, 268], [-779, 331],
    [-753, 346], [-691, 350], [-694, 392], [-838, 393]],
  // R6 and R49. The large light opening to the east of faculty housing
  // is a clearing with trees along its margins, not a dense forest.
  [[-541, 482], [-424, 481], [-385, 465], [-354, 450], [-331, 412],
    [-321, 347], [-373, 318], [-476, 269], [-540, 259]],
].map(ring => ring.map(([x, z]) => ({ x, z })));

const clearings = [
  // 1212020400 and 0480, open court and the approach beside it.
  [[-416, 423], [-403, 438], [-392, 440], [-379, 427], [-380, 410],
    [-402, 405], [-416, 409]],
  // Shared yards and approach to the two rows of red roofs.
  [[-545, 384], [-497, 380], [-491, 405], [-447, 404], [-411, 411],
    [-412, 424], [-444, 420], [-443, 445], [-496, 449], [-502, 424], [-545, 414]],
  [[-531, 315], [-504, 316], [-489, 354], [-473, 373], [-485, 390], [-519, 349]],
  // Deck and pavilion.
  [[-727, 336], [-681, 337], [-679, 348], [-727, 350]],
].map(ring => ring.map(([x, z]) => ({ x, z })));

function plantBelts() {
  const planted: Tree[] = [];
  const random = seededRandom(478968062);
  const water = greenery.find(g => g.kind === "water")!.points;
  const ways = roads.filter(r => r.points.some(p => p.x < -305)).map(r => ({
    ...r, points: r.id === 1124331473 ? westLakeTrailPoints(r.points) : r.points,
  }));
  const existing = [...sceneTrees, ...eastShoreTrees].filter(p => p.x < -305);
  const minDistance = (p: WorldPoint, points: readonly WorldPoint[], radius: number) =>
    points.every((a, i) => distanceToEdge(p, a, points[(i + 1) % points.length]) > radius);
  function plant(p: WorldPoint, foreground: boolean, pine = false, fixed = false) {
    if (!fixed) {
      // The inside rope, slope trees and the water side have individual placements.
      if (p.x > -694 && p.x < -670 && p.z > 294 && p.z < 344) return;
      if (clearings.some(area => insideRing(p.x, p.z, area)) || Math.hypot(p.x + 770, p.z - 330) < 11) return;
      if (insideRing(p.x, p.z, water) || !minDistance(p, water, 3.8)) return;
      if (ways.some(r => r.points.some((a, i) => i && distanceToEdge(p, r.points[i - 1], a) < r.width / 2 + 2.2))) return;
      if (existing.some(t => Math.hypot(t.x - p.x, t.z - p.z) < 4.1)) return;
      if (planted.some(t => Math.hypot(t.x - p.x, t.z - p.z) < (foreground ? 4.8 : 6.3))) return;
      if (buildings.some(b => insideRing(p.x, p.z, b.points) || !minDistance(p, b.points, 4.2))) return;
    }
    const height = (pine ? 10.8 : foreground ? 10.2 : 12.1) + 4.6 * random();
    planted.push({ ...p, height, pine, foreground, radius: 0.19 + 0.12 * random(),
      spread: (pine ? 3.1 : foreground ? 4.65 : 7.1) + random() * 1.5, phase: random() * Math.PI * 2 });
  }
  hallPines.forEach(p => plant(point(p), true, true, true));
  hallBroadleaf.forEach(p => plant(point(p), true, false, true));
  sayGrove.forEach((p, i) => plant(point(p), true, i % 6 === 1, true));
  shore.forEach(p => plant(point(p), true, false, true));

  // Follow the trail bends before filling the hillside behind them. Use a
  // separate repeatable sequence so existing tree silhouettes do not change.
  for (const way of ways.filter(r => [478968062, 1124331465, 968368474].includes(r.id))) {
    for (let i = 1; i < way.points.length; i++) {
      const a = way.points[i - 1], b = way.points[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      for (const side of [-1, 1]) {
        for (let s = 2 + 4 * random(); s < length; s += 7.5 + random() * 4) {
          const offset = side * (way.width / 2 + 2.4 + 1.8 * random());
          const x = a.x + ((b.x - a.x) * s + (b.z - a.z) * offset) / length;
          const z = a.z + ((b.z - a.z) * s - (b.x - a.x) * offset) / length;
          if (x < -331 && x > -676 && z < 477) plant({ x, z }, true);
        }
      }
    }
  }
  // Each distant crown represents overlapping trees in the aerial image.
  for (let z = 204; z < 482; z += 10) {
    for (let x = -835; x < -321; x += 11) {
      const p = { x: x + random() * 8, z: z + random() * 8 };
      if (belts.some(area => insideRing(p.x, p.z, area))) plant(p, false);
    }
  }
  // The south passage is hand-paved and absent from roads. Apply its
  // clearance after sampling so this local exclusion cannot reseed the hill.
  return planted.filter(t => !edenRodemLaneHeight(t.x, t.z) && !edenSouthApproach.some((b, i) => i &&
    distanceToEdge(t, edenSouthApproach[i - 1], b) < 3 + t.radius) &&
    !facultyLane.points.some((b, i) => i &&
      distanceToEdge(t, facultyLane.points[i - 1], b) < facultyLane.width / 2 + 0.35 + t.radius));
}

export const beltTrees = [...plantBelts(), ...infillTrees];
export const beltTrunks = beltTrees.filter(t => insideRing(t.x, t.z, walkableBoundary));

const brush: Position[] = [
  [-672.4, 309], [-671.8, 317.1], [-672.8, 322.8], [-674.1, 328], [-675, 334],
  [-384, 450], [-385, 447.7], [-375, 384], [-373.7, 382],
  [-150.6, 417.2], [-148.3, 418.5], [-192, 429.5], [-190.1, 428.4],
  [-282, 516], [-280.7, 518.4], [-281, 533],
];

// Irregular lit ridge and a darker underside. Distant trees share one
// silhouette per clump. Only the trail-facing layer gets forks and shadows.
function crown(mesh: WorldMesh, [x, y, z]: Vertex, width: number, depth: number,
  phase: number, color: number, sides: number) {
  const rim: Vertex[] = [], upper: Vertex[] = [];
  for (let i = 0; i < sides; i++) {
    const a = phase + i * Math.PI * 2 / sides;
    const r = width * (1 + 0.12 * Math.sin(3 * a + phase));
    rim.push([x + r * Math.cos(a), y + depth * 0.16 * Math.sin(2 * a), z + r * Math.sin(a)]);
    if (sides === 7) upper.push([x + r * 0.67 * Math.cos(a + 0.2),
      y + depth * (0.66 + 0.12 * Math.sin(3 * a)), z + r * 0.67 * Math.sin(a + 0.2)]);
  }
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, a = rim[i], b = rim[j];
    if (upper.length) mesh.quad(a, upper[i], upper[j], b, color);
    mesh.triangle(upper[i] ?? a, [x - width * 0.16, y + depth, z], upper[j] ?? b, color);
    mesh.triangle(b, [x, y - depth * 0.61, z], a, color, 0.9);
  }
}

export function drawCanopyBelts(mesh: WorldMesh) {
  const colors = [0x679047, 0x517f46, 0x749747, 0x61864e, 0x4d7642];
  for (const tree of beltTrees) {
    const { x, z, radius, height, spread, phase, pine, foreground } = tree;
    const dx = Math.cos(phase), dz = Math.sin(phase);
    const color = pine ? 0x426e43 : colors[Math.floor(phase * colors.length / (2 * Math.PI))];
    const lean = pine ? 1.35 : Math.min(0.45, height * 0.045);
    if (foreground) {
      mesh.batch("shadow", tree);
      mesh.floor(canopyShade(x + height * 0.16 + dx * lean - dz * spread * 0.2,
        z + height * 0.1 + dz * lean + dx * spread * 0.2,
        spread * 1.13, spread * 0.87, phase + Math.PI / 2, 6), 0.037, 0x425342);
    }
    mesh.batch("solid", tree);
    const depth = spread * (pine ? 0.44 : 0.76) * (1 + 0.19 * Math.sin(phase * 3));
    const top: Vertex = [x + dx * lean, height - depth, z + dz * lean];
    const bark = pine ? 0x96644d : 0x85725d;
    mesh.column([x, -0.16, z], top, radius, radius * 0.33, bark, foreground ? 4 : 3, false);
    crown(mesh, top, spread, depth, phase, color, foreground ? 7 : 5);
    if (foreground) {
      const reach = spread * (0.72 + 0.12 * Math.cos(phase * 2));
      const side: Vertex = [x - dz * reach, top[1] - height * (0.15 + 0.05 * dx), z + dx * reach];
      mesh.column([x + dx * lean * 0.53, top[1] * 0.53, z + dz * lean * 0.53],
        side, radius * 0.52, 0.055, bark, 3, false);
      crown(mesh, side, spread * 0.62, depth * 0.73, phase + 1, pine ? 0x507a47 : 0x648943, 5);
    }
  }
  for (const [x, z] of brush) {
    mesh.batch("solid", { x, z });
    crown(mesh, [x, 0.35, z], 1.18, 0.68, z, 0x557d37, 6);
    crown(mesh, [x + 0.72, 0.29, z + 0.55], 0.92, 0.49, x, 0x7e9d45, 5);
  }
  function shrub(x: number, z: number, width: number, height: number) {
    const phase = x * 0.8 + z * 1.3;
    mesh.batch("solid", { x, z });
    crown(mesh, [x, height * 0.37, z], width, height * 0.63, phase,
      colors[Math.floor(Math.abs(phase)) % colors.length], 7);
  }
  for (const plant of lowPlanting) shrub(...plant);
  for (const bank of sportsBanks) {
    for (let i = 1; i < bank.length; i++) {
      const [x, z] = bank[i - 1], dx = bank[i][0] - x, dz = bank[i][1] - z;
      const count = Math.ceil(Math.hypot(dx, dz) / 1.7);
      for (let j = 0; j < count; j++) {
        const t = (j + 0.5) / count;
        shrub(x + dx * t, z + dz * t, 1.02 + 0.19 * Math.sin(z + j), 0.89 + 0.26 * Math.cos(x + j));
      }
    }
  }
}
