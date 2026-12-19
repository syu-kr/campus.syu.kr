import { roundedCrown } from "./eastPlanting";
import type { WorldLabel } from "./worldLabels";
import type { Frame, WorldMesh } from "./worldMesh";

// Kakao, June 2026. 1212020992 and 1212020996 look past the speed table,
// 1212021008 looks back at the two different shopfronts. All dimensions are
// estimates. Distances along the frontage increase OUT from the gate.
export const speedPostSite = { u: -2.64, v: -34.4, signHeight: 2.43 };

export function frontageLabels(at: Frame, bearing: number): WorldLabel[] {
  return [{
    text: "30", center: at(speedPostSite.u, speedPostSite.signHeight, speedPostSite.v + 0.221),
    right: [-Math.cos(bearing), Math.sin(bearing)], width: 0.36, height: 0.29, color: "#151822",
  }];
}

function coveredRecess(mesh: WorldMesh, at: Frame) {
  const arch = (i: number, u: number) => {
    const a = i * Math.PI / 12;
    return at(u, 1.57 + 1.66 * Math.sin(a), -24.5 + 1.66 * Math.cos(a));
  };
  for (let i = 0; i < 12; i++) {
    mesh.quad(arch(i, 8.12), arch(i + 1, 8.12), arch(i + 1, 12.3), arch(i, 12.3), 0x353835);
    mesh.triangle(at(8.12, 1.56, -24.5), arch(i, 8.12), arch(i + 1, 8.12), 0x333633);
  }
  mesh.box(at, 10.21, 0.06, -24.5, 4.18, 1.53, 3.32, 0x333633);
  mesh.box(at, 8.105, 0.07, -24.5, 0.07, 1.97, 1.14, 0x242727);
}

function speedPost(mesh: WorldMesh, at: Frame) {
  const { u, v, signHeight } = speedPostSite;
  const post = (y: number) => at(u, y, v);
  mesh.column(post(0.13), post(9.5), 0.165, 0.104, 0xbebbb3, 7, false);
  mesh.column(post(0.57), post(1.28), 0.169, 0.165, 0x29292b, 7, false);
  // Diagonal safety tape wraps around the lower concrete shaft.
  const wrap = (i: number, y: number) => at(u + 0.174 * Math.sin(i * Math.PI / 4), y, v + 0.174 * Math.cos(i * Math.PI / 4));
  for (let i = 0; i < 8; i++) {
    const low = 0.57 + (i % 4) * 0.107;
    mesh.quad(wrap(i, low), wrap(i + 1, low + 0.107), wrap(i + 1, low + 0.33), wrap(i, low + 0.223), 0xf4c22e);
  }
  mesh.box(at, u + 0.19, 2.84, v, 0.21, 0.35, 0.25, 0xd4d2c9);
  // The inbound side of the plate is plain grey.
  for (const [r, depth, color] of [[0.33, 0.176, 0x999c99], [0.33, 0.185, 0xc93240], [0.263, 0.201, 0xfffcf0]]) {
    const rim = (i: number) => at(u + r * Math.cos(i * Math.PI / 8), signHeight + r * Math.sin(i * Math.PI / 8), v + depth);
    const center = at(u, signHeight, v + depth);
    for (let i = 0; i < 16; i++) mesh.triangle(center, rim(i), rim(i + 1), color);
  }
}

export function drawEastGateFrontage(mesh: WorldMesh, at: Frame, centerAt: (v: number) => number) {
  coveredRecess(mesh, at);
  speedPost(mesh, at);
  const edge = (d: number, y: number, u: number) => at(centerAt(-d) + u, y, -d);

  // Pale forecourts on either side of the red road. The planter and green
  // wire fence remain outside the tactile strip on the public pavement.
  for (const [a, b] of [[26, 29], [29, 39], [39, 48], [48, 57], [57, 63], [63, 66]]) {
    const y = (d: number) => d === 66 ? 0.025 : 0.159;
    for (const side of [-1, 1]) {
      const margin = side * 6, outer = side * 11.6;
      const color = side < 0 && b <= 39 ? 0x796f56 : side > 0 && b <= 48 ? 0x958d7e : 0xb5b5ad;
      mesh.quad(edge(a, y(a), margin), edge(b, y(b), margin), edge(b, y(b), outer), edge(a, y(a), outer), color);
    }
  }

  // Green fence past the banners, then white panels at the shop forecourt.
  // Share each run of horizontal wires, bending only at the road stations.
  for (const [from, to, height, color] of [
    [25, 29, 1.9, 0x456a4c], [29, 36, 1.9, 0x426d50],
    [36, 39, 1.46, 0xd5dbd5], [39, 48, 1.46, 0xd5dbd5], [54, 63, 1.46, 0xd5dbd5],
  ]) {
    const fence = (d: number, y: number) => edge(d, y, from < 36 ? -8 : -6.85);
    for (let i = 0; i <= 7; i++) {
      const y = 0.17 + i * height / 7;
      mesh.quad(fence(from, y), fence(from, y + 0.026), fence(to, y + 0.026), fence(to, y), color);
    }
    const count = Math.ceil((to - from) / 1.8);
    for (let i = 0; i < count; i++) {
      const d = from + (to - from) * i / count;
      mesh.column(fence(d, 0.09), fence(d, 0.20 + height), 0.048, 0.044, color, 4, false);
      for (let j = 1; j < 4; j++) {
        const bar = d + (to - from) / count * j / 4;
        mesh.quad(fence(bar, 0.17), fence(bar, 0.17 + height), fence(bar + 0.02, 0.17 + height), fence(bar + 0.02, 0.17), color);
      }
    }
  }

  // A lamp with a straight outreach arm beyond the speed post. The other
  // cables run above the sidewalk and sag slightly between supports.
  const lamp = (y: number) => edge(47.5, y, -3.9);
  mesh.column(lamp(0.12), lamp(6.45), 0.092, 0.049, 0x777a79, 5, false);
  mesh.box(at, centerAt(-47.5) - 3.04, 6.32, -47.5, 1.78, 0.078, 0.075, 0x686d70);
  mesh.box(at, centerAt(-47.5) - 2.05, 6.24, -47.5, 0.58, 0.128, 0.24, 0x555d60);
  const farPole = centerAt(-65.5) - 4.1;
  mesh.column(at(farPole, 0, -65.5), at(farPole, 9.45, -65.5), 0.159, 0.104, 0x96958f, 5, false);
  for (const [u, v] of [[speedPostSite.u, speedPostSite.v], [farPole, -65.5]]) mesh.box(at, u, 9.09, v, 1.11, 0.09, 0.11, 0x65675f);
  for (const offset of [-0.39, 0, 0.39]) {
    const wire = (i: number, y: number) => {
      const t = i / 4;
      return at(speedPostSite.u + offset + t * (farPole - speedPostSite.u), 9.17 - 2.35 * t * (1 - t) + y, speedPostSite.v - t * (65.5 + speedPostSite.v));
    };
    for (let i = 0; i < 4; i++) mesh.quad(wire(i, 0), wire(i, 0.029), wire(i + 1, 0.029), wire(i + 1, 0), 0x393b39);
  }

  // 0996 looks towards the arch past a low, recessed yellow frontage.
  // The silver three-storey block only starts on the far side of the gap.
  mesh.box(at, 10.35, 0.04, -33, 1, 0.63, 5.8, 0x979480);
  mesh.box(at, 13.1, 0.11, -33.8, 3.9, 3.9, 8.8, 0xe7c17e);
  mesh.box(at, 11.09, 0.87, -33.8, 0.19, 1.55, 8.55, 0x3f4643);
  mesh.box(at, 10.68, 2.40, -33.8, 1.07, 0.13, 8.74, 0x71514b);
  for (let i = 0; i < 3; i++) roundedCrown(mesh, at, [10.43, 0.79, -31 - i * 1.86], 0.68, 0.62, 1.1, i, true);

  // Flat frontages set back from the curving pavements. The openings
  // use the same straight plane as their walls to avoid buried panes.
  function shop(from: number, to: number, setback: number, height: number, color: number) {
    const start = centerAt(-from) + setback, end = centerAt(-to) + setback;
    const side = Math.sign(setback);
    const wall = (d: number, y: number, relief = 0) =>
      at(start + (end - start) * (d - from) / (to - from) - side * relief, y, -d);
    const face = (a: number, b: number, y: number, h: number, paint: number, relief = 0.045) =>
      mesh.quad(wall(a, y, relief), wall(a, y + h, relief), wall(b, y + h, relief), wall(b, y, relief), paint);
    face(from, to, 0, height, color, 0);
    for (const d of [from, to]) mesh.quad(wall(d, 0), wall(d, height), wall(d, height, -8), wall(d, 0, -8), color);
    for (let d = from + 0.12; d < to - 0.5; d += 1.64) {
      face(d, Math.min(to - 0.08, d + 1.56), 0.22, 2.55, 0x384643);
    }
    face(from, to, 2.78, 0.23, 0x333632, 0.17);
    return { wall, face };
  }
  const silver = shop(47, 66, 9.2, 10.15, 0xd7dbda);
  silver.face(47, 47.59, 0.08, 10.08, 0xe45124, 0.09);
  silver.face(47.6, 66, 0.64, 0.28, 0x994544, 0.079);
  for (const y of [3.76, 6.82, 9.82]) silver.face(47.6, 66, y, 0.048, 0x9cabb2);
  for (const y of [4.29, 7.36]) for (let d = 48; d < 65; d += 2.92) {
    silver.face(d, Math.min(66, d + 2.66), y, 1.4, 0x86a0a4);
    silver.face(d + 0.93, d + 0.98, y, 1.4, 0xd3d8d5, 0.075);
  }
  for (const from of [42, 54]) {
    const { face, wall } = shop(from, from + 11.7, from === 42 ? -9.1 : -10.5, 7.45, 0x30363e);
    for (let i = 0; i < 14; i++) face(from + i * 0.85, from + i * 0.85 + 0.054, 3.17, 4.22, 0x1f2229);
    for (const d of [from + 0.8, from + 8.4]) {
      face(d, d + 2.43, 4.65, 1.82, 0x1d2327, 0.08);
      face(d + 0.11, d + 2.32, 4.75, 1.57, 0x45546a, 0.10);
      face(d + 0.11, d + 2.32, 5.22, 0.09, 0x191e25, 0.12);
    }
    if (from === 54) mesh.quad(wall(54, 3.14), wall(54, 2.57, 1.66),
      wall(61, 2.57, 1.66), wall(61, 3.14), 0x4b8d5c);
  }
  const apex = edge(63.5, 4.18, -8.72);
  const skirt = [edge(61.3, 2.47, -6.8), edge(65.7, 2.47, -6.8), edge(65.7, 2.47, -10.6), edge(61.3, 2.47, -10.6)];
  skirt.forEach((corner, i) => mesh.triangle(corner, apex, skirt[(i + 1) % 4], 0xfff9e8));
  for (const d of [61.3, 65.7]) mesh.column(edge(d, 0, -6.8), edge(d, 2.47, -6.8), 0.042, 0.04, 0xf1ecdf, 4, false);
  // Smaller street trees frame the crossing when viewed from the speed table.
  for (const [d, u, h] of [[51, 4.21, 4.4], [56.6, -4, 4.9], [63.6, 4.12, 5.2]]) {
    const x = centerAt(-d) + u;
    mesh.column(at(x, 0, -d), at(x, h - 0.74, -d), 0.14, 0.084, 0x645142, 5, false);
    roundedCrown(mesh, at, [x, h - 0.88, -d], 1.86, 1.27, 1.95, d);
  }
}
