import { drawParkingLine } from "./parkingMarkings";
import { pavingAlong } from "./pavementFinish";
import { frame, type WorldMesh } from "./worldMesh";

// 1212020657, 0653, 0650, 0646 and reverse 0642. Two separate crossings
// on OSM 968368469 with a row of reflectors on the straight between them.
const at = frame(-39.9, 380.7, Math.atan2(127.4, 36.6));
const point = (u: number, station: number) => {
  const [x, , z] = at(u, 0, station);
  return { x, z };
};
const white = 0xf5f1e5, yellow = 0xf5bb36, paint = 0.069;
const store = 28.5, museum = 54, divider = 0.55;
const posts = [35.3, 37.7, 40.1, 42.5, 44.9, 47.3, 49.7];
export const museumLaneFootprints = posts.map(station => ({
  points: Array.from({ length: 6 }, (_, i) =>
    point(divider + Math.cos(i * Math.PI / 3) * 0.10, station + Math.sin(i * Math.PI / 3) * 0.10)),
}));

export function drawMuseumLane(mesh: WorldMesh) {
  mesh.batch("ground");
  // 1212020650/0646. The narrowest section is between the tactile turn
  // and the timber deck. Taper back out to the curved entrance walk.
  // The old asphalt overlay covered the yellow bars up to the bend.
  const kerb = [[-2.60, 32.2], [-1.04, 38], [-1.15, 43], [-1.45, 53.36], [-1.93, 74]];
  mesh.withPaving(pavingAlong("asphalt", point(0, 0)), () =>
    mesh.floor([point(-2.60, 24.6), ...kerb.map(([u, s]) => point(u, s)), point(2.8, 74),
      point(2.8, 57), point(2.50, 39.5), point(3.5, 31.5), point(3.5, 24.6)], 0.036, 0x777a77));
  const line = (u: number, s: number, v: number, t: number, width: number, color = white) => {
    const a = point(u, s), b = point(v, t);
    drawParkingLine(mesh, [a.x, a.z], [b.x, b.z], paint, color, width);
  };
  for (let i = 1; i < kerb.length; i++) {
    const [u, s] = kerb[i - 1], [v, t] = kerb[i];
    line(u + 0.15, s, v + 0.15, t, 0.10);
    line(u - 0.06, s, v - 0.06, t, 0.12, 0xb6b6ab);
  }
  line(2.32, 39.5, 2.5, 57, 0.10);
  line(2.5, 57, 2.5, 74, 0.10);
  // White hollow diamond on the opposite approach, east of the crossing.
  for (const edge of [-0.93, 0.19]) {
    line(-0.37, 62.3, edge, 64.0, 0.13);
    line(edge, 64.0, -0.37, 65.7, 0.13);
  }
  for (const [s, lo, hi] of [[store, -2.18, 3.12], [museum, -1.07, 2.26]]) {
    const count = s === store ? 7 : 6;
    for (let i = 0; i < count; i++) {
      const u = lo + (hi - lo) * i / (count - 1);
      line(u, s - 1.14, u, s + 1.14, 0.40);
    }
    line(divider, s - 2.6, hi + 0.15, s - 2.6, 0.28);
    const stop = s === store ? s + 4.24 : s + 2.6;
    line(lo - 0.15, stop, divider, stop, 0.28);
  }
  for (const [s, t] of [[store - 2.6, store - 1.26], [store + 1.26, museum - 1.26], [museum + 1.26, 72]])
    line(divider, s, divider, t, 0.145, yellow);
  for (const side of [-1, 1]) {
    const u = 1.56 + side * 0.62;
    line(1.56, 39.1, u, 40.8, 0.145);
    line(u, 40.8, 1.56, 42.5, 0.145);
  }
  for (const station of posts) {
    mesh.batch("solid", point(divider, station));
    const p = (h: number) => at(divider, h, station);
    mesh.column(p(0.036), p(0.086), 0.104, 0.083, 0x89462e, 6, false);
    mesh.column(p(0.086), p(0.39), 0.057, 0.049, 0xd36027, 6, false);
    mesh.column(p(0.39), p(0.476), 0.049, 0.048, 0xf5efdb, 6, false);
    mesh.column(p(0.476), p(0.54), 0.048, 0.047, 0xd9682c);
  }
}
