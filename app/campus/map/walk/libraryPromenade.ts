import { drawPlazaTree } from "./plazaGrove";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

// Same longitudinal axis as the 1483392082 lane. Dimensions fit the June
// 2026 panoramas 1212021730 / 1738 / 1742 / 1750, not a measured survey.
export const libraryRoadYaw = Math.atan2(-12.9, 37.2);
export const libraryRoadFrame = frame(-108.6, 471.2, libraryRoadYaw);
const at = libraryRoadFrame;
function point(u: number, v: number) {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}
const axis = -3.45;
const clockV = 36.25;
// 1212021738. One pole is at the nose of each planted strip beside
// the clock. The third visible pair of banners is at the fountain end.
// LA08 / TR30 show the first banner lower and to the west of the dial.
// Fit the shaft inside the existing 1.31 m median, not in the traffic lane.
const lamps = [7.8, 21.4, 34.45, 42.88, 60.45].map((v, i) => ({
  u: axis - (i === 2 ? 0.46 : 0), v, byClock: i === 2,
}));
// Low bowls at opposite kerb returns (LA07/08/09). Keep both landings clear.
const bowls = [[-10.21, 41.22], [3.58, 37.66]];
const benches = [29.9, 44.2, 46.6];
const swings = [[8.8, 13.1], [8.7, 22.6], [8.6, 31.1], [-14.4, 19.4], [-14.4, 32.4]];
const exhibits = [[12.9, 48.9, 1.33], [15.0, 53.1, 2.85], [13.1, 55.4, 1.21], [17.4, 59.7, 2.03]];
const trees = [[4.28, 20.5], [4.46, 26.6], [4.21, 33.6], [4.19, 44.8], [4.85, 50.6],
  [4.25, 56.1], [4.31, 61.4], [-19.1, 23.3], [-17.6, 50.4]];
function rectangle(u: number, v: number, w: number, d: number) {
  return { points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => point(u + w * x / 2, v + d * z / 2)) };
}
export const promenadeFootprints = [
  rectangle(axis, clockV, 1.19, 0.46),
  rectangle(axis, 18.03, 1.31, 33.66), rectangle(axis, 52.265, 1.31, 20.43),
  ...benches.map(v => rectangle(-14.4, v, 0.43, 2.08)),
  ...swings.map(([u, v]) => rectangle(u, v, 1.43, 2.46)),
  ...exhibits.map(([u, v]) => rectangle(u, v, 0.92, 1.04)),
];
export const promenadeTrunks = [
  ...bowls.map(([u, v]) => ({ ...point(u, v), radius: 0.48 })),
  ...lamps.map(({ u, v }) => ({ ...point(u, v), radius: 0.14 })),
  ...trees.map(([u, v]) => ({ ...point(u, v), radius: 0.22 })),
];
export const promenadeLabels: WorldLabel[] = [-1, 1].map(side => ({
  surface: "clockFace", text: "", color: "#f9faf2", width: 1.13, height: 1.13,
  center: at(axis, 4.34, clockV + side * 0.116),
  right: [-side * Math.cos(libraryRoadYaw), side * Math.sin(libraryRoadYaw)],
}));

function drawClock(mesh: WorldMesh) {
  const v = clockV, white = 0xe4e5db;
  for (const side of [-1, 1]) {
    const u = axis + side * 0.55;
    mesh.box(at, u, 0.032, v, 0.17, 0.45, 0.21, white);
    mesh.box(at, u, 0.46, v, 0.132, 4.52, 0.18, white);
    for (const y of [0.6, 3.56, 4.98]) mesh.box(at, u, y, v, 0.16, 0.11, 0.20, 0xafb9b8);
    mesh.column(at(u, 4.98, v), at(axis, 5.54, v), 0.085, 0.078, white, 5);
  }
  mesh.box(at, axis, 3.57, v, 1.11, 0.09, 0.14, white);
  const dial = (angle: number, depth: number) => at(axis + 0.55 * Math.cos(angle), 4.34 + 0.55 * Math.sin(angle), v + depth);
  for (let i = 0; i < 24; i++) {
    const a = Math.PI * i / 12, b = Math.PI * (i + 1) / 12;
    mesh.quad(dial(a, -0.11), dial(b, -0.11), dial(b, 0.11), dial(a, 0.11), 0x839499);
  }
  // The round crest is inside the white gable, below the apex.
  mesh.box(at, axis, 3.64, v, 1.10, 1.32, 0.17, white);
  for (const side of [-1, 1]) {
    const depth = v + 0.086 * side;
    mesh.triangle(at(axis - 0.52, 4.96, depth), at(axis, 5.49, depth), at(axis + 0.52, 4.96, depth), white);
    const badge = (i: number, radius: number, lift: number) => at(axis + radius * Math.cos(i * Math.PI / 6),
      5.12 + radius * Math.sin(i * Math.PI / 6), depth + side * lift);
    for (let i = 0; i < 12; i++) {
      mesh.quad(badge(i, 0.19, 0.014), badge(i, 0.145, 0.018),
        badge(i + 1, 0.145, 0.018), badge(i + 1, 0.19, 0.014), 0x596b6e);
      mesh.triangle(badge(i, 0.145, 0.018), badge(0, 0, 0.021), badge(i + 1, 0.145, 0.018), 0x879995);
    }
  }
}

function drawMedian(mesh: WorldMesh) {
  // Keep the whole crossing at v=39.4 open. Break the raised borders at
  // both landings, including the curb return on the library side.
  for (const [start, end] of [[1.2, 34.86], [42.05, 62.48]]) {
    const v = (start + end) / 2;
    mesh.box(at, axis, 0, v, 1.31, 0.145, end - start, 0xd3d0c2);
    mesh.box(at, axis, 0.144, v, 1.09, 0.034, end - start - 0.27, 0x78964c);
    mesh.withFinish("greenery", () => {
      // Two low rows with a darker channel between them.
      const count = Math.ceil((end - start - 0.28) / 0.72);
      const half = (end - start - 0.28) / (2 * count);
      for (let i = 0; i < count; i++) {
        const z = start + 0.14 + (i * 2 + 1) * half;
        const h = 0.34 + 0.052 * Math.sin(i * 3.77);
        const nextH = 0.34 + 0.052 * Math.sin((i + 1) * 3.77);
        for (const side of [-1, 1]) {
          const root = axis + 0.31 * side;
          const blade = (dx: number, dy: number, dz: number) => at(root + dx * side, dy, z + dz);
          mesh.quad(blade(0.23, 0.168, -half), blade(0.12, h, -half),
            blade(0.12, nextH, half), blade(0.23, 0.168, half), 0x638739);
          mesh.quad(blade(0.12, h, -half), blade(-0.14, h - 0.03, -half),
            blade(-0.14, nextH - 0.03, half), blade(0.12, nextH, half), i % 3 ? 0x829f3a : 0x89af45);
        }
      }
    });
  }
  drawClock(mesh);
  for (const { u: pole, v, byClock } of lamps) {
    mesh.column(at(pole, 0.18, v), at(pole, 7.46, v), 0.118, 0.07, 0x748185, 7);
    mesh.column(at(pole, 4.98, v), at(pole, 6.18, v), 0.098, 0.091, 0x314c6b, 7, false);
    for (const side of [-1, 1]) {
      // Open curved arms carry two recessed lamps on each side.
      const arm = (x: number, z: number) => at(pole + x * side, 6.84 + 0.17 * x * x, v + z);
      for (const z of [-0.23, 0.23]) {
        mesh.column(arm(0, z), arm(0.84, z), 0.041, 0.041, 0x839496, 4, false);
        mesh.column(arm(0.84, z), arm(1.65, z), 0.041, 0.041, 0x839496, 4, false);
      }
      for (const x of [0.13, 0.88, 1.5]) {
        const width = x < 0.2 ? 0.20 : 0.27;
        mesh.quad(arm(x - width / 2, -0.24), arm(x - width / 2, 0.24),
          arm(x + width / 2, 0.24), arm(x + width / 2, -0.24), x < 0.2 ? 0x87948e : 0xd6d4bf);
      }
      // Paired hanging cloth visible in June, without assuming the event copy.
      const a = pole + side * 0.13, b = pole + side * (byClock ? 0.73 : 0.86);
      const cloth: typeof at = (x, y, z) => at(x, byClock ? 1.94 + (y - 2.29) * 0.66 : y, z);
      mesh.box(cloth, (a + b) / 2, 4.19, v, byClock ? 0.78 : 0.92, 0.042, 0.05, 0x8f9896);
      mesh.quad(cloth(a, 4.19, v), cloth(b, 4.19, v), cloth(b, 2.29, v + 0.1), cloth(a, 2.33, v),
        side > 0 ? 0x37669d : 0xe0ecdf);
      mesh.quad(cloth(a, 2.35, v), cloth(b, 2.72, v + 0.09), cloth(b, 2.29, v + 0.1), cloth(a, 2.33, v),
        side > 0 ? 0x638fbc : 0x80c2ad);
      for (const [y, width] of [[3.91, 0.22], [3.66, 0.45], [3.52, 0.36], [3.22, 0.43]]) {
        const u = (a + b) / 2;
        mesh.quad(cloth(u - width / 2, y, v - 0.013), cloth(u - width / 2, y + 0.056, v - 0.013),
          cloth(u + width / 2, y + 0.056, v - 0.013), cloth(u + width / 2, y, v - 0.013),
          side > 0 ? 0xb9cbe0 : 0x627883);
      }
    }
  }
}

function drawSwing(mesh: WorldMesh, u: number, v: number) {
  const side = Math.sign(u);
  const seat = (x: number, y: number, z: number) => at(u + x * side, y, v + z);
  for (const z of [-1.13, 1.13]) {
    for (const x of [-0.68, 0.68]) {
      mesh.column(seat(x, 0.08, z), seat(0, 2.34, z), 0.067, 0.06, 0x684630, 5);
      mesh.column(seat(x * 0.41, 0.63, z * 0.84), seat(0, 2.27, z * 0.84), 0.019, 0.017, 0x4d504c, 4, false);
    }
  }
  for (const x of [-0.68, 0.68]) {
    mesh.quad(seat(0, 2.45, -1.41), seat(0, 2.45, 1.41), seat(x, 2.2, 1.41), seat(x, 2.2, -1.41), 0x745036);
  }
  mesh.box(seat, 0, 2.23, 0, 0.16, 0.13, 2.6, 0x614330);
  for (let i = 0; i < 4; i++) {
    mesh.box(seat, 0.29 + 0.026 * i, 0.64 + i * 0.128, 0, 0.067, 0.109, 2.03, 0x95613b);
    mesh.box(seat, -0.22 + 0.14 * i, 0.548, 0, 0.132, 0.071, 2.03, 0xa47849);
  }
}

function drawCrossingSeats(mesh: WorldMesh) {
  // The plain two-seat run is north of the crossing. The covered swing
  // and single bench are together on the south bank (1212021738, 280°).
  for (const v of benches) {
    mesh.box(at, -14.4, 0.49, v, 0.43, 0.07, 2.08, 0xad8056);
    for (const dz of [-0.72, 0.72]) mesh.box(at, -14.4, 0.10, v + dz, 0.32, 0.39, 0.077, 0x4b4136);
  }
  for (const [u, v] of bowls) {
    mesh.column(at(u, 0.04, v), at(u, 0.46, v), 0.31, 0.51, 0x383d37, 10);
    mesh.column(at(u, 0.45, v), at(u, 0.54, v), 0.46, 0.37, 0x777e35, 9);
    for (const offset of [-0.21, 0, 0.21]) {
      mesh.column(at(u + offset, 0.53, v), at(u + offset, 0.61, v), 0.09, 0.07, 0xd6b451, 5);
    }
  }
}

function drawGardens(mesh: WorldMesh) {
  // Extend the existing nose towards the library and restart beyond the landing.
  for (const [start, end] of [[17.5, 36.15], [42.9, 63.2]]) {
    mesh.box(at, 4.27, 0.01, (start + end) / 2, 2.93, 0.105, end - start, 0x859b56);
    mesh.box(at, 2.9, 0.01, (start + end) / 2, 0.2, 0.145, end - start, 0xc9c7b7);
    for (let z = start + 0.58; z < end - 0.44; z += 1.12) {
      const u = 4.61 + Math.sin(z) * 0.33;
      mesh.column(at(u, 0.11, z), at(u, 0.35 + 0.14 * Math.cos(z * 0.7), z), 0.71, 0.54, 0x607e3c, 6);
    }
  }
  // Shallow bank on each side of the Centennial entrance, open towards the stairs.
  for (const v of [25.8, 50.5]) {
    const a = v - 8.7, b = v + 8.7;
    mesh.quad(at(-13.2, 0.07, a), at(-13.2, 0.07, b), at(-21.3, 0.82, b), at(-21.3, 0.82, a), 0x8da853);
    mesh.quad(at(-21.3, 0.82, a), at(-21.3, 0.82, b), at(-21.3, 0, b), at(-21.3, 0, a), 0x81974e);
    for (const z of [a, b]) mesh.triangle(at(-21.3, 0, z), at(-21.3, 0.82, z), at(-13.2, 0.07, z), 0x728744);
    // Yellow centre inside the oval hedge on the inclined beds.
    const flower = (angle: number) => {
      const u = -17.64 + 1.47 * Math.cos(angle);
      return at(u, 0.51 + (-13.2 - u) * 0.093, v + 3.08 * Math.sin(angle));
    };
    for (let i = 0; i < 19; i++) {
      const angle = i * Math.PI * 2 / 19, u = -17.64 + 1.74 * Math.cos(angle);
      const z = v + 3.6 * Math.sin(angle), rise = (-13.2 - u) * 0.093;
      mesh.column(at(u, rise, z), at(u, rise + 0.54, z), 0.75, 0.63, 0x688832, 6);
      mesh.triangle(at(-17.64, 0.93, v), flower(angle), flower(angle + 2 * Math.PI / 19), 0xb4af33);
    }
  }
  drawCrossingSeats(mesh);
  for (const [u, v] of swings) drawSwing(mesh, u, v);
  for (const [i, [u, v, h]] of exhibits.entries()) {
    mesh.box(at, u, 0.05, v, 0.92, 0.21, 1.04, 0x938977);
    const light = i % 2;
    mesh.column(at(u, 0.24, v), at(u - 0.12, h * 0.7, v + 0.06), 0.4,
      light ? 0.31 : 0.63, light ? 0xd8d1bf : 0x926149, light ? 7 : 5);
    mesh.column(at(u - 0.12, h * 0.7, v + 0.06), at(u + 0.06, h, v - 0.13),
      light ? 0.31 : 0.63, 0.21, light ? 0xe1ddcb : 0xad805d, light ? 7 : 5);
    mesh.box(at, u - 0.44, 0.23, v, 0.06, 0.33, 0.32, 0x545550);
  }
}

export function drawLibraryPromenade(mesh: WorldMesh) {
  mesh.batch("solid");
  drawMedian(mesh);
  drawGardens(mesh);
  for (const [i, [u, v]] of trees.entries()) {
    drawPlazaTree(mesh, { ...point(u, v), height: u < 0 ? 10.8 : 7.37 + (i % 3) * 0.91, yaw: i * 2.6,
      lean: i % 2 ? 0.61 : 0.98, color: i % 2 ? 0x486c35 : 0x446e42, pine: false }, true);
  }
}
