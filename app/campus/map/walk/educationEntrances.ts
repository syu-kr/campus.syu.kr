import geometry from "./campus-geometry.json";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { drawEducationCorner, educationCornerBed } from "./educationCorner";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// The school VR and 2026 roadviews show a shared brick building. The west
// porch and the road-facing kindergarten porch belong to different floors.
export const educationBuildingId = 1535572126;
const { nodes } = geometry.buildings.find(({ id }) => id === educationBuildingId)!;
const [west, north] = nodes.map(([, x, z]) => ({ x, z }));
// VWorld dt_d010/dt_d162, January 1999, B1/3F. The 14.78 m height is
// applied to the visible brick tower; the June 2026 views show lower eaves.
const surveyOutline = [
  [49.55, 497.04], [49.43, 497.91], [49.51, 499], [49.79, 499.88], [50.31, 500.81], [51.19, 501.66],
  [54.04, 503.17], [49.18, 510.51], [52.66, 513.27], [52.67, 515.01], [54.65, 514.56], [64.73, 520.93],
  [65.71, 519.65], [71.78, 523.65], [71.04, 524.94], [88.3, 536.51], [89.59, 536.7], [90.44, 536.63],
  [91.07, 536.58], [91.83, 536.24], [92.49, 535.69], [93.09, 534.76], [93.64, 533.6], [93.72, 532.84],
  [93.68, 532.02], [93.54, 531.19], [93.16, 530.45], [92.46, 529.57], [90.36, 528.48], [90.82, 527.8],
  [92.08, 528.49], [97.51, 519.84], [63.04, 498.25], [61.8, 500.49], [53.72, 494.95], [52.84, 494.76],
  [52.16, 494.9], [51.43, 495.15], [50.15, 496.09],
].map(([x, z]) => ({ x, z }));
export const educationBuilding = { id: educationBuildingId, height: 14.78, points: surveyOutline };
const height = 11.25;
const length = Math.hypot(north.x - west.x, north.z - west.z);
const longYaw = Math.atan2(north.x - west.x, north.z - west.z);
const streetYaw = longYaw + Math.PI / 2;
const street = frame(north.x, north.z, streetYaw);
const forecourtFinish = pavingAlong("asphalt", north);
const walkFinish = pavingAlong("brick", north, point(street, 0, 1));
const warningFinish = pavingAlong("tactileDots", north, point(street, 0, 1));
const guideFinish = pavingAlong("tactileBars", north, point(street, 0, 1));
const porchEdge = length - 13.7, porchSetback = 2.95;
const adultOrigin = point(street, length - 10.55, porchSetback);
const adult = frame(adultOrigin.x, adultOrigin.z, streetYaw);
const childCenter = length - 29.7;
const childOrigin = point(street, childCenter, 0);
const child = frame(childOrigin.x, childOrigin.z, streetYaw);
const childStoneFinish = pavingAlong("slab", childOrigin, point(child, 0, 1));
const apronY = 0.045, walkY = 0.13;
const brick = 0xa57563, teal = 0x70a6a0;
const grayStone = 0xbab8b0, redStone = 0xa67766;

function point(at: Frame, u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

function rectangle(at: Frame, left: number, right: number, near: number, far: number) {
  return [point(at, left, near), point(at, left, far), point(at, right, far), point(at, right, near)];
}

const porchCorner = point(street, porchEdge, 0);
const porchInner = point(street, porchEdge, porchSetback);
const porchEnd = point(street, length - 3.25, porchSetback);
// Retain the two street-facing thresholds, then follow the surveyed round
// returns and rear wall. The survey perimeter includes the covered approach.
const outerWalls = [...surveyOutline.slice(0, 7).reverse(), ...surveyOutline.slice(17).reverse()];
export const educationBuildingFootprint = { points: [north, porchCorner, porchInner, porchEnd, ...outerWalls] };

const apron = [point(street, -1.1, -13.13), point(street, -1.1, 0.03), porchCorner, porchInner,
  point(street, length + 0.4, porchSetback), point(street, length + 3.7, -6.65),
  // At the southwest end the curb rounds the rotary and rejoins the straight
  // school-road frontage. The former straight corner covered the exit lane.
  { x: 35.90, z: 515.38 }, { x: 38.95, z: 518.71 }, { x: 43.29, z: 524.01 }];
const fenceV = -9.45;
const fenceRuns = [[1.15, childCenter - 3.7], [childCenter + 6.4, length - 1.62]];
const sidewalks = fenceRuns.map(([from, to], i) => [
  point(street, from - 0.74, -11.95), point(street, from - 0.47, -9.65), point(street, to + 0.50, -9.65),
  ...(i === 1 ? [{ x: 40.25, z: 516.97 }, { x: 38.95, z: 518.71 }, { x: 42.04, z: 522.48 }]
    : [point(street, to + 0.75, -11.89), point(street, to + 0.29, -12.42)]),
  point(street, from - 0.25, -12.42),
]);

// S14. The February view looking south shows the brick paving following
// the outside kerb of the rotary, well west of the curved building wall.
// Pair kerb and planting-side points so the mesh and step height agree.
export const cornerWalk = [
  [sidewalks[1][4], sidewalks[1][3]],
  ...[
    [35.90, 515.38, 38.65, 514.12],
    [34.69, 514.05, 37.45, 512.82],
    [33.49, 509.17, 36.57, 509.08],
    [34.05, 506.88, 37.01, 507.59],
    [35.73, 500.02, 38.40, 501.10],
    [39.65, 494.22, 41.65, 495.72],
    [49.85, 480.62, 51.85, 482.12],
    [52.10, 477.62, 54.10, 479.12],
  ].map(([x, z, ex, ez]) => [{ x, z }, { x: ex, z: ez }]),
];
export const educationCornerWalk = cornerWalk.map(([a, b]) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }));
const cornerPanels = cornerWalk.slice(1).map(([c, d], i) => [...cornerWalk[i], d, c]);

const adultU = 0, adultHalf = 2.26, adultCount = 5, adultRise = 0.15;
const adultToe = -3.52, adultHead = -2.03, adultTread = (adultHead - adultToe) / adultCount;
const adultLanding = apronY + adultCount * adultRise;
const adultColumn = adultU + adultHalf - 0.13;
const adultDoor = point(adult, adultU, -0.49);
const crossing = childCenter + 1.8;
// The original sidewalk approach runs along a fence. Start the map view
// at its opening, while keeping the upstream sidewalk in the walking route.
const adultGap = point(street, crossing, -11.08);
export const lifelongEntrance = {
  start: { ...adultGap, yaw: Math.atan2(adultDoor.x - adultGap.x, adultDoor.z - adultGap.z), pitch: 0.01 },
  door: adultDoor,
  approach: [point(street, childCenter + 9.4, -10.93), adultGap, point(street, crossing, -6.75),
    point(adult, adultU, -4.65), point(adult, adultU, -3.23),
    point(adult, adultU, -1.70), adultDoor],
};

const childRise = 0.135, childLanding = apronY + 3 * childRise;
const steps = Array.from({ length: 3 }, (_, step) => {
  const half = 4.12 - step * 0.15, toe = -3.65 + step * 0.34;
  const vertices = Array.from({ length: 9 }, (_, i) => {
    const side = (i - 4) / 4;
    return point(child, half * side, toe + 0.64 * side ** 2);
  });
  return [...vertices, point(child, half, -0.03), point(child, -half, -0.03)];
});
const ramps = [
  { toe: -6.0, head: -3.98, footDepth: -1.38, headDepth: -1.66 },
  { toe: 7.12, head: 3.98, footDepth: -1.93, headDepth: -1.63 },
];
const rampHalf = 0.81;
const childPost = 2.78;
const childApron = rectangle(child, -4.03, 4.03, -2.58, -0.03);
const childDoor = point(child, 0.13, -0.49);
const childStart = { ...point(street, childCenter - 5.21, -11.1), yaw: streetYaw + 0.41, pitch: 0.024 };
const childGap = point(street, childCenter - 1.32, -11.18);
const childEntry = point(street, childCenter - 1.32, -8.20);
export const kindergartenEntrance = {
  start: childStart,
  door: childDoor,
  approach: [childStart, childGap, childEntry, point(child, 0.13, -4.62),
    point(child, 0.13, -3.22), point(child, 0.13, -2.19), childDoor],
};

export const kindergartenRampApproaches = ramps.map(({ toe, head, footDepth, headDepth }) => [
  childStart, childGap, childEntry, point(child, toe + Math.sign(toe) * 0.65, -4.25),
  point(child, toe + Math.sign(toe) * 0.65, footDepth), point(child, (toe + head) / 2, (footDepth + headDepth) / 2),
  point(child, head * 0.88, headDepth), point(child, head * 0.88, -0.88), point(child, 0.13, -0.88), childDoor,
]);

function local(x: number, z: number, origin: WorldPoint, yaw: number) {
  const dx = x - origin.x, dz = z - origin.z;
  return [dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw)];
}

export function educationEntranceHeight(x: number, z: number) {
  if (x >= 33 && x <= 55 && z >= 477 && z <= 520 && cornerPanels.some(ring => insideRing(x, z, ring))) return walkY;
  if (x < 30 || x > 101 || z < 495 || z > 549) return;
  const [u, depth] = local(x, z, adultOrigin, streetYaw);
  if (Math.abs(u - adultU) <= adultHalf && depth >= adultToe && depth <= -0.02) {
    if (depth >= adultHead) return adultLanding;
    return apronY + adultRise * (Math.floor((depth - adultToe) / adultTread) + 1);
  }
  const [right, forward] = local(x, z, childOrigin, streetYaw);
  for (const { toe, head, footDepth, headDepth } of ramps) {
    const progress = (right - toe) / (head - toe);
    if (progress >= 0 && progress < 1 && Math.abs(forward - footDepth - (headDepth - footDepth) * progress) <= rampHalf)
      return apronY + (childLanding - apronY) * progress;
  }
  if (insideRing(x, z, childApron)) return childLanding;
  for (let i = steps.length - 1; i >= 0; i--)
    if (insideRing(x, z, steps[i])) return apronY + (i + 1) * childRise;
  if (sidewalks.some(ring => insideRing(x, z, ring))) return walkY;
  if (insideRing(x, z, apron)) return apronY;
}

const planterEnd = 5.1;
const adultPlanter = rectangle(adult, adultU + adultHalf, planterEnd, adultToe + 0.09, -0.04);
export const educationEntranceFootprints = [
  educationCornerBed,
  { points: adultPlanter },
  { points: rectangle(adult, adultU - adultHalf - 0.14, adultU - adultHalf + 0.01, adultToe, -0.05) },
  { points: rectangle(adult, adultColumn - 0.24, adultColumn + 0.24, -2.47, -1.99) },
  ...[-childPost, childPost].map(u => ({ points: rectangle(child, u - 0.2, u + 0.2, -1.97, -1.55) })),
  ...fenceRuns.map(([a, b]) => ({ points: rectangle(street, a, b, fenceV - 0.05, fenceV + 0.05) })),
  ...ramps.flatMap(({ toe, head, footDepth, headDepth }) => [-rampHalf, rampHalf].map(offset => ({ points: [
    point(child, toe, footDepth + offset - 0.035), point(child, toe, footDepth + offset + 0.035),
    point(child, head, headDepth + offset + 0.035), point(child, head, headDepth + offset - 0.035),
  ] }))),
];

function rail(mesh: WorldMesh, a: WorldPoint, b: WorldPoint, low: number, high: number, metal: number) {
  const pointOn = (t: number, y: number): [number, number, number] =>
    [a.x + t * (b.x - a.x), low + t * (high - low) + y, a.z + t * (b.z - a.z)];
  for (const t of [0, 0.5, 1]) mesh.column(pointOn(t, 0), pointOn(t, 0.81), 0.028, 0.028, metal, 5);
  for (const y of [0.39, 0.79])
    mesh.quad(pointOn(0, y - 0.024), pointOn(0, y), pointOn(1, y), pointOn(1, y - 0.024), metal);
}

function glassDoor(mesh: WorldMesh, at: Frame, u: number, y: number, width: number, trim: number) {
  frontFace(at, mesh, u - width / 2, u + width / 2, y, y + 2.17, -0.085, trim);
  for (const side of [-1, 1]) {
    const x = u + side * width / 4;
    frontFace(at, mesh, x - width * 0.22, x + width * 0.22, y + 0.12, y + 1.91, -0.093, 0x445e58);
    frontFace(at, mesh, x - width * 0.22, x + width * 0.22, y + 1.92, y + 2.10, -0.095, 0x678582);
    mesh.box(at, u + side * 0.105, y + 0.77, -0.112, 0.037, 0.31, 0.042, 0xb7b8ac);
  }
}

export const educationEntranceLabels: WorldLabel[] = [
  { text: "평생교육원", center: adult(adultU, 3.77, -2.57), right: [Math.cos(streetYaw), -Math.sin(streetYaw)],
    width: 1.52, height: 0.245, color: "#313b38" },
  { text: "삼육대학교 부속유치원", center: child(0, 2.99, -2.64), right: [Math.cos(streetYaw), -Math.sin(streetYaw)],
    width: 3.0, height: 0.29, color: "#3e3c24" },
];

export function drawEducationBuilding(mesh: WorldMesh) {
  const ring = educationBuildingFootprint.points;
  mesh.floor(ring, height, 0xadaca3);
  for (const [i, from] of ring.entries()) {
    const to = ring[(i + 1) % ring.length];
    const face = frame(from.x, from.z, -Math.atan2(to.z - from.z, to.x - from.x));
    const span = Math.hypot(to.x - from.x, to.z - from.z);
    frontFace(face, mesh, 0, span, 0, height, 0, brick);
    frontFace(face, mesh, -0.07, span + 0.07, height - 0.19, height + 0.02, -0.06, 0xc5c6b7);
    for (let u = 2.15; u < span - 1.25; u += 3.35) {
      if (from === north && Math.abs(u - childCenter) < 3.5) continue;
      if (from === porchInner && u < 10.0) continue;
      for (const y of [1.08, 4.28, 7.55]) {
        frontFace(face, mesh, u - 0.85, u + 0.85, y - 0.10, y + 1.34, -0.021, y < 1 ? 0xd1c9ba : 0x8f584c);
        frontFace(face, mesh, u - 0.74, u + 0.74, y, y + 1.21, -0.029, 0x678486);
        frontFace(face, mesh, u - 0.034, u + 0.034, y, y + 1.21, -0.038, 0xbab4a7);
        if (from !== north || Math.abs(u - childCenter) > 12.7) continue;
        frontFace(face, mesh, u - 0.74, u + 0.74, y + 0.79, y + 0.848, -0.047, 0xbab4a7);
        if (y < 2) {
          // 1212020946. Little gables cap the ground-floor windows only.
          mesh.triangle(face(u - 0.97, 2.38, -0.11), face(u, 2.95, -0.11), face(u + 0.97, 2.38, -0.11), 0xd3d6c8);
          mesh.triangle(face(u - 0.61, 2.5, -0.13), face(u, 2.84, -0.13), face(u + 0.61, 2.5, -0.13), 0x677672);
          for (const x of [u - 0.84, u + 0.76]) frontFace(face, mesh, x, x + 0.08, y, 2.38, -0.059, 0xd3d6c8);
        }
      }
    }
  }
  const towerRight = porchEdge - 0.07, towerLeft = towerRight - 3.55;
  const towerHeight = educationBuilding.height;
  mesh.box(street, (towerLeft + towerRight) / 2, height - 0.03, 1.75, 3.55, towerHeight - height, 3.5, brick);
  mesh.quad(street(towerLeft - 0.13, towerHeight, -0.13), street(towerLeft - 0.13, towerHeight, 3.63),
    street(towerRight + 0.14, towerHeight, 3.63), street(towerRight + 0.14, towerHeight, -0.13), teal);
  frontFace(street, mesh, towerRight - 1.2, towerRight - 0.01, 0.81, towerHeight - 0.16, -0.043, 0x638989);
  for (const y of [2.2, 3.81, 5.38, 6.88, 8.35, 9.58, 11.4, 13.0])
    frontFace(street, mesh, towerRight - 1.2, towerRight - 0.01, y, y + 0.055, -0.051, 0xa9b1a4);
  for (const y of [4.28, 7.55]) {
    frontFace(child, mesh, -2.87, 2.87, y, y + 1.64, -0.038, 0x557678);
    frontFace(child, mesh, -2.87, 2.87, y + 1.09, y + 1.16, -0.058, 0x414c4b);
    for (const x of [-2.01, -1.01, 0, 1.01, 2.01]) frontFace(child, mesh, x, x + 0.07, y, y + 1.64, -0.07, 0x414c4b);
  }
  for (const u of [-3.02, 3.02]) mesh.box(child, u, 2.87, -1.12, 0.27, 7.96, 0.29, teal);
  for (const y of [6.1, 10.56]) mesh.box(child, 0, y, -1.11, 6.32, 0.28, 0.33, teal);
  for (const u of [-2.9, -1.45, 0, 1.45, 2.9]) mesh.box(child, u, 10.65, -0.50, 0.19, 0.19, 1.31, teal);
  for (const [u, halfWidth, high] of [[-7.7, 2.75, 1.2], [0, 2.1, 1.54], [7.9, 2.58, 1.1]]) {
    const ridge = height + high;
    mesh.triangle(child(u - halfWidth, height, 0.17), child(u, ridge, 0.17), child(u + halfWidth, height, 0.17), brick);
    for (const side of [-halfWidth, halfWidth]) {
      mesh.quad(child(u + side, height, 0.12), child(u + side, height, 2.6),
        child(u, ridge, 2.6), child(u, ridge, 0.12), teal);
    }
  }
}

export function drawEducationEntrances(mesh: WorldMesh) {
  drawEducationCorner(mesh);
  mesh.batch("ground", west);
  mesh.withPaving(forecourtFinish, () => mesh.floor(apron, apronY, 0x8b8b86));
  mesh.withPaving(walkFinish, () => {
    for (const sidewalk of sidewalks) mesh.floor(sidewalk, walkY, 0xa8aaa7);
  });
  for (const sidewalk of sidewalks) {
    for (const [i, a] of sidewalk.entries()) {
      if (sidewalk === sidewalks[1] && i === 3) continue;
      const b = sidewalk[(i + 1) % sidewalk.length];
      mesh.quad([a.x, apronY, a.z], [a.x, walkY, a.z], [b.x, walkY, b.z], [b.x, apronY, b.z], 0xa2a092);
    }
  }
  for (const [a, b, c, d] of cornerPanels) {
    mesh.withPaving(pavingAlong("brick", a, d), () => mesh.floor([a, b, c, d], walkY, 0xaa8d7e));
    const dx = b.x - a.x, dz = b.z - a.z, scale = 0.17 / Math.hypot(dx, dz);
    const ex = c.x - d.x, ez = c.z - d.z, endScale = 0.17 / Math.hypot(ex, ez);
    mesh.quad([a.x, walkY, a.z], [d.x, walkY, d.z],
      [d.x + ex * endScale, walkY, d.z + ez * endScale], [a.x + dx * scale, walkY, a.z + dz * scale], 0xd2cec4);
    for (const [l, r] of [[a, d], [c, b]]) {
      mesh.quad([l.x, 0, l.z], [l.x, walkY, l.z], [r.x, walkY, r.z], [r.x, 0, r.z], 0xaaa9a3);
    }
  }
  // The Science III verge continues from the final section at the same height.
  for (const u of [fenceRuns[0][1] - 2.18, fenceRuns[1][0] + 1.83]) {
    mesh.withPaving(guideFinish, () => mesh.floor(rectangle(street, u - 0.21, u + 0.21, -11.84, -9.90), walkY + 0.002, 0xc4a75a));
    mesh.withPaving(warningFinish, () => mesh.floor(rectangle(street, u - 0.71, u + 0.71, -12.19, -11.76), walkY + 0.003, 0xc4a75a));
  }

  mesh.batch("solid", west);
  for (const [from, to] of fenceRuns) {
    for (const y of [0.28, 0.97]) frontFace(street, mesh, from, to, y, y + 0.052, fenceV, 0xe8e7df);
    for (let u = from; u < to; u += 0.24) frontFace(street, mesh, u, u + 0.046, 0.24, 1.07, fenceV - 0.009, 0xe9e8df);
    for (let u = from; u <= to; u += 2.2) mesh.box(street, u, apronY, fenceV, 0.094, 1.10, 0.094, 0xf0eee4);
  }

  for (let i = 0; i < adultCount; i++)
    mesh.box(adult, adultU, apronY, adultToe + (i + 0.5) * adultTread,
      adultHalf * 2, (i + 1) * adultRise, adultTread, grayStone);
  mesh.box(adult, adultU, apronY, adultHead / 2, adultHalf * 2, adultLanding - apronY, -adultHead, grayStone);
  const left = adultU - adultHalf, right = adultU + adultHalf, eave = 3.48, ridge = 4.42, front = -2.51;
  mesh.box(adult, left - 0.075, apronY, front / 2, 0.15, eave, -front, brick);
  mesh.column(adult(adultColumn, adultLanding, -2.23), adult(adultColumn, eave + 0.04, -2.23), 0.215, 0.215, teal, 12);
  mesh.triangle(adult(left - 0.23, eave, front), adult(adultU, ridge, front), adult(right + 0.23, eave, front), brick);
  for (const side of [left - 0.23, right + 0.23]) {
    mesh.quad(adult(side, eave, front), adult(side, eave, 0.11),
      adult(adultU, ridge, 0.11), adult(adultU, ridge, front), teal);
    mesh.quad(adult(side, eave, front - 0.02), adult(adultU, ridge, front - 0.02),
      adult(adultU, ridge - 0.14, front - 0.02), adult(side, eave - 0.14, front - 0.02), 0xd7d3c0);
  }
  frontFace(adult, mesh, adultU - 0.87, adultU + 0.87, 3.58, 3.95, -2.555, 0xeeede2);
  // The educational institute's glass case is on the inner left wall.
  const noticeSide = (a: number, b: number, low: number, high: number, offset: number, color: number) => {
    const u = left + offset;
    mesh.quad(adult(u, low, a), adult(u, high, a), adult(u, high, b), adult(u, low, b), color);
  };
  noticeSide(-2.21, -0.36, 1.71, 2.96, 0.021, 0xa3adab);
  noticeSide(-2.17, -0.4, 2.77, 2.92, 0.036, 0x375176);
  for (const v of [-2.11, -1.55, -0.99]) noticeSide(v, v + 0.51, 1.80, 2.71, 0.038, 0xe4e1d6);
  glassDoor(mesh, adult, adultU, adultLanding, 2.22, 0xb8b6a7);
  frontFace(adult, mesh, adultU + 1.13, adultU + 1.57, 1.34, 2.38, -0.091, 0xe4e4db);
  frontFace(adult, mesh, adultU + 1.13, adultU + 1.57, 2.29, 2.38, -0.096, 0x5e7869);
  rail(mesh, point(adult, right - 0.08, adultToe + 0.12), point(adult, right - 0.08, adultHead),
    apronY + adultRise, adultLanding, 0xb9b9ad);
  rail(mesh, point(adult, right - 0.08, adultHead), point(adult, right - 0.08, -0.21),
    adultLanding, adultLanding, 0xb9b9ad);
  mesh.box(adult, (right + planterEnd) / 2, apronY, -2.08, planterEnd - right, 0.27, 4.08, 0x91685b);
  mesh.box(adult, (right + planterEnd) / 2, 0.30, -2.08, planterEnd - right - 0.17, 0.25, 3.88, 0x788951);

  mesh.batch("solid", childOrigin);
  mesh.withPaving(childStoneFinish, () => {
    for (const [i, ring] of steps.entries()) mesh.floor(ring, apronY + (i + 1) * childRise, redStone);
    mesh.floor(childApron, childLanding + 0.001, redStone);
    for (const { toe, head, footDepth, headDepth } of ramps) {
      const side = Math.sign(head - toe) * rampHalf;
      mesh.quad(child(toe, apronY, footDepth - side), child(toe, apronY, footDepth + side),
        child(head, childLanding, headDepth + side), child(head, childLanding, headDepth - side), redStone);
    }
  });
  for (const [i, ring] of steps.entries()) {
    const y = apronY + (i + 1) * childRise;
    for (let j = 0; j < ring.length - 1; j++) {
      const a = ring[j], b = ring[j + 1];
      mesh.quad([a.x, y - childRise, a.z], [a.x, y, a.z], [b.x, y, b.z], [b.x, y - childRise, b.z], 0x916050);
    }
  }
  for (const { toe, head, footDepth, headDepth } of ramps) {
    for (const offset of [-rampHalf, rampHalf]) {
      const a = footDepth + offset, b = headDepth + offset;
      mesh.triangle(child(toe, apronY, a), child(head, childLanding, b), child(head, apronY, b), 0x986957);
      rail(mesh, point(child, toe, a), point(child, head, b), apronY, childLanding, 0x3f4341);
    }
  }
  for (const u of [-childPost, childPost])
    mesh.column(child(u, childLanding, -1.76), child(u, 2.98, -1.76), 0.19, 0.18, 0xe7bb28, 10);
  mesh.box(child, 0, 2.91, -1.38, 7.63, 0.24, 2.48, 0xecc73e);
  mesh.quad(child(-3.8, 2.97, -2.63), child(-2.15, 2.75, -2.63),
    child(2.18, 2.75, -2.63), child(3.8, 2.97, -2.63), 0xe8bf34);
  frontFace(child, mesh, -2.79, 2.79, childLanding, 2.88, -0.058, 0x806156);
  glassDoor(mesh, child, 0.13, childLanding, 2.06, 0x7f7e72);
}
