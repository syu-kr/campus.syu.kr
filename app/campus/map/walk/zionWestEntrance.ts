import { frontFace } from "./campusLandmarks";
import { roundedCrown } from "./eastPlanting";
import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { frame, type WorldMesh } from "./worldMesh";

// February Naver bIFUK1MTsldJP8yaoYImWg shows the 2026 alley and west door.
// June Kakao 1212020558 shows the brick path, stairs and a short handrail.
// Fit the surfaces to the 2025 aerial image. Stair dimensions are photo estimates.
const origin = { x: -320.70, z: 606.8 };
const at = frame(origin.x, origin.z);
const street = 0.042, footwayY = street + 0.035;
const laneLeft = -2.65, laneRight = 2.46, laneStart = -7.15, laneEnd = 29.15;
const footwayEnd = 17.8, footwayNear = -1.18, footwayFar = 1.18;
const porchLeft = 2.88, porchRight = 4.55, stairToe = 12.27, stairHead = 14.55, doorFace = 16.0;
const returnRight = 8.36, returnBack = 19.1;
const steps = 6, tread = (stairHead - stairToe) / steps, rise = 0.14, stairY = 0.25, landing = stairY + steps * rise;
const doorU = 3.57, screenU = -2.98;

const point = (u: number, v: number): WorldPoint => ({ x: origin.x + u, z: origin.z + v });
const start = { ...point(12.0, 0), yaw: -Math.PI / 2, pitch: -0.055 };
const door = point(doorU, doorFace - 0.42);
const laneY = (v: number) => street + Math.max(0, v - footwayFar) * 0.012;
const pathY = (v: number) => footwayY + (stairY - footwayY) * (v - footwayFar) / (stairToe - footwayFar);

export const zionWestEntrance = {
  start, door,
  approach: [start, point(doorU, 0), point(doorU, stairToe - 0.2), door],
};

export function zionWestEntranceHeight(x: number, z: number) {
  const u = x - origin.x, v = z - origin.z;
  if (u >= porchLeft && u <= porchRight && v >= footwayFar && v <= doorFace + 0.03) {
    if (v < stairToe) return pathY(v);
    if (v >= stairHead) return landing;
    return stairY + (Math.floor((v - stairToe) / tread) + 1) * rise;
  }
  if (u >= laneLeft && u <= laneRight && v >= laneStart && v <= laneEnd) return laneY(v);
  if (u > laneRight && u <= footwayEnd && v >= footwayNear && v <= footwayFar) return footwayY;
}

function footprint(left: number, right: number, near: number, far: number) {
  return { points: [point(left, near), point(left, far), point(right, far), point(right, near)] };
}

export const zionWestFootprints = [
  footprint(porchLeft, returnRight, doorFace - 0.06, returnBack),
  footprint(porchLeft - 0.07, porchLeft + 0.22, stairToe + 0.2, doorFace + 0.26),
  footprint(laneRight, porchLeft, footwayFar + 0.18, stairToe),
  footprint(screenU - 0.06, screenU + 0.06, 1.5, 18.2),
  footprint(-3.90, 4.02, laneEnd - 0.20, laneEnd + 0.45),
];

export function drawZionWestEntrance(mesh: WorldMesh) {
  const paving = (left: number, right: number, near: number, far: number, low: number, high: number, color: number) =>
    mesh.quad(at(left, low, near), at(left, high, far), at(right, high, far), at(right, low, near), color);

  mesh.batch("ground");
  const asphalt = 0x8f8b85, brick = 0xa9806e;
  mesh.withPaving(pavingAlong("asphalt", origin), () => {
    paving(laneLeft, laneRight, laneStart, footwayFar, street, street, asphalt);
    paving(laneLeft, laneRight, footwayFar, laneEnd, street, laneY(laneEnd), asphalt);
  });
  mesh.withPaving(pavingAlong("brick", origin, point(1, 0)), () => {
    paving(laneRight, footwayEnd, footwayNear, footwayFar, footwayY, footwayY, brick);
  });
  for (const u of [-2.38, -1.43, -0.48, 0.47, 1.42]) {
    paving(u, u + 0.48, -0.76, 0.76, street + 0.006, street + 0.006, 0xe8e5dd);
  }
  paving(laneRight, porchLeft, footwayFar, stairToe, street + 0.10, laneY(stairToe) + 0.10, 0x969772);
  mesh.quad(at(laneRight, street, footwayFar), at(laneRight, street + 0.10, footwayFar),
    at(laneRight, laneY(stairToe) + 0.10, stairToe), at(laneRight, laneY(stairToe), stairToe), 0xaaa295);
  mesh.withPaving(pavingAlong("brick", origin), () => {
    paving(porchLeft, porchRight, footwayFar, stairToe, footwayY, stairY, brick);
  });
  for (let i = 0; i < steps; i++) {
    const v = stairToe + i * tread, y = stairY + (i + 1) * rise;
    paving(porchLeft, porchRight, v, v + tread, y, y, 0xbdb8ac);
    frontFace(at, mesh, porchLeft, porchRight, y - rise, y, v, 0x9e9d94);
    mesh.quad(at(porchLeft, laneY(v), v), at(porchLeft, y, v), at(porchLeft, y, v + tread),
      at(porchLeft, laneY(v + tread), v + tread), 0xa9a598);
  }
  paving(porchLeft, porchRight, stairHead, doorFace + 0.03, landing, landing, 0xbdb8ac);

  mesh.batch("solid", origin);
  // February 2026 Naver 16° / 339° / 348°. A low clipped hedge
  // follows the narrow, already raised bed east of the alley crossing.
  mesh.withFinish("greenery", () => {
    const middle = (laneRight + porchLeft) / 2;
    for (const v of [2.40, 4.53, 6.66, 8.79, 10.92]) {
      roundedCrown(mesh, at, [middle, laneY(v) + 0.36, v], 0.19, 0.32, 1.16, v, true);
    }
  });
  const concrete = 0xcac5b9, trim = 0x737874;
  // The photographed porch sits outside the main mapped wall. Its enclosed
  // return ties the door panel to the dormitory without opening a second path.
  mesh.box(at, (porchLeft + returnRight) / 2, 0, (doorFace + returnBack) / 2 + 0.035,
    returnRight - porchLeft, landing + 2.54, returnBack - doorFace, concrete);
  const railX = porchLeft + 0.06, railLow = stairY + 0.92, railHigh = landing + 0.78;
  for (const [v, y] of [[stairToe + 0.13, railLow], [stairHead - 0.10, railHigh]]) {
    mesh.box(at, railX, y - 0.78, v, 0.034, 0.78, 0.034, 0xc3c3b9);
  }
  mesh.quad(at(railX, railLow, stairToe + 0.13), at(railX, railHigh, stairHead - 0.10),
    at(railX, railHigh + 0.032, stairHead - 0.10), at(railX, railLow + 0.032, stairToe + 0.13), 0xc6c7bd);
  mesh.box(at, doorU, landing, doorFace + 0.13, 2.08, 2.4, 0.28, trim);
  for (const u of [doorU - 0.46, doorU + 0.46]) {
    frontFace(at, mesh, u - 0.42, u + 0.42, landing + 0.05, landing + 2.23, doorFace - 0.025, 0x3c5050);
  }
  for (const u of [doorU - 0.16, doorU + 0.16]) {
    frontFace(at, mesh, u - 0.021, u + 0.021, landing + 0.96, landing + 1.34, doorFace - 0.04, 0xc3c3b9);
  }
  mesh.box(at, porchLeft + 0.125, landing, stairHead + 1.11, 0.25, 2.89, 0.82, concrete);
  // Winter alley view bIFUK1MTsldJP8yaoYImWg. The hood is rounded,
  // with a dark end face. Keep the same clear height over the landing.
  const arch = (i: number, depth: number) => at(doorU - 1.08 * Math.cos(i * Math.PI / 8),
    landing + 2.42 + 0.84 * Math.sin(i * Math.PI / 8), depth);
  const tip = doorFace - 0.83;
  for (let i = 0; i < 8; i++) {
    mesh.quad(arch(i, tip), arch(i, doorFace + 0.12), arch(i + 1, doorFace + 0.12), arch(i + 1, tip), 0x3a4245);
    mesh.triangle(at(doorU, landing + 2.42, tip), arch(i, tip), arch(i + 1, tip), 0x333c3e);
  }

  mesh.quad(at(screenU, laneY(1.5), 1.5), at(screenU, laneY(18.2), 18.2),
    at(screenU, laneY(18.2) + 1.48, 18.2), at(screenU, laneY(1.5) + 1.48, 1.5), 0x896950);
  // Narrow upright slats are visible above and beside the hedge in both seasons.
  for (let v = 1.54; v < 18.14; v += 0.17) {
    mesh.quad(at(screenU + 0.015, laneY(v), v), at(screenU + 0.015, laneY(v + 0.04), v + 0.04),
      at(screenU + 0.015, laneY(v + 0.04) + 1.47, v + 0.04), at(screenU + 0.015, laneY(v) + 1.47, v), 0x5b4539);
  }
  mesh.box(at, 0.06, 0, laneEnd + 0.23, 7.9, laneY(laneEnd) + 1.49, 0.49, 0xa59e90);
}
