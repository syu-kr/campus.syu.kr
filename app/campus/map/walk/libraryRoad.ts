import type { WorldPoint } from "./campusWorld";
import { drawParkingLine } from "./parkingMarkings";
import { pavedApron } from "./pavedWalk";
import { pavingAlong } from "./pavementFinish";
import { drawPlazaTree } from "./plazaGrove";
import { drawLibraryPromenade, libraryRoadFrame as north, libraryRoadYaw as yaw } from "./libraryPromenade";
import { slowSign } from "./slowSign";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

type Pair = readonly [number, number];
function plan(at: Frame, u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

// Local +z follows the northbound carriageway. All offsets are photo fits.
// Kakao 1212021712/1718 and 1726/1730 distinguish two paint panels.
const approach = frame(-122.06, 447, Math.atan2(31.9, 57.1));
const fork = frame(-133, 530.45, Math.atan2(-3.9, 11)); // same datum as the fountain hatching
const yellow = 0xe8b54d, asphalt = 0x707574;
const speedPole = { ...plan(north, 3.27, 36.31), radius: 0.075 };
const limit = slowSign(speedPole, yaw);
const blueBoards = [plan(fork, 7.12, 3.75), plan(fork, 8.42, 4.29)];
const boardYaw = -0.1;
const parking = frame(blueBoards[1].x, blueBoards[1].z, boardYaw);

export const libraryRoadLabels: WorldLabel[] = [
  ...limit.labels,
  { text: "P", center: parking(0, 1.96, -0.058), groundAnchor: blueBoards[1],
    right: [Math.cos(boardYaw), -Math.sin(boardYaw)], width: 0.29, height: 0.35, color: "#ffffff" },
];
export const libraryRoadPosts = [speedPole, ...blueBoards.map(p => ({ ...p, radius: 0.055 }))];

// Round nose beyond the last plaza bollard, then a planting strip along the
// side road. Keep the library zebra landing and the existing slab walk free.
const outline: Pair[] = [
  [2.8, 17.5], [2.8, 2.42], [2.88, 1.88], [3.13, 1.4], [3.52, 1.06], [4.02, 0.86],
  [4.65, 0.8], [5.35, 0.88], [6.23, 1.14], [6.76, 1.55], [7.07, 2.12], [7.15, 2.8],
  [6.68, 11.2], [5.65, 17.5],
];
const points = outline.map(([u, v]) => plan(north, u, v));
export const libraryIsland = { points };

function stripes(mesh: WorldMesh, at: Frame, left: number, right: number, station: number) {
  // Clip the sloping ends to both kerbs. The paint does not imply a measured rise.
  const edge = (x: number, z: number) => at(Math.max(left, Math.min(right, x)), 0.063, station + z);
  mesh.quad(edge(left, -1), edge(left, 1), edge(right, 1), edge(right, -1), 0xf4f1df);
  for (let x = left - 1.14; x < right; x += 1.14) {
    mesh.quad(edge(x, -1), edge(x + 0.85, 1), edge(x + 1.42, 1), edge(x + 0.57, -1), 0xebbd47);
  }
}

function kerb(mesh: WorldMesh, at: Frame, path: readonly Pair[]) {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1], [c, d] = path[i];
    const k = 0.16 / Math.hypot(c - a, d - b);
    const dx = (b - d) * k, dz = (c - a) * k;
    const p = at(a, 0.15, b), q = at(c, 0.15, d);
    mesh.quad(at(a, 0.02, b), p, q, at(c, 0.02, d), 0x989b91);
    mesh.quad(p, at(a + dx, 0.15, b + dz), at(c + dx, 0.15, d + dz), q, 0xd6d4c6);
  }
}

// The three road ribbons meet under one continuous asphalt patch.
const libraryBend = pavedApron([[-116.15, 464], [-113.5, 461], [-109.6, 461.55], [-99.8, 467.2],
  [-94.4, 473.5], [-97.58, 480.45], [-100.65, 488.1], [-110.65, 484.28], [-106.8, 476.3], [-110.8, 471.5], [-117.9, 469.2]]
  .map(([x, z]) => ({ x, z })), 0.054);

// The fill extends under the library road. Meet the flat lanes before
// their painted panels, retaining the separate branch east of the kerb.
const panelStation = 4.12, eastKerb = 2.76;
const laneStart = plan(north, eastKerb, panelStation - 1);
export function libraryBendHeight(x: number, z: number) {
  const h = libraryBend.heightAt(x, z);
  if (!h) return 0;
  const dx = x - laneStart.x, dz = z - laneStart.z;
  const across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const along = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const distance = Math.max(across, -along);
  // Projected float32 paint vertices can land a few micrometres outside the edge.
  return distance < 0.0001 ? 0 : Math.min(h, libraryBend.height * distance / 0.75);
}

function drawBend(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", points[0]), () => {
    // Cover the cut ends of the three ribbons *before* painting the crossing.
    mesh.floor(libraryBend.points, libraryBend.height, asphalt);
  });
  // Tangent to the existing Solomon centreline. Turn towards the median
  // just before the white bars, leaving the eastern service road unlined.
  const bend: Pair[] = [[-117.70, 454.8], [-115.81, 458.18], [-114.31, 460.91],
    [-113.25, 462.98], [-112.58, 464.55], [-112.29, 465.66], [-112.28, 466.55], [-112.43, 467.23]];
  for (let i = 1; i < bend.length; i++) drawParkingLine(mesh, bend[i - 1], bend[i], 0.059, yellow, 0.14);
  stripes(mesh, approach, -2.78, 2.35, 0);
  // 1212021738 facing 155° also shows the return-lane panel. Stop at
  // both sides of the median instead of painting continuously across it.
  stripes(mesh, north, -2.33, eastKerb, panelStation);
  stripes(mesh, north, -9.18, -4.43, panelStation);
  mesh.batch("solid", points[0]);
  mesh.floor(points, 0.126, 0x809657);
  kerb(mesh, north, [...outline, outline[0]]);
  for (let i = 0; i < 13; i++) {
    const p = 2.18 + 1.15 * i;
    mesh.column(north(3.66, 0.12, p), north(3.66, 0.42 + 0.08 * Math.sin(p), p),
      0.69, 0.52, i % 3 ? 0x63803d : 0x789449, 7);
  }
  for (const [index, v] of [2.64, 8.62, 14.9].entries()) {
    drawPlazaTree(mesh, { ...plan(north, 4.55, v), height: index ? 7.82 : 9.19,
      lean: index === 1 ? 0.46 : 0.8, yaw: 2.98 + index, color: index ? 0x506c3f : 0x41633f, pine: false }, true);
  }
}

// 1212021750: the yellow edge bends away from the striped panel and opens
// onto the existing apron. The view does not resolve the far parking layout.
function drawParkingMouth(mesh: WorldMesh) {
  const lip: Pair[] = [[6.14, 2.6], [6.19, 3.1], [6.33, 3.59], [6.6, 4.06], [7, 4.48],
    [7.49, 4.82], [8.07, 5.02], [8.7, 5.1], [15.55, 5.1]];
  const patch: Pair[] = [[5.58, 2.6], ...lip, [15.55, 11.65], [10.4, 10.2], [5.58, 8.9]];
  mesh.batch("ground", blueBoards[0]);
  mesh.withPaving(pavingAlong("asphalt", blueBoards[0]), () =>
    mesh.floor(patch.map(([x, z]) => plan(fork, x, z)), 0.034, 0x838482));
  const paint = ([x, z]: Pair): Pair => {
    const p = plan(fork, x - 0.055, z + 0.055);
    return [p.x, p.z];
  };
  for (let i = 1; i < lip.length - 1; i++) drawParkingLine(mesh, paint(lip[i - 1]), paint(lip[i]), 0.042, yellow, 0.16);
  mesh.batch("solid", blueBoards[0]);
  kerb(mesh, fork, lip.slice().reverse());
  for (const [i, p] of blueBoards.entries()) {
    const at = frame(p.x, p.z, boardYaw);
    mesh.column(at(0, 0.01, 0), at(0, 1.96, 0), 0.045, 0.038, 0x858d8b);
    mesh.box(at, 0, 1.63, 0, 0.81, 0.66, 0.086, 0xe6eae5);
    mesh.box(at, 0, 1.65, -0.044, 0.77, 0.62, 0.012, i ? 0x13549d : 0x2871b3);
    // Indicate the rows on the other board without inventing destination text.
    if (!i) for (const y of [1.82, 1.96, 2.10]) {
      mesh.quad(at(-0.25, y, -0.053), at(-0.25, y + 0.034, -0.053),
        at(0.21, y + 0.034, -0.053), at(0.21, y, -0.053), 0xb4d3e8);
    }
  }
}

export function drawLibraryRoad(mesh: WorldMesh) {
  drawBend(mesh);
  // LA08 / TR30 show asphalt right up to both edges of the narrow median
  // and under the clock. Keep it below the existing zebra base (y = 0.029).
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", plan(north, -3.45, 36.25)), () => {
    mesh.quad(north(-4.77, 0.026, 1.2), north(-4.77, 0.026, 62.48),
      north(-2.24, 0.026, 62.48), north(-2.24, 0.026, 1.2), asphalt);
  });
  mesh.batch("solid", speedPole);
  mesh.column([speedPole.x, 0.025, speedPole.z], [speedPole.x, 0.208, speedPole.z], 0.15, 0.12, 0x8f9188);
  limit.draw(mesh);
  drawParkingMouth(mesh);
  drawLibraryPromenade(mesh);
}
