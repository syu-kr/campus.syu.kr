import type { Frame, WorldMesh } from "./worldMesh";

// Viewed across the lawn, the ramp opening lines up with a tree seat. The
// February 2019 and 2026 views and June 2026 view show seating on both sides.
// Keep the aisle in front of the seats clear. Dimensions are photo estimates.
export const libraryDeckSurface = { height: 0.48, back: 4.32 };
const floorY = libraryDeckSurface.height;
const sideSeats = [
  { u: -37.03, v: 3.43, width: 3.35, depth: 0.47 },
  { u: -28.84, v: 3.43, width: 3.15, depth: 0.47 },
];
const treeSeat = { u: -33.1, v: 3.12, width: 1.67, depth: 1.61 };
const screen = { u: -32.7, v: libraryDeckSurface.back - 0.07, width: 13.30, depth: 0.14 };
export const libraryDeckFixtures = [...sideSeats, treeSeat, screen];

export function libraryDeckTree(at: Frame) {
  const [x, , z] = at(treeSeat.u, floorY, treeSeat.v);
  return { x, z, height: 9.2, radius: 0.24, pine: false };
}

export function drawLibraryDeckRest(mesh: WorldMesh, at: Frame) {
  const wood = 0x775843, legs = 0x50483c;
  const seatBase = floorY + 0.36;
  for (const { u, v, width, depth } of sideSeats) {
    for (const offset of [-0.35, 0.35]) mesh.box(at, u + offset * width, floorY, v, 0.12, 0.36, depth - 0.09, legs);
    for (const offset of [-0.25, 0.25]) mesh.box(at, u, seatBase, v + offset * depth, width, 0.09, depth / 2 - 0.014, wood);
  }
  const { u, v, width, depth } = treeSeat;
  const slat = 0.34;
  for (const side of [-1, 1]) {
    mesh.box(at, u, seatBase, v + side * (depth - slat) / 2, width, 0.10, slat, wood);
    mesh.box(at, u + side * (width - slat) / 2, seatBase, v, slat, 0.10, depth - 2 * slat, wood);
    mesh.box(at, u + side * width * 0.31, floorY, v, 0.13, 0.36, depth - 0.28, legs);
  }

  mesh.box(at, screen.u, floorY, screen.v, screen.width, 1.48, screen.depth, 0x665043);
  // A lighter band of horizontal slats is visible above the darker screen in June.
  for (const y of [2.00, 2.10, 2.20]) mesh.box(at, screen.u, y, screen.v, screen.width, 0.055, 0.095, 0xaaa99c);
  for (let offset = -6.55; offset <= 6.56; offset += 1.31) {
    mesh.box(at, screen.u + offset, 1.94, screen.v, 0.065, 0.315, screen.depth, 0x6d655a);
  }
}
