import geography from "./campus-geometry.json";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { edenParkingX } from "./edenRoad";
import { drawParkingLine, drawParkingRow } from "./parkingMarkings";
import { pavingAlong } from "./pavementFinish";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

type Point = readonly [number, number];
const paint = 0xeeeae0, asphalt = 0x858680, blue = 0x4f83a7;
const ground = (x: number, z: number): WorldPoint => ({ x, z });
const hallAccessible = frame(-369.9, 584.9, -0.64);

function strip(mesh: WorldMesh, a: Point, b: Point, depth: number, height: number, color: number) {
  const dx = b[0] - a[0], dz = b[1] - a[1], scale = depth / Math.hypot(dx, dz);
  mesh.floor([ground(...a), ground(...b), ground(b[0] - dz * scale, b[1] + dx * scale),
    ground(a[0] - dz * scale, a[1] + dx * scale)], height, color);
}

function accessibleMark(mesh: WorldMesh, x: number, z: number, yaw: number, height: number) {
  const at = frame(x, z, yaw);
  const mark = (u: number, v: number): Point => {
    const [px, , pz] = at(u, 0, v);
    return [px, pz];
  };
  const line = (a: Point, b: Point) => drawParkingLine(mesh, mark(...a), mark(...b), height, paint, 0.09);
  const wheel = (a: number) => mark(-0.12 + 0.36 * Math.cos(a), -0.19 + 0.36 * Math.sin(a));
  for (let i = 0; i < 12; i++) {
    const a = (0.42 + i * 0.14) * Math.PI, b = a + 0.14 * Math.PI;
    drawParkingLine(mesh, wheel(a), wheel(b), height, paint, 0.08);
  }
  line([-0.02, 0.43], [-0.04, -0.03]);
  line([-0.04, 0.10], [0.29, 0.10]);
  line([-0.04, -0.03], [0.32, -0.03]);
  line([0.32, -0.03], [0.49, -0.34]);
  mesh.quad(at(-0.11, height, 0.50), at(-0.11, height, 0.65),
    at(0.05, height, 0.65), at(0.05, height, 0.50), paint);
}

function zionParking(mesh: WorldMesh) {
  // June 2026 Kakao 1212020550 and 1212020567: transverse bays on the
  // south side of the aisle, longer roadside bays along the dormitory side.
  const south: [Point, Point] = [[-336.8, 591.77], [-284.8, 599.42]];
  strip(mesh, ...south, -5.35, 0.027, asphalt);
  drawParkingLine(mesh, ...south, 0.06, paint);
  drawParkingRow(mesh, { first: south[0], last: south[1], depth: -5.15, bays: 18 });
  for (const [first, last] of [
    [[-338.9, 596.94], [-327.6, 598.63]], [[-325.0, 599.04], [-309.0, 601.38]],
    [[-305.5, 601.99], [-293.7, 603.67]],
  ] as const) {
    strip(mesh, first, last, 2.38, 0.03, 0x938780);
    drawParkingLine(mesh, first, last, 0.062, paint);
    drawParkingRow(mesh, { first, last, depth: 2.33, bays: Math.round(Math.hypot(last[0] - first[0], last[1] - first[1]) / 5.5), backLine: false });
  }
}

function diningRoadsideParking(mesh: WorldMesh) {
  // Kakao 1212020538 and 1212020546 show parallel parking on the wooded
  // verge of the bend, with an opening on both sides of the crossing.
  for (const [first, last, bays] of [
    [[-364.6, 573.8], [-357.8, 580.55], 2],
    [[-348.3, 586.55], [-341.75, 591.2], 1],
  ] as const) {
    strip(mesh, first, last, -2.36, 0.033, asphalt);
    drawParkingLine(mesh, first, last, 0.046, paint);
    drawParkingRow(mesh, { first, last, depth: -2.32, bays, height: 0.046, backLine: false });
  }
}

// 1212020542 and reverse view 0550. This tree occupies the asphalt,
// separate from the pair in the brick planter. Only the trunk blocks travel.
const laneTree = ground(-343.58, 591.25);
const trunk = frame(laneTree.x, laneTree.z, 1.04);
function drawDiningBend(mesh: WorldMesh) {
  mesh.batch("ground", laneTree);
  const rim = (i: number, r: number) => trunk(r * Math.cos(i * Math.PI / 8), 0.054, r * Math.sin(i * Math.PI / 8));
  for (let i = 0; i < 16; i++) {
    mesh.triangle(trunk(0, 0.05, 0), rim(i + 1, 0.47), rim(i, 0.47), 0x655344);
    mesh.quad(rim(i, 0.47), rim(i + 1, 0.47), rim(i + 1, 0.59), rim(i, 0.59), 0xaea99b);
  }
  // Thin outlined cells across to the edge of the brick pavement. No
  // step or traffic designation inferred from the transverse paint.
  const a: Point = [-343.19, 591.94], b: Point = [-343.42, 595.31];
  const c: Point = [-342.44, 591.65], d: Point = [-342.45, 595.48];
  const line = (p: Point, q: Point) => drawParkingLine(mesh, p, q, 0.062, paint, 0.079);
  line(a, b);
  line(c, d);
  for (let i = 0; i <= 7; i++) {
    const between = (p: Point, q: Point): Point => [p[0] + (q[0] - p[0]) * i / 7, p[1] + (q[1] - p[1]) * i / 7];
    line(between(a, b), between(c, d));
  }
  mesh.batch("solid", laneTree);
  let last = trunk(0, 0, 0), radius = 0.35;
  for (const [x, y, z, r] of [[-0.07, 0.68, 0, 0.255], [-0.52, 1.45, -0.09, 0.218],
    [-0.64, 2.46, -0.13, 0.21], [-0.36, 4.75, 0.16, 0.18], [-0.64, 6.42, 0.39, 0.12]]) {
    const joint = trunk(x, y, z);
    mesh.column(last, joint, radius, r, 0x675642, 8, false);
    radius = r;
    last = joint;
  }
  for (const [x, y, z, r, color] of [[-2.24, 6.14, -0.86, 2.2, 0x54733e], [1.47, 6.67, 0.85, 2.41, 0x63813f],
    [-0.92, 7.75, 0.37, 2.65, 0x77934a], [0.11, 6.46, -2.38, 1.98, 0x4c6f42]]) {
    const joint = trunk(x, y - 0.8, z);
    mesh.column(trunk(-0.36, 4.75, 0.16), joint, 0.118, 0.061, 0x5d4b40, 5, false);
    mesh.column(joint, trunk(x, y, z), 0.83, r, color, 7, false);
    mesh.column(trunk(x, y, z), trunk(x + 0.14, y + 1.51, z), r, 0.58, color, 7);
  }
}

function multiHallAccessibleParking(mesh: WorldMesh) {
  // June Kakao 1212020538 and the orthophoto place the bay between the
  // curved hall ramp and the lawn, with the white transfer zone toward the hall.
  const at = hallAccessible, height = 0.063;
  mesh.floor([ground(-375.9, 585.7), ground(-372.7, 581.0), ground(-365.9, 579.9),
    ground(-359.2, 580.5), ground(-356.7, 583.2), ground(-368.4, 587.85), ground(-374.0, 590.3)],
    0.040, 0x85847c);
  const first = framePoint(at, -1.62, -2.40), last = framePoint(at, 1.62, -2.40);
  strip(mesh, first, last, 4.80, height, 0x3294ab);
  drawParkingLine(mesh, first, last, height + 0.006, paint);
  drawParkingRow(mesh, { first, last, depth: 4.80, bays: 1, height: height + 0.006 });
  accessibleMark(mesh, ...framePoint(at, 0, 0), -0.64, height + 0.010);
  const aisle = framePoint(at, -3.29, -2.40);
  strip(mesh, aisle, first, 4.8, height, 0x8c8a82);
  drawParkingLine(mesh, aisle, framePoint(at, -3.29, 2.40), height + 0.008, paint);
  for (let v = -2.05; v < 1.86; v += 0.67) {
    drawParkingLine(mesh, framePoint(at, -3.23, v), framePoint(at, -1.65, v + 0.42), height + 0.008, paint, 0.12);
  }
}

function musicParking(mesh: WorldMesh) {
  // The aerial shows only the strip beside the east edge of OSM 968368431
  // holding cars. The rest is a continuous brick forecourt and aisle.
  const first: Point = [-210.44, 575], last: Point = [-216.5, 602.4];
  mesh.withPaving(pavingAlong("brick", ground(...first), ground(...last)),
    () => strip(mesh, first, last, -4.75, 0.058, 0xb28373));
  drawParkingRow(mesh, { first, last, depth: -4.48, bays: 9, height: 0.066, backLine: false });
  // Kakao 1212020576 shows three blue-outlined roadside spaces and black blocks.
  const blueFirst: Point = [-266.0, 602.0], blueLast: Point = [-251.1, 604.2], depth = -2.74;
  mesh.withPaving(pavingAlong("asphalt", ground(...blueFirst), ground(...blueLast)),
    () => strip(mesh, blueFirst, blueLast, depth, 0.061, 0x93968f));
  drawParkingLine(mesh, blueFirst, blueLast, 0.071, 0x729db1, 0.13);
  drawParkingRow(mesh, { first: blueFirst, last: blueLast, depth, bays: 3, height: 0.071, color: 0x729db1 });
  for (const [x, z] of [[-263.4, 600.98], [-258.38, 601.73], [-253.44, 602.49]]) {
    accessibleMark(mesh, x, z, 1.43, 0.074);
    const stop = frame(x + 0.16, z - 0.96, -0.146);
    for (const u of [-0.87, 0.67]) {
      drawWheelStop(mesh, stop, u, 0, 0.063, 0.79);
    }
  }
}

function edenParking(mesh: WorldMesh) {
  // From the Eden zebra looking east, 1212020509 shows one blue space and
  // the hatching immediately beside it on the south side of the east verge.
  mesh.floor([ground(edenParkingX(522.86), 522.86), ground(-370.75, 521.5),
    ground(-370.64, 509.56), ground(edenParkingX(508.68), 508.68)], 0.046, 0x777a75);
  for (let x = -379.5; x < -371.2; x += 0.83) {
    const z = 517.87 + (x + 377.4) * 0.115;
    drawParkingLine(mesh, [x, z - 1.32], [x - 0.38, z + 1.58], 0.057, paint, 0.38);
  }
  const first: Point = [-375.6, 516.01], last: Point = [-375.25, 510.46];
  strip(mesh, first, last, 3.45, 0.057, blue);
  drawParkingLine(mesh, first, last, 0.067, paint);
  drawParkingRow(mesh, { first, last, depth: 3.43, bays: 1, height: 0.067 });
  accessibleMark(mesh, -373.72, 513.43, Math.PI, 0.068);
  for (let i = 0; i < 6; i++) drawParkingLine(mesh, [-372.13, 511.15 + 0.72 * i],
    [-370.96, 511.55 + 0.72 * i], 0.068, paint, 0.09);
  drawParkingLine(mesh, [-370.94, 511.1], [-371.13, 516.1], 0.067, paint, 0.095);

  // The row in 1212020492 meets the inside edge of the clipped hedge south
  // of the door approach. The field between it and the dorm remains brick.
  drawParkingRow(mesh, { first: [-387.4, 486.8], last: [-390.0, 511.7],
    depth: -3.85, bays: 9, height: 0.068, backLine: false });

  // 1212020492 / 0513: parallel parking along the *opposite* verge,
  // interrupted at the blue bay, zebra and entrance to Samuel's rear ramp.
  for (const [a, b] of [[488.8, 508.68], [522.86, 542.9]]) {
    const first: Point = [edenParkingX(a), a], last: Point = [edenParkingX(b), b];
    mesh.withPaving(pavingAlong("asphalt", ground(first[0], first[1]), ground(last[0], last[1])),
      () => strip(mesh, first, last, -2.1, 0.031, asphalt));
    drawParkingLine(mesh, first, last, 0.036, paint);
    drawParkingRow(mesh, { first, last, depth: -2.08, bays: 3, height: 0.036 });
    strip(mesh, [first[0] + 2.14, a], [last[0] + 2.14, b], -0.18, 0.094, 0xc8c6b8);
  }
}

// Kakao 1212020455 and 1212020464 show the gray junction open to the red
// shared front paving. The far ends of the parking row are hidden by cars.
// 1212020455 / 0464 and the orthophoto: the lane curves west along the
// planted island, not straight into a lawn at its southern tip.
// 0455 and 0464 show a transverse grey seam at the fork. Beyond it,
// red paving meets the verge on the east side of the asphalt junction.
const seamStart = ground(-482.55, 412.92), seamEnd = ground(-471.8, 413.88);
const courtEdge = [ground(-495.4, 419.9), ground(-483.58, 419.24),
  ground(-476.35, 418.58), ground(-471.8, 418.36), seamEnd];
const apron = [ground(-495.35, 416.9), ground(-491.2, 415.07), ground(-485.9, 414.27),
  seamStart, ground(-479.83, 409.4), ground(-476.0, 409.12),
  ground(-473.5, 410.65), ...courtEdge.slice().reverse()];
// C-02 buildings 4–6 and 0455 / 0461: red pavers continue north of the
// parked cars. Leave the private door thresholds and east stair head clear.
const forecourt = [
  ...courtEdge, ground(-465.53, 413.5), ground(-460.32, 413.99), ground(-456.04, 415.45),
  ground(-456.79, 417.65), ground(-454.32, 420.63), ground(-451.14, 422.77),
  ground(-450.73, 425.51), ground(-465.29, 427.68), ground(-481.37, 428.91),
  ground(-494.01, 431.08),
];
export function facultyForecourtHeight(x: number, z: number) {
  if (x < -496 || x > -450 || z < 409 || z > 432) return undefined;
  if (insideRing(x, z, forecourt)) return 0.059;
  if (insideRing(x, z, apron)) return 0.031;
}

function facultyHousingForecourt(mesh: WorldMesh) {
  const lane = pavingAlong("asphalt", ground(-477, 410.6));
  mesh.withPaving(lane, () => mesh.floor(apron, 0.031, 0x9e9a93));
  drawParkingLine(mesh, [seamStart.x, seamStart.z], [seamEnd.x, seamEnd.z], 0.036, 0x747575, 0.28);
  for (let i = 1; i <= 4; i++) {
    const a = apron[i-1], b = apron[i];
    drawParkingLine(mesh, [a.x,a.z], [b.x,b.z], 0.035, 0xc3c0b2, 0.16);
  }
  const pavers = pavingAlong("brick", forecourt[0], forecourt[1]);
  mesh.withPaving(pavers, () => mesh.floor(forecourt, 0.059, 0xb98671));
}

// Kakao 1212021518, facing the northern Peniel wing, shows the paired EV
// paver bays beyond the bicycle canopy. They use the angled facade as datum.
const penielCharging = frame(-449.6, 573.35, -0.872);
const salemPavers = frame(-399.4, 642.2, -0.397);

function framePoint(at: Frame, u: number, v: number): Point {
  const [x, , z] = at(u, 0, v);
  return [x, z];
}

function drawWheelStop(mesh: WorldMesh, at: Frame, u: number, v: number, y: number, length: number) {
  const l = u - length / 2, r = u + length / 2, top = y + 0.076;
  mesh.quad(at(l, y, v - 0.078), at(l, top, v - 0.033), at(r, top, v - 0.033), at(r, y, v - 0.078), 0x474c49);
  mesh.quad(at(l, top, v - 0.033), at(l, top, v + 0.033), at(r, top, v + 0.033), at(r, top, v - 0.033), 0x5e625b);
  mesh.quad(at(r, y, v + 0.078), at(r, top, v + 0.033), at(l, top, v + 0.033), at(l, y, v + 0.078), 0x474c49);
}

function permeableBays(mesh: WorldMesh, at: Frame, west: number, east: number, front: number, back: number, bays: number) {
  const y = 0.069;
  mesh.quad(at(west, y, front), at(west, y, back), at(east, y, back), at(east, y, front), 0x9fa880);
  for (let u = west + 0.12; u < east; u += 0.30) drawParkingLine(mesh,
    framePoint(at, u, front), framePoint(at, u, back), y + 0.003, 0xb8b499, 0.065);
  for (let v = front + 0.18; v < back; v += 0.30) drawParkingLine(mesh,
    framePoint(at, west, v), framePoint(at, east, v), y + 0.003, 0xb4b095, 0.045);
  drawParkingRow(mesh, { first: framePoint(at, west, front), last: framePoint(at, east, front),
    depth: back - front, bays, height: y + 0.006, backLine: false });
}

function dormParking(mesh: WorldMesh) {
  permeableBays(mesh, penielCharging, -1.75, 3.45, -5.5, -1.3, 2);
  // The June 2026 Salem photo shows these permeable spaces beside the existing blue bay.
  permeableBays(mesh, salemPavers, 9.9, 16.9, -9.0, -4.20, 3);
}

const chargerBoards = [-1.20, 2.39];

const busLotRing = geography.greenery.find(area => area.id === 968368439)!.nodes.map(([, x, z]) => ground(x, z));
const busCenter = [
  [-211.95, 692.9], [-207.85, 694.0], [-203.55, 695.0], [-199.35, 695.97],
  [-178.15, 688.8], [-173.98, 690.12],
] as const;
const busYaw = -0.32, busWidth = 2.64, busLength = 10.45;
const shelterAnchor = ground(-183.2, 702.0);
const shelter = frame(shelterAnchor.x, shelterAnchor.z, -0.23);
const shelterColumns = Array.from({ length: 7 }, (_, i) => (i - 3) * 3.24);
const hallSign = (x: number, y: number, z: number) => hallAccessible(x + 2.17, y, z + 0.60);

// The south conifer row and north-side shade trees are visible in both
// directions on the 2026 Zion road. Lot-side trunk sizes and spacing are estimates.
export const westParkingTrees = [
  { x: -336.2, z: 585.2, height: 9.8, radius: 0.26, pine: true },
  { x: -329.1, z: 585.5, height: 11.0, radius: 0.33, pine: true },
  { x: -322.3, z: 587.15, height: 11.6, radius: 0.31, pine: true },
  { x: -315.2, z: 588.25, height: 10.3, radius: 0.28, pine: true },
  { x: -309.0, z: 589.36, height: 12.2, radius: 0.33, pine: true },
  { x: -301.1, z: 590.55, height: 10.8, radius: 0.32, pine: true },
  { x: -294.3, z: 592.25, height: 11.2, radius: 0.31, pine: true },
  { x: -320.9, z: 602.2, height: 11.9, radius: 0.38, pine: false },
  { x: -302.2, z: 606.1, height: 10.6, radius: 0.31, pine: false },
  { x: -223.23, z: 695.9, height: 13.6, radius: 0.37, pine: false },
  { x: -224.4, z: 704.6, height: 12.3, radius: 0.33, pine: true },
  { x: -173.45, z: 715.2, height: 12.9, radius: 0.34, pine: false },
];

function outline(at: Frame, width: number, length: number) {
  return { points: [[-width / 2, -length / 2], [-width / 2, length / 2],
    [width / 2, length / 2], [width / 2, -length / 2]].map(([x, z]) => {
    const [east, , north] = at(x, 0, z);
    return ground(east, north);
  }) };
}

export const westParkingFootprints = [
  ...busCenter.map(([x, z]) => outline(frame(x, z, busYaw), busWidth, busLength)),
  ...shelterColumns.map(u => outline((x, y, z) => shelter(u + x, y, z + 1.5), 0.18, 0.18)),
  outline((x, y, z) => penielCharging(x + 0.88, y, z - 0.96), 0.66, 0.48),
  ...chargerBoards.map(u => outline((x, y, z) => penielCharging(x + u, y, z - 0.84), 0.08, 0.08)),
  outline(hallSign, 0.06, 0.06),
  outline(trunk, 0.71, 0.71),
];

function drawBuses(mesh: WorldMesh) {
  // Six visible blue shuttle buses represent the two rows in 1212021387. The
  // scene depicts parked vehicles without reproducing their individual markings.
  for (const [x, z] of busCenter) {
    const at = frame(x, z, busYaw);
    mesh.batch("solid", ground(x, z));
    mesh.box(at, 0, 0.58, 0, busWidth, 2.72, busLength, 0x3d76ad);
    mesh.box(at, 0, 3.18, 0, 2.51, 0.22, 10.23, 0xb3bccc);
    for (const u of [-1.322, 1.322]) {
      const window = u + Math.sign(u) * 0.025;
      mesh.quad(at(window, 1.76, -4.9), at(window, 2.64, -4.9),
        at(window, 2.64, 4.9), at(window, 1.76, 4.9), 0x344b5b);
      const glazingFace = u + Math.sign(u) * 0.036;
      for (const v of [-2.6, -1.34, -0.08, 1.18, 2.44, 3.7]) {
        mesh.quad(at(glazingFace, 1.77, v - 0.0325), at(glazingFace, 2.64, v - 0.0325),
          at(glazingFace, 2.64, v + 0.0325), at(glazingFace, 1.77, v + 0.0325), 0x616f77);
      }
      for (const v of [-3.25, 3.4]) mesh.box(at, u * 0.9, 0.07, v, 0.34, 0.91, 0.94, 0x363638);
    }
    for (const z of [-busLength / 2, busLength / 2]) {
      const window = z + Math.sign(z) * 0.03;
      mesh.quad(at(-1.21, 1.81, window), at(-1.21, 2.75, window),
        at(1.21, 2.75, window), at(1.21, 1.81, window), 0x415364);
    }
    const rear = -busLength / 2 - 0.053;
    for (const u of [-0.99, 0.99]) {
      mesh.quad(at(u - 0.11, 0.91, rear), at(u - 0.11, 1.13, rear),
        at(u + 0.11, 1.13, rear), at(u + 0.11, 0.91, rear), 0xae4948);
    }
  }
  mesh.batch("solid", shelterAnchor);
  for (const u of shelterColumns) mesh.box(shelter, u, 0.033, 1.5, 0.16, 2.83, 0.16, 0x797b79);
  mesh.box(shelter, 0, 2.86, 0, 20.82, 0.22, 3.46, 0x9a9b92);
}

export function drawWestParking(mesh: WorldMesh) {
  mesh.batch("ground");
  zionParking(mesh);
  diningRoadsideParking(mesh);
  multiHallAccessibleParking(mesh);
  musicParking(mesh);
  edenParking(mesh);
  dormParking(mesh);
  facultyHousingForecourt(mesh);
  // June 1212021387 shows the worn, lighter bus-lot asphalt beyond the service lane.
  mesh.withPaving(pavingAlong("asphalt", ground(-209.4, 675.7)), () => {
    mesh.floor(busLotRing, 0.031, 0x898985);
    mesh.floor([ground(-211.3, 671.05), ground(-208.8, 669.7), ground(-205.4, 672.15), ground(-209.4, 675.7)],
      0.033, 0x898985);
  });
  // The roadview shows a single flat grate beside the entrance's right planter.
  const grate = frame(-205.9, 671.3, -0.58);
  mesh.quad(grate(-0.66, 0.042, -0.27), grate(-0.66, 0.042, 0.27),
    grate(0.66, 0.042, 0.27), grate(0.66, 0.042, -0.27), 0x535650);
  for (let u = -0.50; u <= 0.50; u += 0.16) {
    mesh.quad(grate(u, 0.043, -0.24), grate(u, 0.043, 0.24),
      grate(u + 0.034, 0.043, 0.24), grate(u + 0.034, 0.043, -0.24), 0x81847a);
  }
  drawBuses(mesh);
  drawDiningBend(mesh);
  mesh.batch("solid", ground(...framePoint(hallSign, 0, 0)));
  mesh.box(hallSign, 0, 0.05, 0, 0.061, 1.70, 0.058, 0x92958a);
  mesh.quad(hallSign(-0.325, 1.26, -0.056), hallSign(-0.325, 1.73, -0.056),
    hallSign(0.325, 1.73, -0.056), hallSign(0.325, 1.26, -0.056), 0x3b7895);
  mesh.quad(hallSign(-0.23, 1.38, -0.061), hallSign(-0.23, 1.42, -0.061),
    hallSign(0.18, 1.42, -0.061), hallSign(0.18, 1.38, -0.061), paint);
  mesh.batch("solid", ground(...framePoint(penielCharging, 0.88, -0.96)));
  mesh.box(penielCharging, 0.88, 0.07, -0.96, 0.64, 1.47, 0.44, 0x4b9471);
  mesh.box(penielCharging, 0.88, 0.68, -1.19, 0.48, 0.64, 0.03, 0xd5d3c4);
  mesh.box(penielCharging, 0.88, 1.03, -1.213, 0.22, 0.16, 0.026, 0x34473d);
  // June 1212021518: one charger, a green frame over it, and two blue notices.
  for (const u of [0.20, 1.56]) mesh.box(penielCharging, u, 0.06, -1.06, 0.07, 1.77, 0.09, 0x4a986b);
  mesh.box(penielCharging, 0.88, 1.79, -0.94, 1.47, 0.13, 0.52, 0x549a70);
  for (const u of chargerBoards) {
    mesh.box(penielCharging, u, 0.06, -0.84, 0.065, 1.39, 0.061, 0x888d84);
    mesh.quad(penielCharging(u - 0.32, 1.16, -0.922), penielCharging(u - 0.32, 1.53, -0.922),
      penielCharging(u + 0.32, 1.53, -0.922), penielCharging(u + 0.32, 1.16, -0.922), 0x426d9a);
    mesh.quad(penielCharging(u - 0.20, 1.22, -0.93), penielCharging(u + 0.20, 1.22, -0.93),
      penielCharging(u + 0.20, 1.25, -0.93), penielCharging(u - 0.20, 1.25, -0.93), paint);
  }
}
