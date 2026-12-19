import type { WorldLabel } from "./worldLabels";
import geometry from "./campus-geometry.json";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { drawParkingLine } from "./parkingMarkings";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// June 2026 Kakao 1212020859 and the October 2025 orthophoto show the
// retaining edges and lane into the south-side parking area on OSM 968368430.
const { nodes } = geometry.roads.find(road => road.id === 968368430)!;
const [[, x, z], [, endX, endZ]] = nodes;
const at = frame(x, z, Math.atan2(endX - x, endZ - z));
const end = Math.hypot(endX - x, endZ - z) + 1.8;
const mouth = 3.7, half = 2.78, asphalt = 0x777a77;
const reader = { u: 0.11, v: end - 9.1 };

// The road between Daniel Hall and Science 3 has five stripes at the
// portico and six at the southern junction (June 2026 panoramas 1212020864/0855).
const frontCrossings = [
  { x: 72.62, z: 445.28, yaw: Math.atan2(-49.2, 65.6), bars: 5, gap: 1.01, length: 2.30 },
  { x: 83.02, z: 426.20, yaw: Math.atan2(-7.6, 15.4), bars: 6, gap: 0.86, length: 2.57 },
];

// Distances run north-west from the five-bar crossing. Follow the actual
// bend of 968368469 before the entrance to 968368430. Kakao 1212020855,
// 0859, 0864, 0868 and 0876, June 2026. Spacing is fitted to the paint.
const north = frontCrossings[0];
export const scienceThreeCrossing = north;
const bend = geometry.roads.find(road => road.id === 968368469)!.nodes.at(-2)!;
export const scienceThreeBend = { x: bend[1], z: bend[2], yaw: frontCrossings[1].yaw };
const bendStation = -Math.hypot(bend[1] - north.x, bend[2] - north.z);
const upper = frame(north.x, north.z, north.yaw);
const lower = frame(bend[1], bend[2], frontCrossings[1].yaw);
const paintY = 0.053, white = 0xf1eee5, yellow = 0xf4bd39;
function lane(u: number, station: number): [number, number] {
  const [px, , pz] = station < bendStation ? lower(u, 0, station - bendStation) : upper(u, 0, station);
  return [px, pz];
}

const northEnd = 28.8, southEnd = -10.65;
export const scienceThreeLanePosts = [
  -9.45, -7.42, -5.45, -3.27, -2.03, 2.12, 4.86, 7.06, 9.26, 11.46,
  13.66, 15.86, 18.06, 20.26, 22.46, 24.66, 26.86,
].map(station => {
  const [x, z] = lane(0, station);
  return { x, z, radius: 0.095 };
});

function drawFrontLane(mesh: WorldMesh) {
  const line = (u: number, a: number, v: number, b: number, width = 0.12, color = white) =>
    drawParkingLine(mesh, lane(u, a), lane(v, b), paintY, color, width);
  // Leave the zebra and both junctions open. The end bars each occupy one lane.
  line(0, southEnd, 0, bendStation, 0.17, yellow);
  line(0, bendStation, 0, -north.length / 2, 0.17, yellow);
  line(0, north.length / 2, 0, northEnd, 0.17, yellow);
  line(-2.64, southEnd, 0, southEnd, 0.33);
  line(0, northEnd, 2.64, northEnd, 0.33);
  for (const side of [-1, 1]) {
    const u = side * 2.62;
    line(u, bendStation, u, northEnd);
    line(u, side === 1 ? southEnd : -20.45, u, bendStation);
  }
  // Two parallel broken lines along the open side of the parking mouth.
  for (const u of [1.83, 2.64]) {
    for (let s = -17.35; s < -11.3; s += 1.86) line(u, s, u, s + 0.74);
  }
  for (const [u, s] of [[1.32, -8.53], [-1.32, 16.4]]) {
    for (const side of [-1, 1]) {
      line(u, s - 1.9, u + side * 0.79, s, 0.19);
      line(u + side * 0.79, s, u, s + 1.9, 0.19);
    }
  }

  // Facing south the first branch turns left into parking, the second
  // turns right at the six-bar crossing. Northbound also turns left (1212020872).
  const arrow = (u: number, station: number, heading: 1 | -1, turn: 1 | -1) => {
    const [px, pz] = lane(u, station);
    const yaw = station < bendStation ? frontCrossings[1].yaw : north.yaw;
    const pos = frame(px, pz, yaw + (heading < 0 ? Math.PI : 0));
    const p = (x: number, z: number) => pos(x, paintY, z);
    mesh.quad(p(-0.10, -2.08), p(-0.10, 0.56), p(0.10, 0.56), p(0.10, -2.08), white);
    mesh.triangle(p(-0.38, 0.55), p(0, 2.1), p(0.38, 0.55), white);
    const arm = (x: number, z: number) => p(turn * x, -0.93 + turn * z);
    mesh.quad(arm(0.09, -0.12), arm(0.09, 0.12), arm(0.48, 0.12), arm(0.48, -0.12), white);
    mesh.triangle(arm(0.46, 0.80), arm(0.99, 0), arm(0.46, -0.80), white);
  };
  arrow(-1.36, -7.67, -1, -1);
  arrow(-1.31, -17.98, -1, 1);
  arrow(1.34, 25.5, 1, -1);
}

// June 2026, Kakao 1212020884 / 0888 / 0892 / 0896. Each entry is
// one painted bay, in south-to-north order. The two curbs read oppositely.
// Stations are estimates relative to the existing crossings and taper.
const rotaryRows = [
  { edge: 2.84, inner: 1.36, start: 42.7, end: 64.05, words: ["우체국", "구역", "정차", "이집", "어린"] },
  { edge: -3.44, inner: -2.03, start: 52.9, end: 64.05, words: ["유", "치원", "정차", "구역"] },
];

export const rotaryCurbLetters: WorldLabel[] = rotaryRows.flatMap(({ edge, inner, start, end, words }) => {
  const sign = Math.sign(edge);
  const bay = (end - start) / words.length;
  const across = (edge + inner) / 2;
  return words.flatMap((word, i) => {
    const pitch = bay / Math.max(2, word.length);
    return Array.from(word, (text, j): WorldLabel => {
      const s = start + (i + 0.5) * bay - sign * (j - (word.length - 1) / 2) * pitch;
      return {
        text, center: upper(across, paintY + 0.013, s), onPavement: true,
        right: [sign * Math.cos(north.yaw), -sign * Math.sin(north.yaw)],
        width: 0.93, height: pitch * 0.79, color: "#efba36",
      };
    });
  });
});

function drawRotaryApproach(mesh: WorldMesh) {
  const outline = [[2.99, 38.18], [2.99, 58.93], [3.33, 65.93], [2.98, 68],
    [-3.72, 68.25], [-3.65, 64.2], [-3.65, 52.9], [-2.8, 50.1], [-2.8, 38.18]];
  mesh.withPaving(pavingAlong("asphalt", north), () => mesh.floor(outline.map(([u, s]) => {
    const [x, z] = lane(u, s);
    return { x, z };
  }), 0.031, asphalt));
  const mark = (u: number, a: number, v: number, b: number) =>
    drawParkingLine(mesh, lane(u, a), lane(v, b), paintY, yellow, 0.13);
  for (const { edge, inner, start, end, words } of rotaryRows) {
    if (edge > 0) mark(edge, 39.7, inner, start);
    mark(edge, edge > 0 ? 39.7 : start, edge, end + 2.8);
    mark(inner, start, inner, end);
    mark(inner, end, edge, end + 2.8);
    for (let i = 0; i <= words.length; i++) {
      const s = start + i * (end - start) / words.length;
      mark(edge, s, inner, s);
    }
  }
}

function drawLanePosts(mesh: WorldMesh) {
  for (const post of scienceThreeLanePosts) {
    mesh.batch("solid", post);
    const p = (h: number): Vertex => [post.x, paintY + h, post.z];
    mesh.column(p(0), p(0.045), post.radius, 0.072, 0x99492a, 6, false);
    mesh.column(p(0.045), p(0.245), 0.058, 0.044, 0xb65b32, 6, false);
    mesh.column(p(0.245), p(0.305), 0.044, 0.044, 0xe6e0c9, 6, false);
    mesh.column(p(0.305), p(0.39), 0.044, 0.043, 0xc56632, 6);
  }
}

function point(u: number, v: number) {
  const [px, , pz] = at(u, 0, v);
  return { x: px, z: pz };
}

function rectangle(l: number, r: number, from: number, to: number) {
  return [point(l, from), point(l, to), point(r, to), point(r, from)];
}

// The six-bar crossing meets a pale block landing. Its raised grass edge
// turns to meet the parking wall (1212020855/0859), clear of the driveway.
const south = frontCrossings[1], crossing = frame(south.x, south.z, south.yaw);
function verge(u: number, v: number) {
  const [x, , z] = crossing(u, 0, v);
  return { x, z };
}
const kerb = [verge(4.55, -1.51), verge(4.55, 2.74), verge(4.66, 3.35), verge(4.99, 3.88),
  verge(5.53, 4.27), verge(6.18, 4.52), point(half, mouth + 2.5)];
const landing = [verge(2.74, -1.51), ...kerb, verge(2.74, 4.12)];
const turf = [...kerb, verge(8.25, 4.67), verge(8.25, -1.51)];
export function scienceThreeParkingHeight(x: number, z: number) {
  if (insideRing(x, z, landing)) return 0.06;
  if (insideRing(x, z, turf)) return 0.19;
}

function drawSouthLanding(mesh: WorldMesh) {
  mesh.withPaving(pavingAlong("slab", landing[0], kerb[0]), () => mesh.floor(landing, 0.06, 0xd2cfc0));
  mesh.floor(turf, 0.19, 0x93ab60);
  const border = [verge(4.74, -1.51), verge(4.74, 2.74), verge(4.84, 3.27), verge(5.13, 3.73),
    verge(5.62, 4.10), verge(6.24, 4.33), point(half + 0.19, mouth + 2.5)];
  for (let i = 1; i < kerb.length; i++) {
    const a = kerb[i - 1], b = kerb[i];
    mesh.floor([a, b, border[i], border[i - 1]], 0.195, 0xd5d3c7);
    mesh.quad([a.x, 0.04, a.z], [a.x, 0.195, a.z], [b.x, 0.195, b.z], [b.x, 0.04, b.z], 0x989b94);
  }
}

export const scienceThreeParkingFootprints = [
  { points: rectangle(-half - 0.38, -half, mouth, end) },
  { points: rectangle(half, half + 0.38, mouth + 2.5, end) },
  { points: rectangle(-0.88, half + 0.34, end - 0.18, end + 0.27) },
  { points: rectangle(reader.u - 0.22, reader.u + 0.22, reader.v - 0.24, reader.v + 0.24) },
];

export function drawScienceThreeParking(mesh: WorldMesh) {
  mesh.batch("ground", { x, z });
  for (const crossing of frontCrossings) {
    const { x, z, yaw, bars, gap, length } = crossing;
    const cross = frame(x, z, yaw), paint = 0xeae7dd;
    const stripe = (l: number, r: number, from: number, to: number) =>
      mesh.quad(cross(l, 0.053, from), cross(l, 0.053, to), cross(r, 0.053, to), cross(r, 0.053, from), paint);
    for (let i = 0; i < bars; i++) {
      const u = (i - (bars - 1) / 2) * gap;
      stripe(u - 0.22, u + 0.22, -length / 2, length / 2);
    }
    if (bars === 5) {
      stripe(0.10, 2.66, -3.86, -3.59);
      stripe(-2.66, -0.10, 3.59, 3.86);
      for (const u of [-1.84, -0.75, 0.75, 1.84]) {
        const side = Math.sign(u), tip = side * -1.37, base = side * -2.04;
        mesh.triangle(cross(u - side * 0.32, 0.053, base), cross(u, 0.053, tip),
          cross(u + side * 0.32, 0.053, base), paint);
      }
    }
  }
  mesh.withPaving(pavingAlong("asphalt", point(0, 0)), () =>
    mesh.floor([point(-3.52, 0), point(-half, mouth), point(-half, end),
      point(half, end), point(half, mouth), point(3.62, 0)], 0.035, asphalt));
  // The dark drainage grate is just past the flared mouth, before both walls.
  mesh.floor(rectangle(-half, half, mouth + 0.02, mouth + 0.28), 0.042, 0x4f5551);
  mesh.floor(rectangle(-half + 0.22, -0.75, end - 3.08, end - 2.83), 0.044, 0xddd9ca);
  drawFrontLane(mesh);
  drawSouthLanding(mesh);
  drawRotaryApproach(mesh);
  drawLanePosts(mesh);
  mesh.batch("solid", { x, z });
  const stone = 0xa19f93;
  for (const [side, from, height] of [[-1, mouth, 0.72], [1, mouth + 2.5, 0.40]]) {
    const inside = side * half, outside = side * (half + 0.38);
    mesh.box(at, (inside + outside) / 2, 0, (from + end) / 2, 0.38, height, end - from, stone);
    for (const level of [0.14, 0.31, 0.50]) {
      if (level >= height) continue;
      const u = inside - side * 0.005;
      mesh.quad(at(u, level, from), at(u, level, end), at(u, level + 0.018, end), at(u, level + 0.018, from), 0x888b83);
    }
    const l = Math.min(inside, inside - side * 0.18), r = Math.max(inside, inside - side * 0.18);
    for (let i = 0, v = from; v < end - 0.2; v += 0.69, i++) {
      const to = Math.min(end, v + 0.69);
      const paint = i % 2 ? 0x444844 : 0xd1a940;
      mesh.quad(at(l, 0.11, v), at(l, 0.11, to), at(r, 0.11, to), at(r, 0.11, v), paint);
    }
  }
  mesh.box(at, 0.93, 0, end + 0.04, 3.62, 2.35, 0.44, 0xa8aaa2);
  mesh.box(at, reader.u, 0.035, reader.v, 0.54, 0.08, 1.10, 0xe3d69e);
  mesh.box(at, reader.u, 0.115, reader.v, 0.21, 0.91, 0.28, 0x333b3a);
}
