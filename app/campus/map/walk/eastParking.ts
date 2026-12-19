import { libraryBayOffset, libraryLawnOffset } from "./carriageway";
import geometry from "./campus-geometry.json";
import { greenhouseGrowingRange } from "./greenhouseGeometry";
import { insideRing } from "./groundMovement";
import { drawParkingLine, drawParkingRow } from "./parkingMarkings";
import { pavingAlong } from "./pavementFinish";
import { scienceTwoRotaryAsphalt } from "./scienceTwoRotary";
import { frame, type WorldMesh } from "./worldMesh";

type Point = readonly [x: number, z: number];
type Row = Parameters<typeof drawParkingRow>[1];

const asphalt = 0x777c79;
const paint = 0xe9e7dc;
const blue = 0x63a5c5;
const hatch = 0xe6b84d;
const kerbTop = 0.13;
const greenhouseRoadY = 0.032;
const libraryLane = [[-122.5, 569.7], [-70.8, 588.4]] as const;

// The rounded point separates the west driveway from the carriageway along
// the greenhouse glazing (June 1212021153 and 1212021138, and aerial image).
const greenhouseIsland: Point[] = [[-77.6, 636.8], [-79.2, 636.8], [-81.1, 637.85],
  [-82.2, 640.0], [-82.25, 642.8], [-81.05, 646.1], [-79.4, 648.3],
  [-74.2, 649.8], [-65.2, 652.7], [-57.2, 653.1], [-49.0, 654.2], [-36.0, 655.9],
  [-36.0, 653.65], [-47.8, 650.15], [-55.6, 647.55], [-63.6, 644.65],
  [-71.6, 640.6], [-75.4, 637.65]];
// June views 1212021272/1288 show the lane in both directions. The aerial
// places it between the Design and Greenhouse footprints up to the brick court.
const greenhouseWestDrive = asWorld([
  [-94.1, 627.5], [-98.1, 637.1], [-96.9, 648.1], [-93.0, 654.4],
  [-92.5, 661.1], [-93.7, 674.5], [-93.5, 683.0], [-93.9, 691.1],
  [-87.8, 691.1], [-87.1, 681.8], [-84.8, 677.7], [-84.35, 674.7],
  [-83.4, 666.0], [-82.25, 656.9], [-81.1, 647.6], [-82.45, 642.1], [-79.6, 636.6],
  [-84.2, 632.4], [-88.1, 628.9],
]);
const libraryNorthCurb = [rowPoint(...libraryLane, 7.0, libraryLawnOffset), rowPoint(...libraryLane, 51.0, libraryLawnOffset)];
const libraryGardenKerb: Point[] = [rowPoint(...libraryLane, 6.6, -5.05), rowPoint(...libraryLane, 48.2, -5.05),
  [-74.9, 581.2], [-72.8, 578.4], [-70.5, 571.4], [-71.25, 569.0], [-73.15, 567.45], [-113.3, 552.65]];

function asWorld(points: readonly Point[]) {
  return points.map(([x, z]) => ({ x, z }));
}

function kerbStrip(points: readonly Point[], depth: number) {
  return points.slice(1).map((b, i) => {
    const a = points[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return asWorld([a, b, rowPoint(a, b, length, depth), rowPoint(a, b, 0, depth)]);
  });
}

const greenhouseLawn = asWorld(greenhouseIsland);
// 1212021134 / 1141. Concrete under the projecting frames meets the
// planted strip at grade. Reuse its back edge to avoid a gap at the bend.
const [glassWest, glassEast] = greenhouseGrowingRange.points;
const greenhouseApron = [
  glassWest, { x: -65.67, z: 652.55 }, ...greenhouseLawn.slice(8, 12),
  { x: -30.80, z: 656.54 }, glassEast,
];
const greenhouseRoadEdge = [...greenhouseIsland.slice(12), ...greenhouseIsland.slice(0, 7)];
const greenhouseNormals = greenhouseRoadEdge.slice(1).map(([x, z], i) => {
  const [lastX, lastZ] = greenhouseRoadEdge[i], length = Math.hypot(x - lastX, z - lastZ);
  return [(lastZ - z) / length, (x - lastX) / length];
});
// The same offset line joins both continuous strips at the rounded tip.
const greenhouseKerbSections = greenhouseRoadEdge.map(([x, z], i) => {
  const [ax, az] = greenhouseNormals[Math.max(i - 1, 0)];
  const [bx, bz] = greenhouseNormals[Math.min(i, greenhouseNormals.length - 1)];
  const scale = 1 / (1 + ax * bx + az * bz);
  return asWorld([0, 0.18, 0.48].map(depth => [x + (ax + bx) * scale * depth, z + (az + bz) * scale * depth]));
});
const greenhouseKerbs = greenhouseKerbSections.slice(1).map(([b, c], i) =>
  [greenhouseKerbSections[i][0], b, c, greenhouseKerbSections[i][1]]);
const greenhouseGutter = greenhouseKerbSections.slice(1).map(([, b, c], i) =>
  [greenhouseKerbSections[i][1], b, c, greenhouseKerbSections[i][2]]);
export const greenhouseAsphalt = { paving: pavingAlong("asphalt", greenhouseLawn[0]), color: asphalt };
const libraryKerbs = [...kerbStrip(libraryNorthCurb, 0.23), ...kerbStrip(libraryGardenKerb, -0.23)];
const libraryGutters = [...kerbStrip(libraryNorthCurb, -0.26), ...kerbStrip(libraryGardenKerb, 0.25)];
const libraryRoadFinish = pavingAlong("asphalt", asWorld(libraryLane)[0]);
// North of First Science, the cars follow the bend lengthwise in both June
// 1212021138/1130 and the aerial, with the planting-side kerb behind the bays.
const scienceNorthRows = [
  { first: [-50.4, 645.3], last: [-32.5, 651.0], depth: -2.38, bays: 3 },
  { first: [-18.4, 644.7], last: [-8.2, 634.7], depth: -2.33, bays: 2 },
] as const;
// 1212021153. The right gutter beside the crossed arrow lies opposite
// the planted island. The extent behind parked vehicles is uncertain.
const forkEdge = [[-82.7, 628.73], [-79.06, 629.25], [-72.28, 633.66]] as const;
const forkKerbs = kerbStrip(forkEdge, -0.19);
const scienceNorthKerbs = scienceNorthRows.flatMap(({ first, last, depth }) =>
  kerbStrip([rowPoint(first, last, 0, depth), rowPoint(first, last, Math.hypot(last[0] - first[0], last[1] - first[1]), depth)], -0.19));
const northernKerbs = [...greenhouseKerbs, ...libraryKerbs, ...scienceNorthKerbs, ...forkKerbs];
// In 1212021088/1092 the asphalt continues past the zebra to the annex
// apron. The oblique rows alone leave the eastern bays and paint unsupported.
const annexAisle = asWorld([[-15.0, 581.0], [-13.9, 577.65], [-6.0, 580.2], [-4.0, 573.9],
  [3.6, 576.35], [0.55, 585.95]]);
const annexAisleY = 0.032;

export function northCourtKerbHeight(x: number, z: number) {
  if (x >= -15 && x <= 3.6 && z >= 573.9 && z <= 586 && insideRing(x, z, annexAisle)) return annexAisleY;
  if (x < -120 || x > -6 || z < 551 || z > 692) return 0;
  if (z >= 652 && z <= 659 && insideRing(x, z, greenhouseApron)) return kerbTop;
  if (z <= 657 && (insideRing(x, z, greenhouseLawn) || northernKerbs.some(ring => insideRing(x, z, ring)))) return kerbTop;
  if (z >= 627 && insideRing(x, z, greenhouseWestDrive)) return greenhouseRoadY;
  return 0;
}

// Align the rows to the aerial footprint and to the kerbs visible in the
// June 2026 roadviews. Where trees or vehicles obscure paint, counts are estimates.
const rows: Row[] = [
  // Art & Design hall, OSM 968368433. Both sides face the open central aisle.
  { first: [-135.1, 610.8], last: [-128.6, 613.1], depth: 4.9, bays: 3 },
  // VR 23 and Kakao 1212021169 leave the stair and ramp mouths clear.
  // Keep the measured row axis and pitch on either side of that opening.
  { first: [-124.2, 614.7], last: [-121.84, 615.54], depth: 4.9, bays: 1 },
  { first: [-105.29, 621.44], last: [-91.1, 626.5], depth: 4.9, bays: 6 },
  { first: [-125.6, 607.2], last: [-90.0, 619.8], depth: -4.9, bays: 15 },
  { first: [-84.15, 619.01], last: [-86.4, 625.1], depth: -4.7, bays: 3 },
  // The perpendicular blocks next to Science 2 leave the building-side lane and crossings clear.
  { first: [8.1, 528.1], last: [0.7, 550.0], depth: 4.65, bays: 9 },
  { first: [-0.2, 553.2], last: [-7.6, 576.0], depth: 4.65, bays: 9 },
  { first: [-11.0, 586.78], last: [-14.0, 595.5], depth: 4.65, bays: 3 },
  { first: [-3.6, 582.9], last: [-1.1, 575.2], depth: 4.1, bays: 3 },
  // Sports center and athletics track, OSM 968368442 and 968368441.
  { first: [-124.2, 385.2], last: [-88.7, 394.7], depth: 5.0, bays: 13 },
  { first: [-117.7, 374.8], last: [-103.4, 378.4], depth: 4.8, bays: 6 },
  { first: [-115.9, 365.8], last: [-67.2, 376.8], depth: -4.8, bays: 19 },
  { first: [-44.8, 373.3], last: [-31.6, 376.3], depth: -4.6, bays: 5 },
  { first: [-27.4, 377.2], last: [-8.8, 382.1], depth: -4.85, bays: 7 },
  // Theology side of the first roundabout, OSM 968368437.
  { first: [-224.4, 394.5], last: [-208.3, 398.5], depth: 4.7, bays: 6 },
  // Keep the full 5.6 m aisle (968368461) free through the bend. The
  // southern row under the trees is partly obscured. Its pitch is estimated.
  { first: [-201.4, 397.2], last: [-179.6, 388.95], depth: 4.75, bays: 8 },
  { first: [-220, 386.9], last: [-201.2, 390.2], depth: -4.7, bays: 7 },
];

function ground(mesh: WorldMesh, points: readonly Point[], y: number, color: number) {
  mesh.floor(asWorld(points), y, color);
}

function rowPoint(a: Point, b: Point, along: number, depth: number): Point {
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  return [a[0] + (dx * along - dz * depth) / length, a[1] + (dz * along + dx * depth) / length];
}

function rowSurface(mesh: WorldMesh, first: Point, last: Point, near: number, far: number, y: number, color: number) {
  const width = Math.hypot(last[0] - first[0], last[1] - first[1]);
  ground(mesh, [rowPoint(first, last, 0, near), rowPoint(first, last, 0, far),
    rowPoint(first, last, width, far), rowPoint(first, last, width, near)], y, color);
}

function hatchRow(mesh: WorldMesh, first: Point, last: Point, depth: number, color: number) {
  const width = Math.hypot(last[0] - first[0], last[1] - first[1]);
  const project = (u: number, v: number) => rowPoint(first, last, u, v);
  const y = 0.056;
  drawParkingLine(mesh, first, last, y, color);
  drawParkingLine(mesh, project(0, depth), project(width, depth), y, color);
  for (let u = 0.05; u + 0.25 <= width; u += 0.8) {
    drawParkingLine(mesh, project(u, 0), project(u + 0.25, depth), y, color);
  }
}

export function accessibleRow(mesh: WorldMesh, first: Point, last: Point, depth: number, bays: number, accessStrip: boolean | "end" = false) {
  const width = Math.hypot(last[0] - first[0], last[1] - first[1]);
  const span = width / bays, y = 0.063, sign = Math.sign(depth);
  rowSurface(mesh, first, last, 0, depth, 0.041, blue);
  drawParkingRow(mesh, { first, last, depth, bays, color: paint, height: y });
  drawParkingLine(mesh, first, last, y, paint);
  for (let i = 0; i < bays; i++) {
    const stripSide = accessStrip === "end" ? 1 : -1;
    const center = (i + 0.5 - (accessStrip ? 0.1 * stripSide : 0)) * span;
    const project = (u: number, v: number) => rowPoint(first, last, center + u, sign * v);
    const stroke = (u0: number, v0: number, u1: number, v1: number) =>
      drawParkingLine(mesh, project(u0, v0), project(u1, v1), y, paint, 0.13);
    const wheel = (angle: number) => project(0.05 + Math.cos(angle) * 0.43, 2.06 + Math.sin(angle) * 0.43);
    for (let part = 0; part < 7; part++) {
      const sweep = 1.44 / 7 * Math.PI, angle = 1.1 * Math.PI + part * sweep;
      drawParkingLine(mesh, wheel(angle), wheel(angle + sweep), y, paint, 0.12);
    }
    ground(mesh, Array.from({ length: 8 }, (_, i) => {
      const angle = Math.PI * i / 4;
      return project(-0.14 + Math.cos(angle) * 0.15, 2.91 + Math.sin(angle) * 0.15);
    }), y, paint);
    stroke(-0.13, 2.66, -0.04, 2.21);
    stroke(-0.04, 2.39, 0.36, 2.39);
    stroke(-0.04, 2.21, 0.46, 2.21);
    stroke(0.46, 2.21, 0.67, 1.79);
    stroke(0.67, 1.79, 0.86, 1.87);
    if (accessStrip) {
      const divider = stripSide * span * 0.30;
      stroke(divider, 0, divider, Math.abs(depth));
      for (let v = 0.10; v < Math.abs(depth) - 0.45; v += 0.77) stroke(stripSide * span * 0.59, v, divider, v + 0.34);
      for (const u of [-0.46, 0.54]) drawParkingLine(mesh, project(u - 0.31, Math.abs(depth) - 0.43),
        project(u + 0.31, Math.abs(depth) - 0.43), y + 0.002, 0x454846, 0.18);
    }
  }
}

function courtKerbs(mesh: WorldMesh) {
  function face(a: { x: number; z: number }, b: { x: number; z: number }) {
    mesh.quad([a.x, 0.028, a.z], [a.x, kerbTop, a.z], [b.x, kerbTop, b.z], [b.x, 0.028, b.z], 0xb4b5a9);
  }
  mesh.floor(greenhouseLawn, kerbTop, 0xaab271);
  mesh.withPaving(pavingAlong("concrete", glassWest, glassEast), () =>
    mesh.floor(greenhouseApron, kerbTop, 0xb9b19e));
  for (const i of [0, 5, 6]) face(greenhouseApron[i], greenhouseApron[i + 1]);
  for (const ring of greenhouseKerbs) {
    mesh.floor(ring, kerbTop + 0.002, 0xcbc8b8);
    face(ring[3], ring[2]);
  }
  for (const ring of [...libraryKerbs, ...scienceNorthKerbs, ...forkKerbs]) {
    mesh.withPaving(pavingAlong("concrete", ring[0], ring[1]), () => mesh.floor(ring, kerbTop + 0.002, 0xcbc8b8));
    face(ring[0], ring[1]);
  }
  // June 1212021310 shows the pale concrete gutter as a separate band at the grass edge.
  for (const ring of libraryGutters) {
    mesh.withPaving(pavingAlong("concrete", ring[0], ring[1]), () => mesh.floor(ring, 0.035, 0xafaba0));
  }
}

// 1212020673/0669/0661. The separate blue bay is on the west side of
// the green charging row. The dashed turn meets the end of the gym zebra.
function studentCorner(mesh: WorldMesh) {
  mesh.withPaving(pavingAlong("asphalt", { x: -41, z: 385 }), () =>
    ground(mesh, [[-49, 381], [-48.1, 387.6], [-37, 390.2], [-27.4, 391.25], [-24, 382.6]], 0.034, asphalt));
  const bend = (t: number): Point => {
    const s = 1 - t;
    return [-54.1 * s * s - 2 * s * t * 52.55 - 46.4 * t * t, 389.7 * s * s + 2 * s * t * 382.4 + 380.95 * t * t];
  };
  for (let i = 0; i < 8; i++) drawParkingLine(mesh, bend(i / 8), bend((i + 0.55) / 8), 0.067, paint, 0.14);
  for (let i = 0; i < 6; i++) {
    const x = -46.4 + 1.43 * i;
    drawParkingLine(mesh, [x, 380.95 + i * 0.15], [x + 0.78, 381.03 + i * 0.15], 0.067, paint, 0.14);
  }
}

function greenhouseRoads(mesh: WorldMesh) {
  mesh.withPaving(greenhouseAsphalt.paving, () => {
    mesh.floor(greenhouseWestDrive, greenhouseRoadY, asphalt);
    ground(mesh, [[-86.8, 626.8], ...forkEdge, [-68.0, 637.0],
      [-59.8, 641.5], [-47.5, 645.8], [-34.2, 650.8], [-28.8, 651.4], [-28.6, 655.55],
      [-36.0, 653.65], [-47.8, 650.15], [-55.6, 647.55], [-63.6, 644.65], [-71.6, 640.6],
      [-75.4, 637.65], [-77.6, 636.8], [-79.2, 636.8], [-83.7, 633.9], [-88.25, 630.95]], greenhouseRoadY, asphalt);
  });
  mesh.withPaving(pavingAlong("concrete", greenhouseLawn[0]), () => {
    for (const strip of greenhouseGutter) mesh.floor(strip, greenhouseRoadY + 0.002, 0xa8a398);
  });
}

function paintedIsland(mesh: WorldMesh, a: Point, b: Point, tip: Point) {
  const y = 0.057;
  const towards = (from: Point, t: number): Point => [from[0] + t * (tip[0] - from[0]), from[1] + t * (tip[1] - from[1])];
  for (const [start, end] of [[a, b], [b, tip], [tip, a]] as const) drawParkingLine(mesh, start, end, y, hatch, 0.15);
  for (let i = 1; i <= 5; i++) drawParkingLine(mesh, towards(a, i / 7), towards(b, (i + 0.65) / 7), y, hatch, 0.11);
}

function greenhousePaint(mesh: WorldMesh) {
  const [tip, bend, end] = forkEdge;
  const head = rowPoint(tip, bend, 0, 0.28), corner = rowPoint(bend, end, 0, 0.28);
  drawParkingLine(mesh, head, corner, 0.056, hatch, 0.14);
  hatchRow(mesh, corner, rowPoint(bend, end, 8.05, 0.28), 0.87, hatch);
  // The crossed arrow and the words below it face uphill from the Art court.
  const at = frame(-76.0, 634.0, 0.99), y = 0.06;
  const point = (u: number, v: number): Point => {
    const [x, , z] = at(u, 0, v);
    return [x, z];
  };
  const line = (a: Point, b: Point, width = 0.125) => drawParkingLine(mesh, point(...a), point(...b), y, paint, width);
  line([0, 0.7], [0, 2.0], 0.21);
  mesh.triangle(at(-0.37, y, 1.95), at(0, y, 2.84), at(0.37, y, 1.95), paint);
  line([-0.43, 0.65], [0.44, 1.18], 0.135);
  line([0.44, 0.65], [-0.43, 1.18], 0.135);
  // Letter strokes follow the longitudinal layout of the road marking.
  for (const [glyph, offset, station] of [["직", -0.49, -0.86], ["진", 0.49, -0.86],
    ["금", -0.49, -2.31], ["지", 0.49, -2.31]] as const) {
    const stroke = (a: Point, b: Point) => line([offset + a[0], station + a[1]], [offset + b[0], station + b[1]], 0.10);
    if (glyph === "금") {
      stroke([-0.32, 0.55], [0.27, 0.55]); stroke([0.27, 0.55], [0.27, 0.21]);
      stroke([-0.35, 0.18], [0.35, 0.18]); stroke([-0.26, -0.07], [0.26, -0.07]);
      stroke([-0.26, -0.07], [-0.26, -0.45]); stroke([0.26, -0.07], [0.26, -0.45]);
      stroke([-0.26, -0.45], [0.26, -0.45]);
    } else {
      const bottom = glyph === "지" ? -0.50 : 0.0;
      stroke([-0.33, 0.54], [0.13, 0.54]); stroke([-0.10, 0.52], [-0.32, bottom]);
      stroke([-0.10, 0.48], [0.13, bottom]); stroke([0.28, 0.55], [0.28, glyph === "지" ? -0.51 : 0.04]);
      if (glyph === "직") { stroke([-0.26, -0.15], [0.24, -0.15]); stroke([0.24, -0.15], [0.24, -0.50]); }
      if (glyph === "진") { stroke([-0.26, -0.12], [-0.26, -0.49]); stroke([-0.26, -0.49], [0.28, -0.49]); }
    }
  }
}

export function drawEastParking(mesh: WorldMesh) {
  mesh.batch("ground");
  for (const id of [968368433, 968368437, 968368441, 968368442]) {
    const area = geometry.greenery.find(area => area.id === id)!;
    const surface = () => mesh.floor(area.nodes.map(([, x, z]) => ({ x, z })), 0.03, asphalt);
    if (id === 968368433) mesh.withPaving(greenhouseAsphalt.paving, surface);
    else if (id === 968368441 || id === 968368442) {
      const [, x, z] = area.nodes[0];
      mesh.withPaving(pavingAlong("asphalt", { x, z }), surface);
    } else {
      // R17 runs through this lot. Keep the surveyed service lane on top
      // with the same asphalt and texture origin on both sides of the seam.
      const [, x, z] = geometry.roads.find(road => road.id === 968368461)!.nodes[0];
      mesh.withPaving(pavingAlong("asphalt", { x, z }), () =>
        mesh.floor(area.nodes.map(([, u, v]) => ({ x: u, z: v })), 0.018, 0x707574));
    }
  }
  // The library lane itself now reaches the bay marking. Only fill the junction.
  mesh.withPaving(libraryRoadFinish, () => {
    ground(mesh, [[-130.3, 585.5], [-122.1, 588.5], [-109, 552.3], [-116.3, 549.8], [-122.6, 549.6]], 0.029, asphalt);
  });
  mesh.withPaving(scienceTwoRotaryAsphalt.paving, () => {
    rowSurface(mesh, [11.1, 524.5], [-9.8, 589.4], -2.9, 9.3, 0.031, scienceTwoRotaryAsphalt.color);
    rowSurface(mesh, [-9.8, 587.5], [-15.0, 602.0], -1.25, 4.9, 0.032, scienceTwoRotaryAsphalt.color);
    mesh.floor(annexAisle, annexAisleY, scienceTwoRotaryAsphalt.color);
  });
  // Flat markings use draw order. Pave the fork before painting the bays.
  greenhouseRoads(mesh);
  for (const row of scienceNorthRows) {
    mesh.withPaving(greenhouseAsphalt.paving, () => rowSurface(mesh, row.first, row.last, 1.1, row.depth, 0.032, asphalt));
    const [a, b] = asWorld([row.first, row.last]);
    const gutter = pavingAlong("concrete", a, b);
    // The parking-side drain follows the curve in June 1212021130/1138.
    mesh.withPaving(gutter, () => rowSurface(mesh, row.first, row.last, row.depth, row.depth + 0.23, 0.036, 0xaaa89c));
    drawParkingLine(mesh, row.first, row.last, 0.057, paint);
    drawParkingRow(mesh, { ...row, backLine: false });
  }
  // Continuous asphalt joins the gym bays, zebra crossing and student center lane.
  mesh.withPaving(pavingAlong("asphalt", { x: -55.1, z: 376.4 }), () => {
    // Join the north return aisle to the actual trapezoidal parking
    // outline. The OSM area alone stops short of both lane centrelines.
    ground(mesh, [[-120.4, 380.8], [-120.8, 385.2], [-79.2, 399.9], [-68.8, 398.4],
      [-62.4, 397.6], [-54.8, 386.6], [-61.5, 382.1], [-79.2, 395.7]], 0.032, asphalt);
    ground(mesh, [[-67.4, 367.2], [-57.2, 366.1], [-47.0, 369.8], [-18.4, 377.5],
      [-5.4, 381.4], [-5.7, 391.5], [-42.9, 384.8], [-54.6, 390.9], [-66.3, 387.6]], 0.033, asphalt);
  });
  accessibleRow(mesh, [-67.2, 376.8], [-60.4, 378.5], -4.65, 2);
  studentCorner(mesh);


  for (const row of rows) drawParkingRow(mesh, row);
  // 1212021161. One blue bay beside the three ordinary spaces at the
  // Science 1 lawn. Fit its width to the existing row, not a surveyed size.
  accessibleRow(mesh, [-84.15, 619.01], [-83, 615.9], 4.7, 1, true);
  // Parking at the west end of the library garden occurs in two banks, either side of the cross aisle.
  accessibleRow(mesh, [-129.6, 585.1], [-124.9, 572.2], 5.0, 4, true);
  accessibleRow(mesh, [-122.1, 564.0], [-119.4, 556.4], 5.0, 2, true);
  hatchRow(mesh, [-130.0, 585.0], [-125.3, 572.1], -1.15, paint);
  // 1212021181. White transverse hatch ending at the blue group's
  // northern corner, distinct from the yellow taper across the aisle.
  hatchRow(mesh, [-130.0, 585.0], [-135.8, 582.89], 1.13, paint);
  hatchRow(mesh, [-122.5, 563.9], [-119.8, 556.3], -1.15, paint);
  accessibleRow(mesh, [-128.6, 613.1], [-124.2, 614.7], 4.9, 1, true);
  hatchRow(mesh, [-130.28, 617.66], [-125.86, 619.25], 0.98, paint);
  // The blue Ezra bay sits north of the zebra, sharing the line with the
  // three ordinary bays above it (June 1212021092 and Vantor aerial).
  accessibleRow(mesh, [-10.0, 583.28], [-11.0, 586.78], 4.65, 1, true);
  hatchRow(mesh, [-122.2, 381.1], [-97.4, 387.4], -1.3, hatch);

  // Keep the art court pedestrian opening on the outside of the western bays.
  for (let i = 0; i < 6; i++) {
    const z = 618.6 + i * 0.68;
    drawParkingLine(mesh, [-141.1, z], [-137.9, z + 1.1], 0.055, paint, 0.32);
  }
  // June 1212021310 and 1212021306: marked parallel bays on the garden side only.
  const first = rowPoint(...libraryLane, 7.0, -libraryBayOffset), last = rowPoint(...libraryLane, 43.8, -libraryBayOffset);
  mesh.withPaving(libraryRoadFinish, () => rowSurface(mesh, first, last, 0, -2.27, 0.033, 0x727775));
  drawParkingLine(mesh, first, last, 0.057, paint);
  drawParkingRow(mesh, { first, last, depth: -2.27, bays: 6, backLine: false });
  // The two hatched pockets stand outside the fountain's central carriageway.
  paintedIsland(mesh, [-140.15, 571.05], [-132.83, 573.40], [-130.25, 566.0]);
  paintedIsland(mesh, [-129.5, 544.15], [-125.25, 546.25], [-127.38, 554.3]);
  // June 2026 Kakao 1212020785 shows the separate walking strip and
  // grass-grid parking apron outside the News Start southeast corner.
  rowSurface(mesh, [175.2, 339.7], [195.7, 341.47], 0, 1.81, 0.031, 0xc69c65);
  const gridStart: Point = [184.6, 342.32], gridEnd: Point = [194.1, 343.14];
  rowSurface(mesh, gridStart, gridEnd, 0, 5.65, 0.033, 0x9b9c77);
  for (let depth = 0.7; depth < 5.65; depth += 0.72)
    drawParkingLine(mesh, rowPoint(gridStart, gridEnd, 0, depth),
      rowPoint(gridEnd, gridStart, 0, -depth), 0.038, 0xc1bc9b, 0.035);
  for (let along = 0.56; along < 9.3; along += 0.72)
    drawParkingLine(mesh, rowPoint(gridStart, gridEnd, along, 0),
      rowPoint(gridStart, gridEnd, along, 5.65), 0.038, 0xc1bc9b, 0.035);
  courtKerbs(mesh);
  greenhousePaint(mesh);
}
