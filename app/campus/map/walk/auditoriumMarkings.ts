import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { drawParkingLine } from "./parkingMarkings";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

type Point = readonly [x: number, z: number];
const yellow = 0xf1bd3c, white = 0xf0eee7, y = 0.041;
export const auditoriumFireBayId = 1483392080;
export const solomonFireBayId = 1491470420;
export const libraryFireBayId = 1491470421;

// 1212021189/1338 show the barred P at the west end by the auditorium.
// The May 2026 drone photo shows it at the east end by Solomon Square.
export function drawFireBayMarkings(mesh: WorldMesh, bay: { id: number; points: readonly WorldPoint[] },
  height = y) {
  const [a, b, c, d] = bay.id === solomonFireBayId
    ? [bay.points[2], bay.points[3], bay.points[0], bay.points[1]]
    : bay.points;
  // Local x goes across the 5.2 m short edge, z runs up the long edge.
  function point([x, z]: Point): Point {
    const t = (x + 2.6) / 5.2, s = (z + 5.7) / 11.4;
    const u = (1 - t) * (1 - s), v = (1 - t) * s, w = t * s, r = t * (1 - s);
    return [u * a.x + v * b.x + w * c.x + r * d.x, u * a.z + v * b.z + w * c.z + r * d.z];
  }
  function stroke(path: Point[], width = 0.116, color = white) {
    for (let i = 1; i < path.length; i++) drawParkingLine(mesh, point(path[i - 1]), point(path[i]), height, color, width);
  }
  function oval(x: number, z: number, rx: number, rz: number, width: number, color = white) {
    // Share both edges between slices. Independent strokes leave notches
    // in the ㅇ counters and the top of the 9 when viewed at walking height.
    const count = rx > 0.5 ? 28 : 16;
    const edge = (i: number, offset: number): Vertex => {
      const angle = Math.PI * 2 * (i % count) / count;
      const [px, pz] = point([x + (rx + offset) * Math.cos(angle), z + (rz + offset) * Math.sin(angle)]);
      return [px, height, pz];
    };
    const half = width / 2;
    for (let i = 0; i < count; i++) {
      mesh.quad(edge(i, -half), edge(i + 1, -half), edge(i + 1, half), edge(i, half), color);
    }
  }

  mesh.batch("ground");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const z = -5.15 + i * 0.9;
      stroke([[side * 1.87, z], [side * 2.48, z + 0.45]], 0.29, yellow);
    }
    for (let i = 0; i < 5; i++) {
      const x = -2.23 + i * 0.99;
      stroke([[x, side * 4.97], [x + 0.49, side * 5.59]], 0.29, yellow);
    }
  }
  // The library view (1212021726) resolves the yellow sides and white
  // centre marking, but not the orientation of the symbols at either end.
  if (bay.id !== libraryFireBayId) {
    // Barred P at the positive end of the local axis.
    oval(0, 3.42, 1.14, 1.14, 0.15, yellow);
    stroke([[-0.34, 2.65], [-0.34, 4.06], [0.25, 4.06], [0.46, 3.88], [0.46, 3.49],
      [0.25, 3.31], [-0.34, 3.31]], 0.18);
    stroke([[-0.81, 4.23], [0.81, 2.61]], 0.15, yellow);
    // 119 at the other end.
    for (const x of [-1.14, -0.42]) stroke([[x, -2.80], [x, -4.16]], 0.38, yellow);
    oval(0.67, -3.1, 0.44, 0.37, 0.27, yellow);
    stroke([[1.11, -3.12], [1.11, -4.04], [0.31, -4.04]], 0.27, yellow);
  }

  // 소방차
  stroke([[-1.06, 1.55], [-1.06, 1.37], [-1.45, 0.86]]);
  stroke([[-1.06, 1.37], [-0.66, 0.86]]);
  stroke([[-1.06, 0.79], [-1.06, 0.40]]);
  stroke([[-1.53, 0.40], [-0.57, 0.40]]);
  stroke([[-0.35, 1.6], [-0.35, 0.95], [0.04, 0.95], [0.04, 1.6]]);
  stroke([[-0.35, 1.29], [0.04, 1.29]]);
  stroke([[0.27, 1.66], [0.27, 0.86]]);
  stroke([[0.27, 1.28], [0.47, 1.28]]);
  oval(0, 0.51, 0.32, 0.21, 0.11);
  stroke([[0.76, 1.58], [1.08, 1.58]]);
  stroke([[0.58, 1.31], [1.24, 1.31]]);
  stroke([[0.91, 1.31], [0.91, 1.0], [0.54, 0.40]]);
  stroke([[0.91, 1.0], [1.25, 0.4]]);
  stroke([[1.41, 1.67], [1.41, 0.24]]);
  stroke([[1.41, 1.0], [1.61, 1.0]]);
  // 전용
  stroke([[-1.33, -0.31], [-0.57, -0.31]]);
  stroke([[-0.94, -0.31], [-0.94, -0.49], [-1.38, -1.05]]);
  stroke([[-0.94, -0.49], [-0.53, -1]]);
  stroke([[-0.54, -0.64], [-0.26, -0.64]]);
  stroke([[-0.26, -0.2], [-0.26, -1.27]]);
  stroke([[-1.11, -1.13], [-1.11, -1.65], [-0.20, -1.65]]);
  oval(0.78, -0.45, 0.44, 0.22, 0.11);
  for (const x of [0.54, 1.02]) stroke([[x, -0.69], [x, -0.95]]);
  stroke([[0.13, -0.96], [1.42, -0.96]]);
  oval(0.78, -1.45, 0.44, 0.23, 0.11);
}

function between(a: Point, b: Point, t: number): Point {
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

// Reference the basin apron, accessible bays and two separate carriageways,
// rather than translating the whole loop by the satellite image offset.
export function drawFountainMarkings(mesh: WorldMesh) {
  mesh.batch("ground", { x: -133, z: 530.45 });
  const line = (a: Point, b: Point) => drawParkingLine(mesh, a, b, y, yellow, 0.16);
  function island(tip: Point, left: Point, right: Point, count: number) {
    line(tip, left);
    line(left, right);
    line(right, tip);
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      line(between(tip, left, t + 0.12), between(tip, right, t - 0.12));
    }
  }
  // 1212021196, 1189 and 1212. Stripes stop short of the blue parking bays.
  island([-161.9, 555.5], [-163.5, 561.1], [-157.6, 563.4], 2);
  island([-128.2, 564.6], [-137.1, 569.9], [-130.4, 571.9], 3);
  island([-124.5, 554.8], [-128.1, 542.5], [-122.2, 547.3], 4);

  // 1212021750 and 1204 show the short hatched extension of the median
  // and paired yellow-white panels. Relief cannot be inferred from paint.
  const at = frame(-133, 530.45, Math.atan2(-3.9, 11));
  const p = (x: number, z: number): Point => {
    const [px, , pz] = at(x, y, z);
    return [px, pz];
  };
  mesh.withPaving(pavingAlong("asphalt", { x: -133, z: 530.45 }), () => {
    mesh.quad(at(-6.2, 0.034, -1.05), at(-6.2, 0.034, 1.05),
      at(6.2, 0.034, 1.05), at(6.2, 0.034, -1.05), 0x838482);
    mesh.quad(at(-0.89, 0.034, 1.05), at(-0.89, 0.034, 7.65),
      at(0.89, 0.034, 7.65), at(0.89, 0.034, 1.05), 0x838482);
  });
  for (const side of [-1, 1]) {
    const u = side * 0.78;
    line(p(u, 0), p(u, 7.52));
    line(p(side * 6.14, -4.2), p(side * 6.14, 2.6));
    if (side < 0) line(p(-6.14, 2.6), p(-6.85, 4.1));
    for (let i = 0; i < 10; i++) {
      const x = (side < 0 ? -6.14 : 0.78) + i * 0.536;
      mesh.quad(at(x, y, -1.03), at(x, y, 1.03), at(x + 0.536, y, 1.03), at(x + 0.536, y, -1.03),
        i % 2 ? 0xe4dfcf : 0xe8c561);
    }
  }
  line(p(-0.78, 7.52), p(0.78, 7.52));
  for (let z = 1.12; z < 6.3; z += 1.65) line(p(-0.78, z), p(0.78, z + 1.2));

  // Painted shoulder on the west side of the exit (1212021200).
  const outer: Point = [-158.1, 545.5], inner: Point = [-154.8, 546.5];
  const end: Point = [-144.3, 534.25], nose = p(-6.85, 4.1);
  line(outer, inner);
  line(inner, nose);
  line(nose, end);
  line(end, outer);
  for (let i = 1; i <= 5; i++) line(between(outer, end, i / 6), between(inner, nose, (i - 0.47) / 6));
}
