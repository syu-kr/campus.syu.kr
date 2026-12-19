import { insideRing } from "./groundMovement";
import { accessibleRow } from "./eastParking";
import { drawParkingLine, drawParkingRow } from "./parkingMarkings";
import { pavingAlong } from "./pavementFinish";
import { studentCenterLoungeFraction, studentCenterLoungeWall, studentWestFrame as at,
  studentWestPoint as point } from "./studentCenterBuilding";
import { frame, type WorldMesh } from "./worldMesh";

// 2024 SYU 1F plan, June 2026 1212020681/0723/0673. The two runs
// wrap opposite sides of the planters. Retain the old south approach's
// rise and step count as a visual estimate, not a field measurement.
export const studentStair = { toe: -6.15, head: -2.25, count: 9, landing: 1.42, apron: 0.046 };
const { count, landing, apron } = studentStair;
const back = 2.64, toe = back + studentStair.toe, head = back + studentStair.head;
const inner = 3.05, outer = 7.35, sideRun = 2.43;
const height = (i: number) => apron + (landing - apron) * i / count;
const stairs = [-1, 1].map(sign => {
  const u = (distance: number) => 2.72 + sign * distance;
  const planter = [point(u(2), toe), point(u(inner), toe), point(u(inner), back), point(u(2), back)];
  return { sign, u, planter };
});

type Point = readonly [number, number];
const world = (points: Point[]) => points.map(([x, z]) => ({ x, z }));
// The service road geometry alone leaves grass across the photographed
// aisle. Begin beyond the yellow/white band drawn by drawPlazaPaving:
// ground paint follows painter order even when its height is greater.
const apronRing = [
  ...world([[-91.72, 416.95], [-83.0, 425.5], [-78.2, 426.4], [-61.0, 412.4]]),
  point(-15.45, 1.4), point(-15.45, 6), point(-5.03, 6), point(-3.6, 6.7),
  point(11.07, 7.03), point(17.48, 7.8), point(19.55, -7.4), point(17.2, -12.05),
  ...world([[-63, 395.1], [-74.8, 396.2], [-93.1, 414.0]]),
];
// Sight lines 1212020689/0685/0681: parked cars face the hedge. The
// shared strip on the last blue bay opens onto the stair-side clear space.
const first: Point = [-80.8, 418.9], last: Point = [-68.56, 408.7], blueEnd: Point = [-65.2, 405.9];
const row = frame(...first, Math.atan2(10.2, 12.24));
const hedgeRing = [[-1.3, 5.15], [19.85, 5.15], [20.7, 5.72], [20.3, 7.21],
  [19.2, 7.68], [-0.44, 7.68], [-1.3, 7.07]].map(([u, v]) => {
  const [x, , z] = row(u, 0, v);
  return { x, z };
});
export const studentCourtFootprints = [
  ...stairs.map(({ planter }) => ({ points: planter })), { points: hedgeRing },
];

const origin = point(0, 0), right = point(1, 0);
const dx = right.x - origin.x, dz = right.z - origin.z;
export function studentCourtHeight(x: number, z: number) {
  if (x < -97 || x > -34 || z < 380 || z > 429) return;
  const u = (x - origin.x) * dx + (z - origin.z) * dz;
  const v = (z - origin.z) * dx - (x - origin.x) * dz;
  const distance = Math.abs(u - 2.72);
  if (distance >= inner && distance <= outer && v >= toe && v <= back) {
    const progress = Math.min((outer - distance) / sideRun, (v - toe) / (head - toe));
    return height(Math.min(count, Math.floor(progress * count) + 1));
  }
  if (insideRing(x, z, apronRing)) return apron;
}

function drawStairs(mesh: WorldMesh) {
  mesh.batch("solid", origin);
  const stone = 0xe2dfd4;
  const paving = pavingAlong("slab", origin, point(0, 1));
  for (const { u, sign } of stairs) {
    // Tread fronts meet the side returns at the same corner used for
    // height sampling, so crossing diagonally never skips a riser.
    const floor = (a: number, b: number, v: number, end: number, y: number) => {
      const l = Math.min(a, b), r = Math.max(a, b);
      mesh.quad(at(l, y, v), at(l, y, end), at(r, y, end), at(r, y, v), stone);
    };
    const steps = Array.from({ length: count }, (_, i) => ({
      a: u(outer - i * sideRun / count), b: u(outer - (i + 1) * sideRun / count),
      v: toe + i * (head - toe) / count, next: toe + (i + 1) * (head - toe) / count,
      y: height(i + 1), low: height(i),
    }));
    for (const { a, b, v, y, low } of steps) {
      const l = Math.min(u(inner), a), r = Math.max(u(inner), a);
      mesh.quad(at(l, low, v), at(l, y, v), at(r, y, v), at(r, low, v), 0xc8c5bc);
      const start = sign > 0 ? v : back, end = sign > 0 ? back : v;
      mesh.quad(at(a, low, start), at(a, y, start), at(a, y, end), at(a, low, end), 0xc8c5bc);
      mesh.quad(at(a, apron, back), at(a, y, back), at(b, y, back), at(b, apron, back), 0xb2aba0);
    }
    mesh.withPaving(paving, () => {
      for (const { a, b, v, next, y } of steps) {
        floor(u(inner), a, v, next, y);
        floor(a, b, next, back, y);
      }
      floor(u(inner), u(outer - sideRun), head, back, landing);
    });
    for (let i = 0; i < 3; i++) {
      const v = toe + i * 1.65, h = 1.14 + i * 0.68, width = inner - 2;
      mesh.box(at, u(2 + width / 2), 0, v + 0.83, width, h, 1.66, 0x865a4e);
      mesh.box(at, u(2 + width / 2), h, v + 0.83, width + 0.05, 0.08, 1.68, 0xb99885);
      mesh.withFinish("greenery", () => {
        for (const offset of [0.42, 1.17])
          mesh.column(at(u(2.51), h + 0.08, v + offset), at(u(2.51), h + 0.52, v + offset),
            0.52, 0.38, i === 1 ? 0x4f7137 : 0x5f8044, 6);
      });
    }
    mesh.box(at, u(2.525), 0, (toe + 4.96 + back) / 2, inner - 2, 2.5, back - toe - 4.96, 0x865a4e);
  }
}

const white = 0xeeeade;
function branch(mesh: WorldMesh) {
  // 1212020693. Bend the dashed divider away from the pine at the
  // head of the parking bank. Only the inside corner is hatched.
  const curve = (t: number): Point => [-94.8 + 14 * t, 418.6 + 6.1 * t - 11.4 * t * t];
  for (let i = 2; i < 11; i++) drawParkingLine(mesh, curve(i / 11), curve((i + 0.53) / 11), 0.069, white, 0.14);
  function arrow(x: number, z: number, angle: number) {
    const mark = frame(x, z, angle);
    mesh.quad(mark(-0.12, 0.069, -1.74), mark(-0.12, 0.069, 0.65),
      mark(0.12, 0.069, 0.65), mark(0.12, 0.069, -1.74), white);
    mesh.triangle(mark(-0.58, 0.069, 0.65), mark(0, 0.069, 1.84), mark(0.58, 0.069, 0.65), white);
  }
  arrow(-88.0, 416.25, 1.82);
  arrow(-87.1, 420.78, -1.13);
  const a: Point = [-91.7, 413.45], b: Point = [-85.6, 414.14], c: Point = [-87.7, 410.55];
  const yellow = (p: Point, q: Point) => drawParkingLine(mesh, p, q, 0.067, 0xf2be47, 0.13);
  yellow(a, b); yellow(b, c); yellow(c, a);
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    const to = (p: Point): Point => [b[0] + t * (p[0] - b[0]), b[1] + t * (p[1] - b[1])];
    yellow(to(a), to(c));
  }
}

// 1212020673, side view and the SW return: two standard spaces face the
// lower glazing, then one blue space with the hatch on the road side.
// Keep the lounge approach between the white bays and the stair return.
function loungeBays(mesh: WorldMesh) {
  const [a, b] = studentCenterLoungeWall;
  const t = studentCenterLoungeFraction;
  const west = frame(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, -Math.atan2(b.z - a.z, b.x - a.x));
  const corner = (u: number, v: number): Point => {
    const [x, , z] = west(u, 0, v);
    return [x, z];
  };
  const first = corner(1.85, -6.45), blueStart = corner(6.85, -6.45), end = corner(10.70, -6.45);
  const surface = (u: number, right: number, v: number, back: number, y: number, color: number) =>
    mesh.quad(west(u, y, v), west(u, y, back), west(right, y, back), west(right, y, v), color);
  mesh.withPaving(pavingAlong("asphalt", b), () => surface(1.85, 10.70, -6.45, -1.53, 0.039, 0x71736f));
  mesh.withPaving(pavingAlong("slab", b, a), () => surface(1.42, 10.70, -1.53, 0, apron, 0xbcb5a6));
  drawParkingRow(mesh, { first, last: blueStart, depth: 4.92, bays: 2 });
  drawParkingLine(mesh, first, blueStart, 0.062, white);
  accessibleRow(mesh, blueStart, end, 4.92, 1, "end");
  for (const u of [3.1, 5.6])
    for (const side of [-0.73, 0.73]) surface(u + side - 0.26, u + side + 0.26, -2.01, -1.79, 0.073, 0x474a47);
}

export function drawStudentCourt(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", origin), () => mesh.floor(apronRing, 0.036, 0x777b78));
  branch(mesh);
  loungeBays(mesh);
  drawParkingRow(mesh, { first, last, bays: 6, depth: 4.95 });
  drawParkingLine(mesh, first, last, 0.062, white);
  accessibleRow(mesh, last, blueEnd, 4.95, 1, "end");
  // The narrow striped margin continues beyond the last parking space
  // to the bakery windows (1212020681, 103 degrees).
  const stripePoint = (u: number, v: number): Point => {
    const [x, , z] = at(u, 0, v);
    return [x, z];
  };
  for (const u of [-6.58, -5.67])
    drawParkingLine(mesh, stripePoint(u, -13.47), stripePoint(u, 5.31), 0.061, white, 0.076);
  for (let v = -13.46; v < 5; v += 0.83)
    drawParkingLine(mesh, stripePoint(-6.58, v), stripePoint(-5.67, v + 0.28), 0.061, white, 0.075);
  mesh.floor(hedgeRing, 0.16, 0x718648);
  mesh.batch("solid", hedgeRing[0]);
  for (const [i, p] of hedgeRing.entries()) {
    const q = hedgeRing[(i + 1) % hedgeRing.length];
    mesh.quad([p.x, 0.03, p.z], [p.x, 0.16, p.z], [q.x, 0.16, q.z], [q.x, 0.03, q.z], 0xc4c1b4);
  }
  for (let i = 0; i < 13; i++) {
    const u = 1.14 + 1.50 * i;
    mesh.column(row(u, 0.16, 6.3), row(u, 0.72 + 0.11 * (i % 3), 6.3), 1.12, 0.84,
      i % 2 ? 0x809c4e : 0x8ba95b, 6);
  }
  for (const u of [7.24, 14.44, 18.27]) {
    const h = u < 10 ? 3.5 : 2.54;
    mesh.column(row(u, 0.15, 6.9), row(u, h, 6.9), 0.14, 0.085, 0x78533d, 5, false);
    for (const offset of [-0.86, 0, 0.93]) {
      const y = h - Math.abs(offset) * 0.58;
      mesh.column(row(u + offset, y - 0.79, 6.9), row(u + offset, y, 6.9), 0.27, 1.32, 0x4c793a, 7, false);
      mesh.column(row(u + offset, y, 6.9), row(u + offset, y + 0.97, 6.9), 1.32, 0.30, 0x678e43, 7);
    }
  }
  mesh.column(row(-0.4, 0.12, 6.3), row(0.86, 5.35, 5.5), 0.29, 0.14, 0x694837, 6, false);
  for (const [i, u] of [-2.6, 0.1, 2.78, 1.3].entries()) {
    const y = 4.64 + i * 0.54, v = i % 2 ? 6.23 : 4.54;
    mesh.column(row(0.65, 3.56, 5.92), row(u, y, v), 0.12, 0.075, 0x694837, 4, false);
    mesh.column(row(u, y, v), row(u, y + 0.58, v), 1.2, 2.36, 0x396144, 7, false);
    mesh.column(row(u, y + 0.58, v), row(u, y + 1.62, v), 2.36, 0, 0x466d46, 7);
  }
  drawStairs(mesh);
}
