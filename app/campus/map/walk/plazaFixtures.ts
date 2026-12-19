import { frame, type Frame, type WorldMesh } from "./worldMesh";
import { paulPlazaFrame as paulWall } from "./paulPlazaFront";

// Paul Hall's northwest wall, aligned to its surveyed footprint. VR F and
// Kakao 1212020693/1212021722 show the pair of green-roofed noticeboards.
const noticeboards = [
  { along: 4.0, offset: -3.25 },
  { along: 17.0, offset: -3.0 },
];
const boardWidth = 5.8;
const bin = { x: -94.26, z: 429.65, width: 1.21, depth: 0.48 };
const binFrame = frame(bin.x, bin.z, -1.48);
const hedgeDepth = 0.63;

function footprint(at: Frame, along: number, offset: number, width: number, depth: number) {
  return { points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
    const [x, , z] = at(along + u * width / 2, 0, offset + v * depth / 2);
    return { x, z };
  }) };
}

export const solomonFixtureFootprints = [
  ...noticeboards.map(({ along, offset }) => footprint(paulWall, along, offset, boardWidth, hedgeDepth)),
  footprint(binFrame, 0, 0, bin.width, bin.depth),
];

// June 2026, Kakao 1212021726 looking east at 91° reveals the fourth post.
// The other pair is across the eastern service lane (SYU May drone, 1212020689).
const bollards = [
  // In 1212021718/1726 these run from the lowered footway to the island
  // across the plaza spur. Neither through lane runs between the posts.
  { x: -109.80, z: 463.01, radius: 0.084 },
  { x: -108.85, z: 465.15, radius: 0.084 },
  { x: -107.83, z: 467.01, radius: 0.084 },
  { x: -106.81, z: 468.87, radius: 0.084 },
  { x: -59.55, z: 448.32, radius: 0.084 },
  { x: -57.84, z: 448.96, radius: 0.084 },
];
// The blue upright is on the striped side of the square seat, by the north
// kerb. The street mirror precedes the red maple as seen from the west.
const guide = { x: -89.1, z: 470.18, radius: 0.19 };
const mirror = { x: -80.15, z: 431.76, radius: 0.055 };
const lamps = [{ x: -73.9, z: 435.39, radius: 0.16 }, { x: -101.45, z: 420.35, radius: 0.16 }];
export const solomonFixturePosts = [...bollards, guide, mirror, ...lamps];

function drawSouthFixtures(mesh: WorldMesh) {
  // Three adjacent metal compartments. Leave the small labels unlettered.
  mesh.batch("solid", bin);
  mesh.box(binFrame, 0, 0.056, 0, bin.width, 0.09, bin.depth, 0x454944);
  for (const i of [-1, 0, 1]) {
    const u = i * bin.width / 3;
    mesh.box(binFrame, u, 0.146, 0, bin.width / 3 - 0.015, 0.75, bin.depth, 0xa5aba6);
    mesh.box(binFrame, u, 0.896, 0, 0.285, 0.008, 0.35, 0x3e4540);
    mesh.box(binFrame, u, 0.69, -0.244, 0.27, 0.105, 0.01, [0x416c53, 0x426c96, 0x925544][i + 1]);
  }

  mesh.batch("solid", mirror);
  const at = frame(mirror.x, mirror.z, -0.38);
  mesh.column(at(0, 0.056, 0), at(0, 2.13, 0), mirror.radius, 0.045, 0xd0983f);
  // A shallow convex disk with a simplified sky/road reflection.
  const rim = (i: number, radius: number, depth: number) => {
    const a = i * Math.PI / 8;
    return at(radius * Math.cos(a), 2.13 + radius * Math.sin(a), depth);
  };
  for (let i = 0; i < 16; i++) {
    const a = rim(i, 0.413, -0.042), b = rim(i + 1, 0.413, -0.042);
    mesh.triangle(at(0, 2.13, 0.085), rim(i, 0.45, 0), rim(i + 1, 0.45, 0), 0x646757);
    mesh.quad(rim(i, 0.45, 0), a, b, rim(i + 1, 0.45, 0), 0xe2b85c);
    mesh.triangle(a, b, at(0, 2.13, -0.11), i < 8 ? 0x9eb8bc : 0x495a56);
  }

  for (const lamp of lamps) {
    mesh.batch("solid", lamp);
    const pole = frame(lamp.x, lamp.z, -0.5);
    mesh.column(pole(0, 0.052, 0), pole(0, 0.37, 0), lamp.radius, 0.105, 0x604638);
    mesh.column(pole(0, 0.37, 0), pole(0, 4.37, 0), 0.085, 0.057, 0x543f35);
    for (const side of [-1, 1]) {
      const x = side * 0.43;
      mesh.column(pole(0, 3.69, 0), pole(x, 4.09, 0), 0.043, 0.048, 0x473831);
      mesh.box(pole, x, 4.09, 0, 0.28, 0.085, 0.20, 0xe6dac2);
      mesh.box(pole, x, 4.175, 0, 0.34, 0.078, 0.24, 0x483b32);
    }
  }
}

export function drawPlazaFixtures(mesh: WorldMesh) {
  mesh.batch("solid", { x: -60.5, z: 466 });
  // School installation specification, p. 16. Public footage does not resolve
  // the currently displayed content, so model the screen in its resting color.
  mesh.box(paulWall, 5.55, 6.25, -0.18, 6, 4, 0.30, 0x434844);
  mesh.quad(paulWall(2.85, 6.50, -0.335), paulWall(2.85, 10, -0.335),
    paulWall(8.25, 10, -0.335), paulWall(8.25, 6.50, -0.335), 0x262f32);

  for (const { along, offset } of noticeboards) {
    // SYU VR F shows a low hedge under each board with the stairs open between.
    mesh.box(paulWall, along, 0.04, offset, boardWidth, 0.16, hedgeDepth, 0xb7b2a2);
    for (let i = -3; i <= 3; i++) {
      mesh.box(paulWall, along + i * boardWidth / 7, 0.20, offset, boardWidth / 7,
        i % 2 ? 0.38 : 0.42, hedgeDepth, i % 2 ? 0x6d893e : 0x779245);
    }
    for (const side of [-1, 1]) {
      mesh.box(paulWall, along + side * 2.66, 0.055, offset, 0.11, 1.98, 0.14, 0xdbdcce);
    }
    mesh.box(paulWall, along, 0.72, offset, boardWidth, 1.12, 0.14, 0xb8bdb3);
    const front = offset - 0.074;
    for (const bay of [-1, 0, 1]) {
      const center = along + bay * 1.88;
      mesh.quad(paulWall(center - 0.9, 0.77, front), paulWall(center - 0.9, 1.78, front),
        paulWall(center + 0.9, 1.78, front), paulWall(center + 0.9, 0.77, front), 0x858e89);
    }
    const west = along - 3.07, east = along + 3.07;
    const spring = 1.98, crest = 2.21, eave = 0.66;
    const a = paulWall(west, spring, offset - eave), b = paulWall(east, spring, offset - eave);
    const c = paulWall(west, crest, offset), d = paulWall(east, crest, offset);
    const e = paulWall(west, spring, offset + eave), f = paulWall(east, spring, offset + eave);
    mesh.quad(a, c, d, b, 0x427951);
    mesh.quad(c, e, f, d, 0x326447);
    mesh.triangle(a, e, c, 0x406e50);
    mesh.triangle(b, d, f, 0x406e50);
  }

  for (const { x, z, radius } of bollards) {
    mesh.batch("solid", { x, z });
    mesh.column([x, 0.023, z], [x, 0.67, z], radius, radius, 0xb7bcb6, 8, false);
    mesh.column([x, 0.67, z], [x, 0.708, z], radius, radius, 0x975b34, 8, false);
    mesh.column([x, 0.708, z], [x, 0.765, z], radius, 0.072, 0xe1e2d9, 8);
  }
  mesh.batch("solid", guide);
  const sign = frame(guide.x, guide.z, 0.47);
  mesh.box(sign, 0, 0.055, 0, 0.32, 2.88, 0.19, 0x204b96);
  mesh.box(sign, 0, 2.935, 0, 0.32, 0.042, 0.19, 0xc1ccca);
  drawSouthFixtures(mesh);
}
