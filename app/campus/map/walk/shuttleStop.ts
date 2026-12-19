import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

// June 2026 Kakao road views 1212021346, 1212021806 and 1212021351 show the five
// front posts and two ends. February 2026 Naver winter imagery reveals the garden steps.
// Dimensions and bearings are photo estimates.
const center = { x: -187.25, z: 568.60 };
const yaw = -2.10;
const at = frame(center.x, center.z, yaw); // local +x runs toward Byeollae, +z under the roof
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const right: [number, number] = [cos, -sin];
const bayWidth = 3.15;
const frontRow = [-2, -1, 0, 1, 2].map(index => index * bayWidth);
const back = 4.1;
const eave = 2.40;
const queueRows = [
  { start: -4.75, end: 5.1, z: 0.24 }, { start: -5.52, end: 4.98, z: 1.46 },
  { start: -4.75, end: 5.1, z: 2.70 }, { start: -5.52, end: 4.98, z: 3.90 },
];
const villageSign = { x: -14.8, z: 1.15 };
const northWalk = { start: 6.6, bend: 8.9, end: 30.3, width: 2.80, height: 0.135 };
const hedge = [[7.85, 3.51, 0.72], [8.9, 3.18, 0.85], [12.1, 3.25, 0.99],
  [17.4, 3.22, 0.96], [22.5, 3.30, 1.08], [27.4, 3.46, 0.91]];
// Winter view toward the garden. The landing bends to the right under the
// trees, with a second flight beyond it. The upper destination is obscured.
const gardenWidth = 3.37;
// Distance under the trees, elevation, offset of the path toward the shelter.
const gardenProfile = [
  [1.46, 0.046, 0], [1.84, 0.18, 0], [2.30, 0.32, 0], [2.75, 0.46, 0], [3.18, 0.60, 0],
  [4.35, 0.74, 0], [4.85, 0.88, 0], [5.30, 1.02, 0], [5.80, 1.16, 0],
  [7.60, 1.16, 0], [8.35, 1.30, 0.08], [8.82, 1.44, 0.17], [9.29, 1.58, 0.29],
  [9.76, 1.72, 0.47], [10.23, 1.86, 0.69], [10.70, 2.00, 0.91], [12.25, 2.00, 1.20],
].map(([z, y, offset]) => ({ z, y, left: -12.15 + offset }));
const gardenTop = gardenProfile[gardenProfile.length - 1], gardenBankRun = 5.7;
const bollards = [{ x: -13.0, z: 0.74 }, { x: -12.50, z: -0.03 }];
// The planted bank is visible behind the queue as well as beside the notice case.
const planting = [
  { x: -6.4, z: 7.4, radius: 1.55, height: 1.17, color: 0x607646 },
  { x: -4.0, z: 7.9, radius: 1.75, height: 1.52, color: 0x577247 },
  { x: -1.8, z: 7.2, radius: 1.57, height: 1.18, color: 0x6c854b },
  { x: 0.7, z: 8.0, radius: 2.06, height: 1.52, color: 0x506b44 },
  { x: 3.3, z: 7.3, radius: 1.72, height: 1.24, color: 0x627e46 },
  { x: 5.9, z: 8.2, radius: 1.84, height: 1.49, color: 0x6a854a },
  { x: 8.5, z: 5.2, radius: 1.64, height: 1.85, color: 0x637f4c },
  { x: 11.1, z: 5.4, radius: 1.88, height: 1.62, color: 0x74904f },
  { x: 14.3, z: 4.3, radius: 1.65, height: 1.18, color: 0x73934b },
  { x: 18.4, z: 4.0, radius: 1.54, height: 1.02, color: 0x87a252 },
];

function point(x: number, z: number): WorldPoint {
  const [east, , north] = at(x, 0, z);
  return { x: east, z: north };
}

function rectangle(x0: number, z0: number, x1: number, z1: number) {
  return [point(x0, z0), point(x0, z1), point(x1, z1), point(x1, z0)];
}

export const shuttleFootprints = [
  // The high sides of the second flight are planted earth. Keep the
  // camera out of the bank while leaving the lower apron open on both sides.
  ...[-1, 1].map(side => {
    const edge = side < 0 ? 0 : gardenWidth;
    const bank = gardenProfile.filter(p => p.z >= 9.76);
    return { points: [
      ...bank.map(p => point(p.left + edge, p.z)),
      point(gardenTop.left + edge, gardenTop.z + gardenBankRun * 0.77),
      ...bank.reverse().map(p => point(p.left + edge + side * 2.3, p.z)),
    ] };
  }),
  ...queueRows.map(row => ({ points: rectangle(row.start, row.z - 0.023, row.end, row.z + 0.023) })),
  { points: rectangle(6.24, 1.06, 6.36, 3.94) }, // north end notice case
  { points: [
    ...hedge.map(([x, z]) => point(x, northWalkFront(x) + z)),
    ...[...hedge].reverse().map(([x, z]) => point(x, northWalkFront(x) + z + 1.08)),
  ] },
  ...bollards.map(({ x, z }) => ({ points: rectangle(x - 0.06, z - 0.06, x + 0.06, z + 0.06) })),
  { points: rectangle(villageSign.x - 0.30, villageSign.z - 0.26, villageSign.x + 0.30, villageSign.z + 0.26) },
];

export const shuttlePosts = frontRow.flatMap(x => [0, back].map(z => ({ ...point(x, z), radius: 0.065 })));

// The road views show shade directly behind the shelter. Individual trunks are approximate.
export const shuttleShadeTrees = [
  { ...point(-7.55, 7.0), height: 11.4, radius: 0.28, pine: false },
  { ...point(-4.4, 8.1), height: 13.0, radius: 0.33, pine: false },
  { ...point(0.8, 7.3), height: 12.4, radius: 0.31, pine: false },
  { ...point(4.9, 9.3), height: 10.4, radius: 0.25, pine: false },
  { ...point(10.5, 6.9), height: 10.7, radius: 0.25, pine: false },
];
export const shuttleShrubs = planting.map(shrub => ({ ...point(shrub.x, shrub.z), radius: shrub.radius * 0.58 }));

function label(text: string, x: number, y: number, z: number, width: number, height: number): WorldLabel {
  return { text, center: at(x, y, z), right, width, height, color: "#fffdf4" };
}

export const shuttleLabels = [
  label("화랑대역", -5.75, 2.25, -0.099, 0.63, 0.13),
  label("석계역", -5.75, 2.07, -0.099, 0.51, 0.13),
  label("별내역", 5.20, 2.16, -0.099, 0.58, 0.16),
  label("2-2", villageSign.x, 0.83, villageSign.z - 0.148, 0.38, 0.20),
  label("마을버스", villageSign.x, 0.57, villageSign.z - 0.173, 0.41, 0.11),
];

function northWalkFront(x: number) {
  if (x <= northWalk.bend) return -0.28 - 0.60 * ((x - northWalk.start) / (northWalk.bend - northWalk.start));
  return -0.88 - 0.39 * (x - northWalk.bend);
}

function northWalkHeight(x: number) {
  const t = Math.min(1, (x - northWalk.start) / (northWalk.bend - northWalk.start));
  return 0.051 + (northWalk.height - 0.051) * t;
}

export function shuttleStopHeight(x: number, z: number) {
  const dx = x - center.x, dz = z - center.z;
  const along = dx * cos - dz * sin, across = dx * sin + dz * cos;
  const front = northWalkFront(along);
  if (along >= northWalk.start && along <= northWalk.end && across >= front && across <= front + northWalk.width) {
    return northWalkHeight(along);
  }
  if (across >= gardenTop.z && across <= gardenTop.z + gardenBankRun &&
      along >= gardenTop.left && along <= gardenTop.left + gardenWidth) {
    return gardenTop.y * (1 - (across - gardenTop.z) / gardenBankRun);
  }
  if (across >= gardenProfile[0].z && across < gardenTop.z) {
    for (let i = 1; i < gardenProfile.length; i++) {
      const a = gardenProfile[i - 1], b = gardenProfile[i];
      if (across >= b.z) continue;
      const left = a.left + (b.left - a.left) * (across - a.z) / (b.z - a.z);
      return along >= left && along <= left + gardenWidth ? a.y : undefined;
    }
  }
}

function surface(mesh: WorldMesh, x0: number, z0: number, x1: number, z1: number, y: number, color: number) {
  mesh.quad(at(x0, y, z0), at(x0, y, z1), at(x1, y, z1), at(x1, y, z0), color);
}

function northSidewalk(mesh: WorldMesh) {
  const { start, bend, end, width, height } = northWalk;
  for (const [a, b] of [[start, bend], [bend, end]]) {
    const frontA = northWalkFront(a), frontB = northWalkFront(b);
    const hA = northWalkHeight(a), hB = northWalkHeight(b);
    const kerbWidth = 0.15;
    mesh.withPaving(pavingAlong("brick", point(a, frontA + kerbWidth), point(b, frontB + kerbWidth)), () =>
      mesh.quad(at(a, hA, frontA + kerbWidth), at(a, hA, frontA + width),
        at(b, hB, frontB + width), at(b, hB, frontB + kerbWidth), 0x9ba59a));
    mesh.withPaving(pavingAlong("slab", point(a, frontA), point(b, frontB)), () =>
      mesh.quad(at(a, hA, frontA), at(a, hA, frontA + kerbWidth), at(b, hB, frontB + kerbWidth), at(b, hB, frontB), 0xc8cec3));
    mesh.quad(at(a, 0.046, frontA), at(a, hA, frontA), at(b, hB, frontB), at(b, 0.046, frontB), 0x737d79);
    const tactileEnd = b === end ? end - 0.48 : b;
    const tactileFront = northWalkFront(tactileEnd);
    mesh.withPaving(pavingAlong("tactileBars", point(a, frontA + 0.87), point(b, frontB + 0.87)), () =>
      mesh.quad(at(a, hA + 0.005, frontA + 0.87), at(a, hA + 0.005, frontA + 1.15),
        at(tactileEnd, hB + 0.005, tactileFront + 1.15), at(tactileEnd, hB + 0.005, tactileFront + 0.87), 0xc8a557));
  }
  const tail = northWalkFront(end);
  mesh.quad(at(end, 0.046, tail), at(end, height, tail), at(end, height, tail + width), at(end, 0.046, tail + width), 0x737d79);
}

function gardenSteps(mesh: WorldMesh) {
  for (let i = 1; i < gardenProfile.length; i++) {
    const a = gardenProfile[i - 1], b = gardenProfile[i];
    mesh.quad(at(a.left, a.y, a.z), at(b.left, a.y, b.z),
      at(b.left + gardenWidth, a.y, b.z), at(a.left + gardenWidth, a.y, a.z),
      b.z - a.z > 0.6 ? 0x8c8a7d : 0x838780);
    if (b.y > a.y) mesh.quad(at(b.left, a.y, b.z), at(b.left, b.y, b.z),
      at(b.left + gardenWidth, b.y, b.z), at(b.left + gardenWidth, a.y, b.z), 0x626a63);
    for (const side of [0, gardenWidth]) {
      mesh.quad(at(a.left + side, 0, a.z), at(a.left + side, a.y, a.z),
        at(b.left + side, a.y, b.z), at(b.left + side, 0, b.z), 0x77796b);
    }
  }
}

function gardenBank(mesh: WorldMesh) {
  const { left, y, z } = gardenTop;
  const end = z + gardenBankRun;
  mesh.quad(at(left, y, z), at(left, 0, end), at(left + gardenWidth, 0, end),
    at(left + gardenWidth, y, z), 0x788655);
  for (const side of [-1, 1]) {
    const edge = side < 0 ? 0 : gardenWidth;
    for (const [i, j] of [[2, 5], [5, 9], [9, 13], [13, gardenProfile.length - 1]]) {
      const a = gardenProfile[i], b = gardenProfile[j];
      const x = a.left + edge, nx = b.left + edge;
      mesh.quad(at(x, a.y - 0.19, a.z), at(nx, b.y - (b === gardenTop ? 0 : 0.19), b.z),
        at(nx + side * 3.1, 0, b.z), at(x + side * 3.1, 0, a.z), 0x788655);
    }
    mesh.triangle(at(left + edge, y, z), at(left + edge, 0, end), at(left + edge + side * 3.1, 0, z), 0x788655);
  }
}

function paving(mesh: WorldMesh) {
  mesh.batch("ground");
  // The two panorama cars were on this continuous apron between the loop and the auditorium.
  const apron = [[-25, -8.8], [-21, -11.2], [-7, -13.1], [1.8, -11.7], [9.5, -11.7], [16, -9.6],
    [34.8, -17.8], [34.8, -9.6], [northWalk.end, northWalkFront(northWalk.end) + northWalk.width],
    [northWalk.end, northWalkFront(northWalk.end)], [northWalk.bend, northWalkFront(northWalk.bend)],
    [northWalk.start, northWalkFront(northWalk.start)], [-6.5, -0.3], [-9.6, 4.6], [-17.6, 4.6], [-19.3, -1.6]];
  mesh.withPaving(pavingAlong("asphalt", center), () =>
    mesh.floor(apron.map(([x, z]) => point(x, z)), 0.046, 0x939492));
  // Continue the centre line to the already modelled auditorium-west aisle.
  mesh.quad(at(9.2, 0.056, -8.04), at(9.2, 0.056, -8.17),
    at(20.34, 0.056, -12.42), at(20.34, 0.056, -12.30), 0xeabd40);
  // 1212021351. A short white transverse stroke joins the end of the
  // centre line to the north sidewalk, clear of the tactile strip.
  mesh.quad(at(11.43, 0.056, northWalkFront(11.43)), at(11.71, 0.056, northWalkFront(11.71)),
    at(9.34, 0.056, -8.10), at(9.06, 0.056, -8.00), 0xece9d9);
  const concrete = pavingAlong("concrete", center);
  mesh.withPaving(concrete, () => surface(mesh, -6.7, -0.44, 6.65, 4.36, 0.051, 0x999b95));
  surface(mesh, -14.7, -0.81, 2.55, -0.69, 0.055, 0xece9d9);

  // Yellow traffic-calming marking across the north end of the loading area.
  surface(mesh, 2.55, -10.78, 4.25, -0.90, 0.054, 0xeabd40);
  for (let z = -10.66; z < -1.75; z += 1.13) {
    mesh.quad(at(2.58, 0.056, z), at(2.58, 0.056, z + 0.50),
      at(4.22, 0.056, z + 0.82), at(4.22, 0.056, z + 0.32), 0xf9f3da);
  }
  northSidewalk(mesh);
  mesh.withPaving(concrete, () => gardenSteps(mesh));
  gardenBank(mesh);
  mesh.batch("shadow", center);
  mesh.floor(rectangle(-6.18, 0.14, 6.55, back + 0.52), 0.058, 0x343d40);
}

function canopy(mesh: WorldMesh) {
  const roofFront = -0.16, roofBack = back + 0.16;
  for (const start of frontRow.slice(0, -1)) {
    const samples = 6;
    const arch = (i: number) => {
      const t = i / samples;
      return { x: start + bayWidth * t, y: eave + 0.22 + 0.70 * 4 * t * (1 - t) };
    };
    for (let i = 0; i < samples; i++) {
      const a = arch(i), b = arch(i + 1);
      mesh.quad(at(a.x, a.y, roofFront), at(a.x, a.y, roofBack),
        at(b.x, b.y, roofBack), at(b.x, b.y, roofFront), 0x83959b);
      for (const z of [roofFront, roofBack]) {
        mesh.quad(at(a.x, eave, z), at(a.x, a.y, z), at(b.x, b.y, z), at(b.x, eave, z), 0x67767e);
      }
    }
  }
  // The flat soffit and side aprons give the fabric roof a shaded underside from inside the queue.
  surface(mesh, frontRow[0], roofFront, frontRow[4], roofBack, eave, 0x737d80);
  for (const x of [frontRow[0], frontRow[4]]) {
    mesh.box(at, x, eave, back / 2, 0.04, 0.23, roofBack - roofFront, 0x68777d);
  }
  for (const x of frontRow) {
    for (const z of [0, back]) {
      mesh.box(at, x, 0.052, z, 0.23, 0.055, 0.23, 0xa1a9a7);
      mesh.column(at(x, 0.10, z), at(x, eave, z), 0.065, 0.061, 0xc1c7c5, 6, false);
    }
  }
}

function queueRails(mesh: WorldMesh) {
  for (const { start, end, z } of queueRows) {
    for (const x of [start, start + (end - start) / 3, end - (end - start) / 3, end]) {
      mesh.column(at(x, 0.05, z), at(x, 0.78, z), 0.025, 0.025, 0xc8ceca, 4, false);
    }
    mesh.box(at, (start + end) / 2, 0.80, z, end - start - 0.14, 0.044, 0.046, 0xd4d8d4);
    mesh.box(at, (start + end) / 2, 0.34, z, end - start, 0.037, 0.039, 0xaebbb9);
    for (const step of [1, -1]) {
      const x = step > 0 ? start : end;
      mesh.quad(at(x, 0.71, z - 0.022), at(x, 0.77, z - 0.022),
        at(x + step * 0.086, 0.846, z - 0.022), at(x + step * 0.086, 0.80, z - 0.022), 0xd4d8d4);
      mesh.quad(at(x + step * 0.086, 0.846, z + 0.022), at(x + step * 0.086, 0.80, z + 0.022),
        at(x, 0.71, z + 0.022), at(x, 0.77, z + 0.022), 0xb9c4c1);
    }
  }
  const north = frontRow[4];
  // The rolled grey screen covers the upper north side. Its two folds sag towards the middle.
  const hem = [1.00, 0.86, 1.15, 1.05, 1.31];
  for (let i = 0; i < hem.length - 1; i++) {
    const z0 = 0.36 + i * 0.88, z1 = z0 + 0.88;
    mesh.quad(at(north + 0.065, hem[i], z0), at(north + 0.065, 2.38, z0),
      at(north + 0.065, 2.38, z1), at(north + 0.065, hem[i + 1], z1), i % 2 ? 0x7d8581 : 0x919791);
    mesh.quad(at(north + 0.069, 1.64 + i * 0.11, z0), at(north + 0.069, 1.74 + i * 0.11, z0),
      at(north + 0.069, 1.89 + i * 0.11, z1), at(north + 0.069, 1.75 + i * 0.11, z1), 0x89948e);
  }
  mesh.box(at, 6.28, 1.02, 2.50, 0.09, 1.03, 2.88, 0x444844);
  for (const z of [1.62, 2.50, 3.38]) {
    mesh.quad(at(6.225, 1.10, z - 0.37), at(6.225, 1.86, z - 0.37),
      at(6.225, 1.86, z + 0.37), at(6.225, 1.10, z + 0.37), 0x605f57);
  }
}

function routeBoards(mesh: WorldMesh) {
  const face = (x0: number, x1: number, y0: number, y1: number, z: number, color: number) =>
    mesh.quad(at(x0, y0, z), at(x0, y1, z), at(x1, y1, z), at(x1, y0, z), color);
  for (const { x, width, sheet } of [{ x: -5.33, width: 1.62, sheet: 0.48 }, { x: 5.46, width: 1.23, sheet: 0.37 }]) {
    mesh.box(at, x, 1.93, -0.024, width, 0.45, 0.070, 0xc9d4d3);
    face(x - width / 2 + 0.015, x + width / 2 - 0.015, 1.945, 2.365, -0.082, 0x265493);
    // The pale sheets are visible, while their printed times change with school term and service notices.
    face(x + 0.08, x + 0.08 + sheet, 1.984, 2.32, -0.089, 0xd8dedb);
    for (let row = 0; row < 3; row++) {
      const y = 2.045 + row * 0.072;
      face(x + 0.11, x + 0.044 + sheet, y, y + 0.010, -0.095, 0x8f9eb1);
    }
  }
  face(-4.77, -4.54, 1.98, 2.33, -0.090, 0x194278);
  for (let i = 0; i < 6; i++) {
    const circle = (angle: number, scale: number) => at(-4.65 + Math.cos(angle) * scale, 2.20 + Math.sin(angle) * scale, -0.096);
    const a = i * Math.PI / 3, b = (i + 1) * Math.PI / 3;
    mesh.quad(circle(a, 0.073), circle(b, 0.073), circle(b, 0.062), circle(a, 0.062), 0xd3e5ea);
  }
  // The winter view shows the adjacent village stop's portable blue A-frame sign.
  const { x: signX, z: signZ } = villageSign;
  mesh.quad(at(signX - 0.23, 0.32, signZ - 0.196), at(signX - 0.21, 1.01, signZ - 0.13),
    at(signX + 0.21, 1.01, signZ - 0.13), at(signX + 0.23, 0.32, signZ - 0.196), 0x256297);
  mesh.quad(at(signX - 0.25, 0.05, signZ - 0.244), at(signX - 0.25, 0.085, signZ - 0.244),
    at(signX + 0.25, 0.085, signZ - 0.244), at(signX + 0.25, 0.05, signZ - 0.244), 0xa5b2ae);
  for (const offset of [-0.24, 0.24]) {
    const x = signX + offset;
    mesh.quad(at(x - 0.015, 0.05, signZ - 0.24), at(x - 0.015, 1.05, signZ - 0.112),
      at(x + 0.015, 1.05, signZ - 0.112), at(x + 0.015, 0.05, signZ - 0.24), 0xa5b2ae);
    mesh.quad(at(x - 0.015, 1.05, signZ - 0.112), at(x - 0.015, 0.05, signZ + 0.24),
      at(x + 0.015, 0.05, signZ + 0.24), at(x + 0.015, 1.05, signZ - 0.112), 0x83908d);
  }
  for (const { x, z } of bollards) {
    mesh.column(at(x, 0.048, z), at(x, 0.72, z), 0.053, 0.053, 0xdec252, 5);
    mesh.column(at(x, 0.41, z), at(x, 0.56, z), 0.055, 0.055, 0x4d4b3e, 5, false);
  }
}

function plantedBank(mesh: WorldMesh) {
  // The raised stone edge and the clipped hedge curve together past the north notice case.
  for (let i = 0; i < hedge.length - 1; i++) {
    const [x, offset, h] = hedge[i], [nx, nextOffset, nh] = hedge[i + 1];
    const z = northWalkFront(x) + offset, nz = northWalkFront(nx) + nextOffset;
    mesh.quad(at(x, 0.09, z - 0.32), at(x, 0.34, z - 0.32),
      at(nx, 0.34, nz - 0.32), at(nx, 0.09, nz - 0.32), i % 2 ? 0x878982 : 0x797d76);
    mesh.quad(at(x, 0.34, z - 0.32), at(x, 0.34, z + 0.20),
      at(nx, 0.34, nz + 0.20), at(nx, 0.34, nz - 0.32), 0xa5a69a);
    mesh.quad(at(x, 0.32, z - 0.09), at(x, h, z + 0.14),
      at(nx, nh, nz + 0.14), at(nx, 0.32, nz - 0.09), i % 2 ? 0x657f44 : 0x728e4a);
    mesh.quad(at(x, h, z + 0.14), at(x, h - 0.08, z + 1.36),
      at(nx, nh - 0.08, nz + 1.36), at(nx, nh, nz + 0.14), i % 2 ? 0x77914a : 0x749647);
  }
  for (const shrub of planting) {
    const profile = (side: number, radius: number, y: number) => {
      const a = side * Math.PI / 4 + shrub.x;
      return at(shrub.x + Math.cos(a) * shrub.radius * radius, y, shrub.z + Math.sin(a) * shrub.radius * radius);
    };
    for (let side = 0; side < 8; side++) {
      const a = profile(side, 1, 0.10), b = profile(side + 1, 1, 0.10);
      const c = profile(side, 0.77, shrub.height * 0.75), d = profile(side + 1, 0.77, shrub.height * 0.75);
      mesh.quad(a, c, d, b, shrub.color);
      mesh.triangle(c, at(shrub.x, shrub.height, shrub.z), d, shrub.color);
    }
  }
}

export function drawShuttleStop(mesh: WorldMesh) {
  paving(mesh);
  mesh.batch("solid", center);
  canopy(mesh);
  queueRails(mesh);
  routeBoards(mesh);
  mesh.withFinish("greenery", () => plantedBank(mesh));
}
