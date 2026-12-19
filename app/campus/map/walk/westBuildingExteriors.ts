import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { campusChurchWallOutline, hallCanopyFrame, hallCanopyPosts, multiHallWallOutline } from "./westComplexEntrances";
import { diningBuildingHeight, diningBuildingOutline } from "./westBuildingGeometry";
import { frame, type WorldMesh } from "./worldMesh";

const wallFrame = (a: WorldPoint, b: WorldPoint) =>
  frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));

const brick = 0x935847, brickShade = 0x804e41, trim = 0xd7c9b0;

function drawHallSideCover(mesh: WorldMesh) {
  const at = hallCanopyFrame;
  const profile = [[-0.02, 2.86], [-0.68, 2.83], [-1.12, 2.73], [-1.47, 2.54], [-1.64, 2.24]];
  const white = 0xdbe4d9;
  for (let j = 1; j < profile.length; j++) {
    const [a, y] = profile[j - 1], [b, h] = profile[j];
    mesh.quad(at(0.4, y, a), at(14.4, y, a), at(14.4, h, b), at(0.4, h, b), j < 3 ? 0x5a9d96 : 0x397772);
    for (const u of hallCanopyPosts) {
      mesh.quad(at(u - 0.04, y + 0.02, a - 0.02), at(u + 0.04, y + 0.02, a - 0.02),
        at(u + 0.04, h + 0.02, b - 0.02), at(u - 0.04, h + 0.02, b - 0.02), white);
    }
  }
  mesh.box(at, 7.4, 2.19, -1.57, 14.1, 0.1, 0.19, white);
  for (const u of hallCanopyPosts) mesh.box(at, u, -0.1, -1.515, 0.11, 2.38, 0.11, white);
  // 1212020513 / 0516. Two horizontal rails run behind the uprights.
  // The single high window breaks the brickwork at the curved end.
  for (const y of [0.48, 1.07]) {
    frontFace(at, mesh, 0.6, 14.2, y, y + 0.058, -1.42, 0x688882);
  }
  frontFace(at, mesh, 0.6, 14.2, 0.42, 2.19, -0.07, 0x405c56);
  frontFace(at, mesh, 10.18, 12.36, 2.91, 3.94, -0.08, 0x42605c);
  frontFace(at, mesh, 11.22, 11.30, 2.91, 3.94, -0.11, 0xa7a89a);
  frontFace(at, mesh, 10.1, 12.44, 2.86, 2.95, -0.13, trim);
}

function drawMultiHall(mesh: WorldMesh) {
  const ring = multiHallWallOutline;
  const at = frame(-381.6, 567.7, -0.93);
  const wallTop = 4.7;
  mesh.batch("solid", ring[0]);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[(i + 1) % ring.length], b = ring[i], wall = wallFrame(a, b), w = Math.hypot(b.x - a.x, b.z - a.z);
    const entranceCurve = (i >= 14 && i <= 17) || (i >= 23 && i <= 26);
    frontFace(wall, mesh, 0, w, -0.55, wallTop, 0, entranceCurve ? 0x785445 : i % 3 === 0 ? brickShade : brick);
    frontFace(wall, mesh, 0, w, wallTop - 0.20, wallTop, -0.02, trim);
    // Continuous upper lights and short lower sashes around each curved
    // return. The thin reveals meet across the facets (1212020516 / 0520).
    if (entranceCurve) {
      // 1212020520 has a bare brick plinth on the south return.
      if (i < 18) frontFace(wall, mesh, 0, w, 0, 0.19, -0.17, 0x6b8d39);
      // The south return between the low green cover and the main steps
      // has a downpipe on each side of the glazing (1212020520, 314°).
      if (i === 23 || i === 26) {
        const u = i === 23 ? w + 0.14 : -0.14;
        mesh.box(wall, u, i === 23 ? 0.05 : 2.74, -0.12, 0.13, i === 23 ? 3.85 : 1.16, 0.13, 0xb5b6a6);
        mesh.box(wall, u, 3.90, -0.12, 0.29, 0.25, 0.25, 0x646b61);
      }
      const panes = Math.max(1, Math.round(w / 0.88));
      frontFace(wall, mesh, -0.022, w + 0.022, 1.39, 3.45, -0.047, 0x344d50);
      for (const y of [1.32, 3.4]) frontFace(wall, mesh, -0.04, w + 0.04, y, y + 0.11, -0.09, trim);
      frontFace(wall, mesh, -0.03, w + 0.03, 1.98, 2.08, -0.092, 0x738670);
      for (let j = 0; j <= panes; j++) {
        const x = w * j / panes;
        frontFace(wall, mesh, x - 0.034, x + 0.034, 1.4, 3.42, -0.077, 0x778971);
        if (j === panes) break;
        // 1212020520. Narrow opening sashes below fixed upper lights.
        const left = x + 0.067, right = x + w / panes - 0.067;
        frontFace(wall, mesh, left, right, 1.44, 1.98, -0.064, 0x718673);
        frontFace(wall, mesh, left + 0.037, right - 0.037, 1.48, 1.94, -0.074, 0x253f41);
      }
      continue;
    }
    // 1212020538. From the blue parking space the long east return has
    // a blank brick bay, then a low paired window and exposed downpipes.
    if (i >= 7 && i <= 13) {
      if (i === 7 || i === 11 || i === 13) {
        const u = i === 7 ? w / 2 : 0.14;
        mesh.box(wall, u, 0.04, -0.12, 0.13, wallTop - 0.30, 0.13, 0x8a9486);
        mesh.box(wall, u, wallTop - 0.44, -0.13, 0.23, 0.23, 0.23, 0x5e6d63);
      }
      if (i === 7 || i === 11) {
        for (const u of i === 7 ? [w * 0.22, w * 0.74] : [w * 0.49]) {
          frontFace(wall, mesh, u - 0.91, u + 0.91, 1.49, 2.61, -0.039, 0x53473d);
          frontFace(wall, mesh, u - 0.81, u - 0.03, 1.56, 2.52, -0.058, 0x4c5e5e);
          frontFace(wall, mesh, u + 0.03, u + 0.81, 1.56, 2.52, -0.058, 0x293f39);
          frontFace(wall, mesh, u - 0.92, u + 0.92, 1.47, 1.55, -0.08, trim);
        }
      }
      continue;
    }
    if (i === 1 || i === 4 || i === 39) {
      mesh.box(wall, 0.12, 0.02, -0.075, 0.13, wallTop - 0.16, 0.13, 0x775847);
      mesh.box(wall, 0.12, wallTop - 0.39, -0.10, 0.27, 0.23, 0.19, 0x654e41);
    }
    if (i === 22 || i === 30 || w < 1.6) continue;
    const count = Math.max(1, Math.round(w / 3.1)), inset = Math.min(0.52, w / count * 0.31);
    for (let j = 0; j < count; j++) {
      const u = (j + 0.5) * w / count;
      // VR 12 and 1212020538. Lower return between the two church
      // stair views has short dark lights and rainwater pipes.
      const curved = i < 5 || i >= 36;
      const top = curved ? 2.56 : 3.1;
      frontFace(wall, mesh, u - inset, u + inset, 1.56, top, -0.035, curved ? 0x334845 : 0x596458);
      if (curved) {
        frontFace(wall, mesh, u - 0.028, u + 0.028, 1.56, top, -0.049, 0x847971);
        frontFace(wall, mesh, u - inset, u + inset, top, top + 0.074, -0.065, 0x71412e);
      }
      frontFace(wall, mesh, u - inset - 0.06, u + inset + 0.06, 1.42, 1.55, -0.065, 0xb58c70);
    }
  }
  drawHallSideCover(mesh);
  mesh.floor(ring, wallTop, 0x6a8f76);
  // LoD4 central crown 71.4–71.7 m, front court 62.7–62.8 m.
  // The registry's 15.4 m is not a rise measured from this forecourt.
  const roofPoint = (i: number, radius: number, y: number) => {
    const angle = (i + 0.5) * Math.PI / 8;
    return at(-0.5 + 12.1 * radius * Math.cos(angle), y, 13.85 + 13.1 * radius * Math.sin(angle));
  };
  for (let i = 0; i < 16; i++) {
    mesh.quad(roofPoint(i, 1, wallTop), roofPoint(i, 0.91, 6.65),
      roofPoint(i + 1, 0.91, 6.65), roofPoint(i + 1, 1, wallTop), 0x64443a);
    mesh.quad(roofPoint(i, 0.91, 6.65), roofPoint(i, 0.88, 6.83),
      roofPoint(i + 1, 0.88, 6.83), roofPoint(i + 1, 0.91, 6.65), 0x64785d);
    mesh.quad(roofPoint(i, 0.947, 5.93), roofPoint(i, 0.916, 6.54),
      roofPoint(i + 1, 0.916, 6.54), roofPoint(i + 1, 0.947, 5.93), 0x476c5c);
    mesh.triangle(roofPoint(i, 0.88, 6.83), roofPoint(i + 1, 0.88, 6.83),
      at(-0.5, 8.9, 13.85), i % 3 === 0 ? 0x826756 : 0x90715c);
  }
}

function drawChurchRoof(mesh: WorldMesh) {
  const roof = frame(-424.0, 598.2, 2.42);
  const profiles = [
    { v: -16.1, w: 0.8, eave: 14.4, ridge: 17.6 },
    { v: -14.5, w: 4.5, eave: 13.6, ridge: 18.4 },
    { v: -10.2, w: 7.9, eave: 12.8, ridge: 18.7 },
    { v: -5.1, w: 9.8, eave: 12.4, ridge: 18.9 },
    { v: 0, w: 10.35, eave: 12.14, ridge: 18.9 },
    { v: 5.1, w: 9.7, eave: 12.38, ridge: 18.73 },
    { v: 10.15, w: 7.9, eave: 12.82, ridge: 17.86 },
    { v: 13.65, w: 5.05, eave: 13.32, ridge: 16.82 },
    { v: 16, w: 1.05, eave: 14.58, ridge: 15.36 },
  ];
  const section = (index: number, across: number) => {
    const { v, w, eave, ridge } = profiles[index];
    const y = eave + (ridge - eave) * (1 - Math.abs(across)) ** 1.4;
    return roof(across * w, y, v);
  };
  const strips = [-1, -0.8, -0.51, -0.27, 0, 0.27, 0.51, 0.8, 1];
  for (let i = 0; i + 1 < profiles.length; i++) {
    for (let j = 0; j + 1 < strips.length; j++) {
      const [u, b] = strips.slice(j, j + 2);
      mesh.quad(section(i, u), section(i + 1, u), section(i + 1, b), section(i, b),
        j < 4 ? 0x458d70 : 0x64a489);
    }
    for (const u of [-1, 1]) {
      const a = section(i, u), b = section(i + 1, u);
      mesh.quad([a[0], a[1] - 0.27, a[2]], a, b, [b[0], b[1] - 0.27, b[2]], trim);
      mesh.quad([a[0], 9.9, a[2]], [a[0], a[1] - 0.27, a[2]],
        [b[0], b[1] - 0.27, b[2]], [b[0], 9.9, b[2]], brickShade);
    }
  }
  for (const i of [0, profiles.length - 1]) {
    for (let j = 0; j + 1 < strips.length; j++) {
      const a = section(i, strips[j]), b = section(i, strips[j + 1]);
      mesh.quad([a[0], 9.85, a[2]], a, b, [b[0], 9.85, b[2]], 0xc2b59d);
    }
  }
}

function drawChurch(mesh: WorldMesh) {
  const ring = campusChurchWallOutline;
  mesh.batch("solid", ring[0]);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[(i + 1) % ring.length], b = ring[i], w = Math.hypot(b.x - a.x, b.z - a.z);
    const at = wallFrame(a, b), upper = i >= 4 && i <= 9 ? 7.15 : 10.05;
    frontFace(at, mesh, 0, w, -1.05, upper, 0, i % 3 === 0 ? brickShade : brick);
    frontFace(at, mesh, 0, w, upper - 0.23, upper, -0.036, trim);
    // The east stair view (1212020538) shows an upper glass band below
    // the brick fascia. End it at the round pier towards the steps.
    if (i >= 12 && i <= 14) {
      frontFace(at, mesh, -0.016, w + 0.016, 6.25, 8.94, -0.061, 0x5994ac);
      for (const y of [6.22, 7.1, 7.99, 8.88]) {
        frontFace(at, mesh, -0.02, w + 0.02, y, y + 0.059, -0.077, 0xacc6c5);
      }
      for (let j = 0; j <= 3; j++) {
        const u = w * j / 3;
        frontFace(at, mesh, u - 0.032, u + 0.032, 6.25, 8.94, -0.09, 0xbbcbc6);
      }
      frontFace(at, mesh, 0, w, 8.89, 9.1, -0.105, trim);
      if (i === 12) mesh.column(at(0.12, 6.22, -0.22), at(0.12, 8.92, -0.22), 0.35, 0.41, 0xad7d69, 10);
    }
    if (i === 7 || i === 8) {
      frontFace(at, mesh, 0, w, upper - 0.44, upper - 0.22, -0.055, 0x34785c);
      frontFace(at, mesh, 0.33, w - 0.39, 1.19, 2.07, -0.052, 0x405853);
      frontFace(at, mesh, 0.29, w - 0.35, 1.12, 1.19, -0.075, trim);
      mesh.box(at, w / 2, 0, -0.4, w - 0.06, 0.48, 0.69, 0x719338);
    }
    const westWall = a.x < -425 && b.x < -425 && w > 2.7;
    if (!westWall) continue;
    for (let u = 1.15; u < w - 0.65; u += 2.6) {
      frontFace(at, mesh, u - 0.32, u + 0.32, 3.35, 7.65, -0.053, 0x6c8585);
      for (const y of [3.72, 4.68, 5.74, 6.72]) frontFace(at, mesh, u - 0.32, u + 0.32, y, y + 0.045, -0.06, trim);
    }
  }
  mesh.floor(ring, 7.13, 0x978777);
  drawChurchRoof(mesh);
}

export function drawWestMemorialExterior(mesh: WorldMesh) {
  drawMultiHall(mesh);
  drawChurch(mesh);
  const bridge = { x: -405.9, z: 583.7 };
  mesh.batch("solid", bridge);
  mesh.box(frame(bridge.x, bridge.z, -0.88), 0, 2.4, 0, 5.1, 3.34, 4.6, 0xb3a28b);
}

function rooftopSolar(mesh: WorldMesh, at: ReturnType<typeof frame>, v: number) {
  const panel = (u: number, w: number) => at(u, 10.50 + (w - v + 2.6) * 0.098, w);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 4; j++) {
      const a = -4.65 + i * 1.16, b = v - 2.6 + j * 1.30;
      mesh.quad(panel(a, b), panel(a, b + 1.23), panel(a + 1.10, b + 1.23), panel(a + 1.10, b),
        (i + j) % 3 === 0 ? 0x617987 : 0x506674);
    }
  }
}

export function drawDiningExterior(mesh: WorldMesh) {
  const ring = diningBuildingOutline;
  const roof = 10.4;
  mesh.batch("solid", ring[0]);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[(i + 1) % ring.length], b = ring[i], at = wallFrame(a, b), w = Math.hypot(b.x - a.x, b.z - a.z);
    const frontGlazing = i >= 8 && i <= 10;
    frontFace(at, mesh, 0, w, frontGlazing ? 7.31 : -0.45, roof, 0, i <= 9 ? 0xcbc4b5 : 0xb59e87);
    // 1212020554 looking north. The pale return beside the crossing has
    // two horizontal windows. Paired windows continue along the brick alley.
    if (i === 0 || i === 1) {
      // VR 14. A low clipped row runs beside the white return.
      mesh.box(at, w / 2, 0.01, -0.33, w, 0.5, 0.65, 0x597932);
      frontFace(at, mesh, 0, w, 0.52, 0.71, -0.074, 0xa49b87);
      frontFace(at, mesh, 0, w, -0.44, roof - 0.13, -0.02, 0xe5e3df);
      for (const y of [1.88, 5.95]) {
        const left = i === 0 ? 0 : w - 1.78, right = i === 0 ? 1.87 : w;
        frontFace(at, mesh, left, right, y, y + 0.73, -0.058, 0x446062);
        if (i === 0) frontFace(at, mesh, right - 0.58, right, y, y + 0.73, -0.076, 0x9b9390);
        else frontFace(at, mesh, left, left + 0.58, y, y + 0.73, -0.076, 0x9b9390);
      }
    } else if (i === ring.length - 1) {
      frontFace(at, mesh, 0, w, -0.44, roof - 0.13, -0.02, 0xa06b58);
      for (const u of [4.6, 10.1, 15.6]) {
        for (const y of [2.15, 5.87]) {
          frontFace(at, mesh, u - 0.93, u + 0.93, y, y + 1.36, -0.05, 0xd7cec2);
          frontFace(at, mesh, u - 0.85, u + 0.85, y + 0.08, y + 1.28, -0.07, 0x516b6a);
          frontFace(at, mesh, u - 0.039, u + 0.039, y, y + 1.36, -0.09, 0xd7cec2);
        }
      }
      mesh.box(at, 9.1, 0, -0.12, 0.11, 8.16, 0.11, 0xbd5753);
    } else if (i >= 11 && w >= 7) {
      for (let u = 1.0; u < w - 0.7; u += 2.28) {
        for (const y of [1.34, 4.93]) frontFace(at, mesh, u - 0.45, u + 0.45, y, y + 1.05, -0.034, 0x748989);
      }
    }
    frontFace(at, mesh, 0, w, roof - 0.13, roof, -0.03, 0xddd1b7);
  }
  mesh.floor(ring, roof, 0x779e85);
  const at = frame(-340.2, 621.2, 0.035);
  rooftopSolar(mesh, at, -5.03);
  rooftopSolar(mesh, at, 4.62);
  for (const v of [-5.4, -2.15, 1.03, 4.23]) {
    mesh.box(at, 5.1, roof, v, 1.75, 0.64, 1.85, 0xd9d9cf);
    mesh.column(at(5.1, roof + 0.645, v), at(5.1, roof + 0.70, v), 0.59, 0.58, 0x687b74, 12);
  }
  for (const [u, v] of [[-7.5, -13.4], [-8.25, 12.7], [8.5, -9.76]]) {
    mesh.box(at, u, roof, v, 2.4, diningBuildingHeight - roof, 4.2, 0xd6d0bd);
    mesh.box(at, u, diningBuildingHeight - 0.11, v, 2.17, 0.12, 3.88, 0x9ca89c);
  }
}
