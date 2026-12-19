import { insideRing } from "./groundMovement";
import { drawParkingLine } from "./parkingMarkings";
import { scienceTwoAnnexSidewalk } from "./scienceTwoAnnex";
import { scienceTwoWestSidewalk } from "./scienceTwoEntrance";
import { drawScienceTwoGarden, scienceTwoGardenPavementHeight } from "./scienceTwoGarden";
import { drawScienceTwoRotary, scienceTwoRotaryPavementHeight } from "./scienceTwoRotary";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

type Point = readonly [x: number, z: number];

// The monument and pole line are matched across the June 2026 views
// 1212021314 (toward the library garden) and 1212021306 (from the east).
const monument = { x: -90.2, z: 566.7 };
const stoneYaw = -Math.PI / 4;
const stone = frame(monument.x, monument.z, stoneYaw);
const flagpoles = [{ x: -92.2, z: 562.2 }, { x: -85.2, z: 564.9 }, { x: -78.2, z: 567.5 }];
const stoneRight: [number, number] = [-Math.cos(stoneYaw), Math.sin(stoneYaw)];
export const eastStreetLabels: WorldLabel[] = ["여호와께서여기까지", "우리를도우셨다"].flatMap((text, column) =>
  [...text].map((letter, i) => ({
    text: letter, center: stone(column ? 0.22 : -0.19, 2.00 - 0.18 * i, 0.38),
    groundAnchor: monument, right: stoneRight, width: 0.165, height: 0.16,
    color: "#24231e", font: "serif",
  })));

export const eastStreetFootprints = [{
  points: [[-0.72, -0.43], [-0.72, 0.40], [0.67, 0.40], [0.67, -0.43]].map(([u, v]) => {
    const [x, , z] = stone(u, 0, v);
    return { x, z };
  }),
}];

function gardenMonument(mesh: WorldMesh) {
  mesh.batch("solid", monument);
  mesh.box(stone, 0, 0, 0, 1.62, 0.15, 0.91, 0xbfbbae);
  const profiles = [[0.15, 0.68, 0.32], [0.51, 0.66, 0.37], [1.60, 0.59, 0.36], [2.15, 0.52, 0.33], [2.37, 0.38, 0.24], [2.46, 0.13, 0.09]];
  const rings = profiles.map(([y, w, d]) => [
    stone(-w, y, -d * 0.6), stone(-w, y, d * 0.42), stone(-w * 0.63, y, d), stone(w * 0.63, y, d),
    stone(w, y, d * 0.45), stone(w, y, -d * 0.7), stone(w * 0.46, y, -d), stone(-w * 0.48, y, -d),
  ]);
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1], b = rings[i];
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      mesh.quad(a[j], b[j], b[k], a[k], j === 2 ? 0xe3e1d3 : 0xcecbbd);
    }
  }
  const top = rings[rings.length - 1];
  for (let i = 1; i < top.length - 1; i++) mesh.triangle(top[0], top[i + 1], top[i], 0xe2dfd2);
  for (const { x, z } of flagpoles) {
    mesh.batch("solid", { x, z });
    mesh.column([x, 0, z], [x, 0.19, z], 0.18, 0.14, 0xbcbdb5, 6);
    mesh.column([x, 0.18, z], [x, 7.80, z], 0.065, 0.041, 0xaab4b5, 7);
    mesh.column([x, 7.77, z], [x, 7.89, z], 0.059, 0.035, 0xc8cdca, 7);
  }
}

function point(at: Frame, u: number, v: number): Point {
  const [x, , z] = at(u, 0, v);
  return [x, z];
}

// The west facade walk follows the two Science 2 sections visible in June
// 2026 pano 1212021077. Entrances and the setback between the blocks stay open.
const scienceWalk = [scienceTwoWestSidewalk, ...scienceTwoAnnexSidewalk];
const scienceWalkY = 0.125;
export function eastStreetPavementHeight(x: number, z: number) {
  const rotary = scienceTwoRotaryPavementHeight(x, z);
  if (rotary) return rotary;
  const garden = scienceTwoGardenPavementHeight(x, z);
  if (garden) return garden;
  if (x < 0 || x > 14 || z < 529 || z > 585) return 0;
  return scienceWalk.some(ring => insideRing(x, z, ring)) ? scienceWalkY : 0;
}

function scienceStreet(mesh: WorldMesh) {
  mesh.batch("ground");
  for (const ring of scienceWalk) {
    mesh.floor(ring, scienceWalkY, 0xcfc7b6);
    const [, , a, b] = ring;
    mesh.quad([a.x, 0.023, a.z], [a.x, scienceWalkY, a.z], [b.x, scienceWalkY, b.z], [b.x, 0.023, b.z], 0xa5a193);
    drawParkingLine(mesh, [a.x, a.z], [b.x, b.z], scienceWalkY + 0.009, 0xc9a652, 0.14);
  }
  // The parking crossing beside Ezra's east door is away from the rotary.
  const start = [-14.35, 579.70], dx = 11.3, dz = 3.66, length = Math.hypot(dx, dz);
  const acrossX = -dz / length * 1.01, acrossZ = dx / length * 1.01;
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9, x = start[0] + dx * t, z = start[1] + dz * t;
    drawParkingLine(mesh, [x - acrossX, z - acrossZ], [x + acrossX, z + acrossZ], 0.060, 0xeae8de, 0.49);
  }
  const speed = frame(3.7, 546.7, -0.31);
  const yellow = 0xe7b749, white = 0xe8e4d6, y = 0.058;
  for (let i = 0; i < 36; i++) {
    const at = (step: number) => {
      const angle = Math.PI * step / 18;
      return point(speed, Math.cos(angle) * 1.29, Math.sin(angle) * 1.80);
    };
    drawParkingLine(mesh, at(i), at(i + 1), y, yellow, 0.13);
  }
  for (let u = -2.17; u <= 1.9; u += 0.72) {
    mesh.quad(speed(u, y, 2.10), speed(u + 0.25, y, 2.78),
      speed(u + 0.52, y, 2.78), speed(u + 0.26, y, 2.10), yellow);
  }
  const digit = (segments: readonly (readonly [number, number])[], offset: number) => {
    for (let i = 1; i < segments.length; i++) {
      const [u0, v0] = segments[i - 1], [u1, v1] = segments[i];
      drawParkingLine(mesh, point(speed, offset + u0, v0), point(speed, offset + u1, v1), y, white, 0.13);
    }
  };
  digit([[0.02, 0.64], [0.13, 0.91], [0.59, 0.91], [0.68, 0.66], [0.59, 0.24],
    [0.06, -0.55], [0.06, -0.90], [0.68, -0.90]], -0.88);
  digit([[0.08, -0.90], [0, -0.69], [0, 0.68], [0.12, 0.91], [0.55, 0.91], [0.67, 0.67],
    [0.67, -0.68], [0.54, -0.90], [0.08, -0.90]], 0.11);
}

export function drawEastStreetDetails(mesh: WorldMesh) {
  scienceStreet(mesh);
  drawScienceTwoRotary(mesh);
  drawScienceTwoGarden(mesh);
  gardenMonument(mesh);
}
