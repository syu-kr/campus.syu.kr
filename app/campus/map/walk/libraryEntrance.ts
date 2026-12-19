import type { WorldPoint } from "./campusWorld";
import { roundedCrown } from "./eastPlanting";
import { pavingAlong } from "./pavementFinish";
import { libraryBuilding } from "./centralBuildingGeometry";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";
import { drawLibraryDeckRest, libraryDeckFixtures, libraryDeckSurface, libraryDeckTree } from "./libraryDeckRest";
import { drawLibraryRecessWall } from "./libraryRecessWall";
import { librarySouthFrame, librarySouthStairs, librarySouthYaw } from "./librarySouthFacade";

export { librarySouthFrame } from "./librarySouthFacade";

// The west entrance faces Centennial Memorial Hall (VR 24_1). The September
// 2026 school photograph shows another entrance on the south side of the same
// atrium. Detailed stair and porch dimensions come from the photo fits.
const corner = libraryBuilding.points[10], westReturn = libraryBuilding.points[11];
const yaw = Math.atan2(westReturn.z - corner.z, corner.x - westReturn.x);
const west = frame(corner.x, corner.z, yaw);
export const libraryShadeTree = libraryDeckTree(west);
const south = librarySouthFrame;
const stone = 0xc7c4b4, brick = 0x9c6f60, asphalt = 0x93918a;
const upper = 1.2;

type Patch = { left: number; right: number; front: number; back: number; frontY: number; backY: number };
const point = (at: Frame, right: number, forward: number): WorldPoint => {
  const [x, , z] = at(right, 0, forward);
  return { x, z };
};
function local(x: number, z: number, angle: number) {
  const dx = x - corner.x, dz = z - corner.z;
  return { u: dx * Math.cos(angle) - dz * Math.sin(angle), v: dx * Math.sin(angle) + dz * Math.cos(angle) };
}

const westDoorX = -15.0;
const plazaWalks: Patch[] = [
  // The zebra ends at a flush opening between the roadside planting strips.
  { left: -32.25, right: -28.75, front: -10.77, back: -7.12, frontY: 0.026, backY: 0.04 },
  { left: -38.45, right: -0.55, front: -7.12, back: -4.2, frontY: 0.04, backY: 0.05 },
  { left: -25.8, right: -0.55, front: -4.2, back: -0.04, frontY: 0.05, backY: 0.065 },
];
const rampX = -33.2;
const rampWalk: Patch = { left: -34.35, right: -32.05, front: -4.25, back: 0.6, frontY: 0.05, backY: libraryDeckSurface.height };
const sideDeck: Patch = { left: -39.4, right: -26.0, front: rampWalk.back, back: libraryDeckSurface.back,
  frontY: libraryDeckSurface.height, backY: libraryDeckSurface.height };
const westEntrance = { at: west, center: westDoorX, count: 8, front: -3.98, width: 12.1, landing: 9.5, run: 2.77 };

const westLanding = point(west, westDoorX, -0.63);
const crossingStart = { x: -131.9, z: 504.8 };
export const libraryEntrance = {
  start: { ...crossingStart, yaw: 92 * Math.PI / 180, pitch: -0.035 },
  door: westLanding,
  approach: [
    crossingStart, { x: -121.5, z: 508.4 }, { x: -118.9, z: 509.3 },
    point(west, -30.55, -7.4), point(west, -28.6, -5.6),
    point(west, westDoorX, -5.6), point(west, westDoorX, -2.95), westLanding,
  ],
  ramp: [point(west, rampX, -5.15), point(west, rampX, -3.3), point(west, rampX, 0.34), point(west, rampX, 1.68)],
  south: [point(south, librarySouthStairs.door.u, -7.1), point(south, librarySouthStairs.door.u, -4.3),
    point(south, librarySouthStairs.door.u, librarySouthStairs.door.v)],
};

function panel(mesh: WorldMesh, at: Frame, patch: Patch, color: number, sides = false) {
  const { left, right, front, back, frontY, backY } = patch;
  const A = at(left, frontY, front), B = at(left, backY, back);
  const C = at(right, backY, back), D = at(right, frontY, front);
  mesh.quad(A, B, C, D, color);
  if (!sides) return;
  mesh.quad(at(left, 0, front), at(left, 0, back), B, A, color);
  mesh.quad(D, C, at(right, 0, back), at(right, 0, front), color);
}

function drawRampPaving(mesh: WorldMesh) {
  const { left, right, front, back, frontY, backY } = rampWalk;
  panel(mesh, west, rampWalk, 0xf0c8ad, true);
  const inlay = (a: number, b: number, from: number, to: number, color: number) => {
    const y = (v: number) => frontY + (backY - frontY) * (v - front) / (back - front) + 0.003;
    panel(mesh, west, {left: a, right: b, front: from, back: to, frontY: y(from), backY: y(to)}, color);
  };
  for (const [a, b] of [[left, left + 0.045], [right - 0.045, right]]) inlay(a, b, front, back, 0xcfc7b4);
  for (const [a, b] of [[left + 0.045, left + 0.24], [right - 0.24, right - 0.045]]) {
    inlay(a, b, front, back, 0xaf8e80);
  }
  // Four darker pavers remain visible along the centerline in February and June 2026.
  for (const fraction of [0.16, 0.39, 0.62, 0.85]) {
    const v = front + (back - front) * fraction;
    inlay(rampX - 0.29, rampX + 0.29, v - 0.18, v + 0.18, 0xb38c77);
  }
}

function patchHeight(u: number, v: number, patch: Patch) {
  const { left, right, front, back, frontY, backY } = patch;
  if (u < left || u > right || v < front || v > back) return undefined;
  return frontY + (backY - frontY) * (v - front) / (back - front);
}

function entranceSteps(entrance: typeof westEntrance): Patch[] {
  const { center, width, landing, front, count, run } = entrance;
  const treadDepth = run / count;
  return [...Array.from({ length: count }, (_, i) => {
    const half = width / 2 + (landing - width) / 2 * i / (count - 1);
    const y = upper * (i + 1) / count;
    return { left: center - half, right: center + half, front: front + i * treadDepth,
      back: front + (i + 1) * treadDepth, frontY: y, backY: y };
  }), { left: center - landing / 2, right: center + landing / 2, front: front + run, back: 0.07,
    frontY: upper, backY: upper }];
}

const westTreads = entranceSteps(westEntrance);
const westSurfaces = [...plazaWalks, rampWalk, sideDeck, ...westTreads];
const { base: southBase, landing: southLanding, count: southCount } = librarySouthStairs;
const southTreads: Patch[] = Array.from({ length: southCount }, (_, i) => {
  const a = i / southCount, b = (i + 1) / southCount;
  const height = southBase.height + (southLanding.height - southBase.height) * b;
  // The site's left ends step back faster than the ends along the right-hand planter.
  return { left: southBase.left + (southLanding.left - southBase.left) * a,
    right: southBase.right + (southLanding.right - southBase.right) * a,
    front: southBase.v + (southLanding.v - southBase.v) * a,
    back: southBase.v + (southLanding.v - southBase.v) * b, frontY: height, backY: height };
});
southTreads.push({ left: southLanding.left, right: southLanding.right, front: southLanding.v, back: 0.055,
  frontY: southLanding.height, backY: southLanding.height });

export function libraryEntranceHeight(x: number, z: number) {
  let support: number | undefined;
  for (const [angle, patches] of [[yaw, westSurfaces], [librarySouthYaw, southTreads]] as const) {
    const { u, v } = local(x, z, angle);
    for (const patch of patches) {
      const height = patchHeight(u, v, patch);
      if (height !== undefined) support = Math.max(support ?? height, height);
    }
  }
  return support;
}

type Fixture = { at: Frame; u: number; v: number; width: number; depth: number };
// The front rails leave the path open; the side rails reach the screened seating area.
const railThickness = 0.10;
const railFront = sideDeck.front + railThickness / 2;
const sideDepth = sideDeck.back - railFront;
const deckRails: Fixture[] = [
  { at: west, u: (sideDeck.left + rampWalk.left) / 2, v: railFront, width: rampWalk.left - sideDeck.left, depth: railThickness },
  { at: west, u: (rampWalk.right + sideDeck.right) / 2, v: railFront, width: sideDeck.right - rampWalk.right, depth: railThickness },
  ...[sideDeck.left + railThickness / 2, sideDeck.right - railThickness / 2].map(u => ({
    at: west, u, v: railFront + sideDepth / 2, width: railThickness, depth: sideDepth,
  })),
];
const fixtures: Fixture[] = [
  { at: west, u: -3.95, v: -0.12, width: 6.1, depth: 3.7 }, // Memorial lettering on the corner wall.
  { at: west, u: -24.1, v: -2.75, width: 3.4, depth: 2.9 }, // Brick planter and clipped hedge.
  { at: west, u: -20.76, v: -2.46, width: 0.13, depth: 2.05 }, // West exterior handrail.
  { at: south, u: 3.39, v: -0.92, width: 6.58, depth: 2.68 }, // South display block.
  { at: south, u: 7.95, v: -0.68, width: 2.56, depth: 1.44 }, // Low base beneath the bank's glazing.
  { at: south, u: 21.04, v: -1.81, width: 3.06, depth: 1.77 }, // Brick planter east of the stair.
  { at: south, u: 19.48, v: -2.40, width: 0.10, depth: 2.58 }, // South exterior handrail.
  ...deckRails,
  ...libraryDeckFixtures.map(fixture => ({ at: west, ...fixture })),
];
export const libraryEntranceFootprints = fixtures.map(({ at, u, v, width, depth }) => ({
  points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => point(at, u + i * width / 2, v + j * depth / 2)),
}));
export const libraryEntranceLabels: WorldLabel[] = [
  { text: "중앙도서관", center: west(-4.25, 8.66, -0.065), right: [Math.cos(yaw), -Math.sin(yaw)],
    width: 4.7, height: 0.49, color: "#f3eee1" },
  { text: "Central Library", center: west(-4.27, 8.14, -0.065), right: [Math.cos(yaw), -Math.sin(yaw)],
    width: 4.62, height: 0.30, color: "#eee9d9" },
  { text: "24", center: west(-1.15, 8.57, -0.065), right: [Math.cos(yaw), -Math.sin(yaw)],
    width: 0.86, height: 0.78, color: "#edbe68" },
  { text: "최태현 목사 기념 도서관", center: west(-3.95, 4.8, -2.0), right: [Math.cos(yaw), -Math.sin(yaw)],
    width: 4.7, height: 0.28, color: "#d4b783" },
];

function rail(mesh: WorldMesh, at: Frame, from: readonly [number, number, number],
  to: readonly [number, number, number], color: number, radius: number) {
  mesh.column(at(...from), at(...to), radius, radius, color, 6);
}

function drawDeckRail(mesh: WorldMesh, {at, u, v, width, depth}: Fixture) {
  const floor = sideDeck.frontY, wood = 0x584537;
  const across = width > depth, length = Math.max(width, depth);
  const postSpans = Math.ceil(length / 1.8), pickets = Math.ceil(length / 0.23);
  mesh.box(at, u, floor + 0.70, v, width, 0.075, depth, wood);
  mesh.box(at, u, floor + 0.39, v, width, 0.045, depth, wood);
  for (let i = 0; i <= postSpans; i++) {
    const offset = (length - railThickness) * (i / postSpans - 0.5);
    mesh.box(at, u + (across ? offset : 0), floor, v + (across ? 0 : offset),
      railThickness, 0.81, railThickness, wood);
  }
  // Lower balusters are flat strips visible from the path and the deck.
  for (let i = 1; i < pickets; i++) {
    const offset = length * (i / pickets - 0.5);
    const x = u + (across ? offset : 0), z = v + (across ? 0 : offset);
    const dx = across ? 0.025 : 0, dz = across ? 0 : 0.025;
    mesh.quad(at(x - dx, floor, z - dz), at(x - dx, floor + 0.4, z - dz),
      at(x + dx, floor + 0.4, z + dz), at(x + dx, floor, z + dz), 0x6b5543);
  }
}

function doorWall(mesh: WorldMesh, entrance: typeof westEntrance, tall: number) {
  const { at, center, landing: width } = entrance;
  const left = center - width / 2, right = center + width / 2;
  const face = (a: number, b: number, y0: number, y1: number, depth: number, color: number) =>
    mesh.quad(at(a, y0, depth), at(a, y1, depth), at(b, y1, depth), at(b, y0, depth), color);
  face(left - 0.34, right + 0.34, 0.10, tall + 0.24, -0.15, brick);
  face(left, right, upper, tall, -0.185, 0x497268);
  face(left, right, upper + 2.45, tall - 0.06, -0.199, 0x5b8180);
  for (let i = 1; i < 8; i++) {
    const u = left + width * i / 8;
    face(u - 0.042, u + 0.042, upper, tall, -0.218, 0x615c4f);
  }
  for (const height of [upper + 2.43, upper + 4.3]) {
    face(left, right, height, height + 0.075, -0.218, 0x817868);
  }
  const doorLeft = center - width / 8, doorRight = center + width / 8;
  face(doorLeft, doorRight, upper, upper + 2.43, -0.203, 0x335e55);
  for (const u of [doorLeft, center, doorRight]) face(u - 0.045, u + 0.045, upper, upper + 2.43, -0.235, 0x807765);
  face(doorLeft, doorRight, upper + 0.09, upper + 0.155, -0.24, 0x848073);
  for (const shift of [-1, 1]) {
    const handle = center + shift * 0.22;
    mesh.box(at, handle, upper + 0.88, -0.25, 0.039, 0.41, 0.056, 0xbfc7bc);
  }
}

function drawSteps(mesh: WorldMesh, at: Frame, treads: Patch[], bottom: number) {
  for (const [index, tread] of treads.entries()) {
    const width = tread.right - tread.left;
    mesh.box(at, (tread.left + tread.right) / 2, bottom, (tread.front + tread.back) / 2, width,
      tread.frontY - bottom, tread.back - tread.front, index % 2 ? stone : 0xccc9ba);
    panel(mesh, at, { ...tread, back: tread.front + 0.052, frontY: tread.frontY + 0.004, backY: tread.backY + 0.004 },
      0xdedbd0);
  }
}

export function drawLibraryEntrance(mesh: WorldMesh) {
  mesh.batch("solid", corner);
  mesh.withPaving(pavingAlong("asphalt", corner), () => {
    for (const patch of plazaWalks) panel(mesh, west, patch, asphalt);
  });
  drawRampPaving(mesh);
  panel(mesh, west, sideDeck, 0x756454, true);
  for (const railing of deckRails) drawDeckRail(mesh, railing);
  drawLibraryDeckRest(mesh, west);
  drawLibraryRecessWall(mesh);

  drawSteps(mesh, west, westTreads, 0.05);
  drawSteps(mesh, south, southTreads, southBase.height);
  doorWall(mesh, westEntrance, 7.18);

  // VR 24, facing the main entrance. The ivy climbs from the existing
  // planter onto the brick pier on the left. The right jamb has a blue sign.
  mesh.withFinish("greenery", () => {
    for (const [i, u] of [-25.03, -24.17, -23.18].entries()) {
      roundedCrown(mesh, west, [u, 1.14, -2.55], 0.72, 0.40, 1.14, i, true);
    }
    for (let i = 0; i < 8; i++) {
      const u = -21.32 + 0.27 * Math.sin(i * 1.84);
      roundedCrown(mesh, west, [u, 1.18 + i * 0.90, -0.26],
        0.95 - i * 0.064, 0.88, 0.34, i, true);
    }
  });
  mesh.box(west, -9.87, upper, -0.14, 0.36, 1.73, 0.15, 0x295782);
  for (const y of [2.23, 2.34, 2.45, 2.56, 2.67])
    mesh.quad(west(-9.94, y, -0.23), west(-9.94, y + 0.058, -0.23),
      west(-9.80, y + 0.058, -0.23), west(-9.80, y, -0.23), 0xe3e9e1);

  for (const fixture of fixtures.slice(0, 2)) {
    const memorial = fixture.u === -3.95;
    mesh.box(west, fixture.u, 0.045, fixture.v, fixture.width, memorial ? 5.5 : 0.44, fixture.depth, brick);
    if (!memorial) mesh.box(west, fixture.u, 0.48, fixture.v + 0.25, fixture.width - 0.3, 0.57, fixture.depth - 0.55, 0x739057);
  }
  const plaque = fixtures[0];
  const faceV = plaque.v - plaque.depth / 2 - 0.003, left = plaque.u - plaque.width / 2;
  const right = plaque.u + plaque.width / 2;
  for (let row = 1; row <= 35; row++) {
    const y = 0.075 + row * 0.148;
    mesh.quad(west(left, y, faceV), west(left, y + 0.012, faceV), west(right, y + 0.012, faceV), west(right, y, faceV), 0xb39783);
    for (let u = left + (row % 2 ? 0.24 : 0.48); u < right - 0.01; u += 0.48) {
      mesh.quad(west(u, y - 0.136, faceV), west(u, y, faceV), west(u + 0.01, y, faceV), west(u + 0.01, y - 0.136, faceV), 0xad8f78);
    }
  }
  for (const [front, y] of [[southBase.v - 0.40, southBase.height + 0.01], [-0.85, southLanding.height + 0.009]]) {
    const u = librarySouthStairs.door.u;
    const dots = pavingAlong("tactileDots", point(south, u - 1.19, front), point(south, u - 1.19, front + 1));
    mesh.withPaving(dots, () => panel(mesh, south, { left: u - 1.19, right: u + 1.19, front, back: front + 0.29,
      frontY: y, backY: y }, 0xdcb151));
  }
  mesh.box(south, 21.04, southBase.height, -1.81, 3.06, 0.56, 1.77, brick);
  mesh.box(south, 21.04, 0.59, -1.81, 2.79, 0.29, 1.48, 0x7d9650);
  rail(mesh, south, [19.48, 0.85, -3.58], [19.48, 2.03, -1.15], 0xb4bbb3, 0.034);
  for (const [v, y] of [[-3.58, 0.14], [-2.48, 0.63], [-1.15, 1.21]]) {
    mesh.box(south, 19.48, y, v, 0.049, 0.79, 0.049, 0x9da69d);
  }

  rail(mesh, west, [-20.76, 0.77, -3.54], [-20.76, 1.76, -1.44], 0xb9bcb5, 0.036);
  for (const [v, y] of [[-3.46, 0.26], [-2.45, 0.62], [-1.47, 0.97]]) {
    mesh.box(west, -20.76, y, v, 0.043, 0.66, 0.043, 0xaaafa9);
  }
}
