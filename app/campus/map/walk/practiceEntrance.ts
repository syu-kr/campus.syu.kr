import { frame, type Frame, type WorldMesh } from "./worldMesh";
import { drawFireBayMarkings } from "./auditoriumMarkings";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";

// VWorld dt_d010 and dt_d162 return the same 1,432.08 m² polygon at both campus pins.
// The attribute height is 25 m, with five above-ground floors and no basement.
// Corners are in the campus metre grid. Keep the three separate east wall returns.
const gisRing = [
  [-148.58, 646.53], [-188.72, 631.65], [-194.45, 647.11], [-197.14, 646.06],
  [-202.12, 659.48], [-156.64, 676.49], [-151.75, 663.37], [-149.57, 664.04],
  [-148.49, 661.52], [-150.64, 660.45], [-148.78, 655.55], [-151.56, 654.35],
] as const;
export const practiceBuilding = {
  id: 381133974,
  height: 25,
  points: gisRing.map(([x, z]) => ({ x, z })),
};

// The June 2026 Kakao image (1212021371) and university panorama 18 show the
// entrance on the southwest notch, beneath the 창업교육센터 fascia.
const westCorner = gisRing[3], eastCorner = gisRing[2];
const dx = eastCorner[0] - westCorner[0], dz = eastCorner[1] - westCorner[1];
const width = Math.hypot(dx, dz);
const yaw = Math.atan2(-dz, dx);
const centerX = (westCorner[0] + eastCorner[0]) / 2, centerZ = (westCorner[1] + eastCorner[1]) / 2;
const notchScale = width / 4.49;
const notchFrame = frame(centerX, centerZ, yaw);
const at: Frame = (u, y, v) => notchFrame(u * notchScale, y, v);
// The road and west curb come from roadside imagery and the mapped way;
// they do not move when the separate building outline is corrected.
const roadside = frame(-193, 644.3, -0.3639789565);
const sharedAsphalt = pavingAlong("asphalt", { x: -191.2, z: 615.9 });
const roadColor = 0x707574;

const rampStart = -5.1, landingStart = -1.1, threshold = 0.47;
// Only the site furniture uses the legacy scaled grid. The entrance itself
// is dimensioned in metres against the 2.89 m return in the surveyed wall.
const rampLeft = -width / 2 / notchScale, rampRight = width / 2 / notchScale;
const westGlass = { left: -1.04, right: 1.04, front: -0.205 };
const westPier = { left: -width / 2, right: westGlass.left, front: -0.46 };
const westRail = { x: westPier.left + 0.042, from: -1.13, to: westPier.front };
// 1212021387 looks back at the bed all the way to the corner of the
// bus-depot apron. The blue upright and drain mark this end.
const northPlanter = { left: -3.77, right: -2.26, from: 0.36, to: 14.2, height: 0.35 };
// Kakao 1212021371 shows the planter wrapping the wing corner beside the alley.
const westBrickPlanter = [[0.76, -5.85], [0.67, -15.88], [0.84, -16.37], [1.11, -16.74],
  [1.63, -16.96], [2.20, -17.04], [2.83, -16.90], [3.14, -16.59],
  [3.21, -16.19], [2.07, -16.18], [1.88, -5.30], [1.18, -5.20], [0.83, -5.43]] as const;
const westCurb = { inner: -10.95, outer: -11.23, from: -20, to: 14 };
// 1212021375 looking north, 1212021387 looking south and October imagery.
// Estimated 5.2 × 11.4 m on R38. The barred P faces the bus depot, 119
// the west entrance. The paint is flush and does not restrict walking.
const westFireBay = {
  id: 968368443, // parent service road
  points: [worldPoint(-10.12, 7.82, roadside), worldPoint(-10.12, 19.22, roadside),
    worldPoint(-4.92, 19.22, roadside), worldPoint(-4.92, 7.82, roadside)],
};

function facade(start: typeof gisRing[number], end: typeof gisRing[number], formerWidth: number) {
  const [ax, az] = start, [bx, bz] = end;
  const yaw = Math.atan2(az - bz, bx - ax), sin = Math.sin(yaw), cos = Math.cos(yaw);
  const scale = Math.hypot(bx - ax, bz - az) / formerWidth;
  const edgeFrame = frame(ax, az, yaw);
  const at: Frame = (u, y, v) => edgeFrame(u * scale, y, v);
  return {
    at, yaw, right: [cos, -sin] as [number, number],
    point(u: number, v: number) {
      const [x, , z] = at(u, 0, v);
      return { x, z };
    },
    local(x: number, z: number) {
      return { u: ((x - ax) * cos - (z - az) * sin) / scale, v: (x - ax) * sin + (z - az) * cos };
    },
  };
}

// 2026-06 Kakao 1212021260 shows the south stair court; 1212021371 and 1212021387
// show the southwest and northwest steel doors. SU SPEC's exterior photos resolve
// room 110, the upper glass landing and the signed door with the round glazing.
const south = facade(gisRing[1], gisRing[0], 43.9);
const east = facade(gisRing[0], gisRing[11], 7.19);
const north = facade(gisRing[5], gisRing[4], 52.67);
const southFloor = 0.83, mainFloor = southFloor + 0.28;
const flightLeft = 35.4, flightRight = 44.3, flightFoot = -7.15, flightHead = -4.85, flightCount = 5;
// The ramp passes between the practice block and the auditorium's surveyed
// north wall. Both ground surfaces and rails follow the same fitted offset.
const gradeWidth = 1.72, rampToe = 26.1, rampHead = 34.55, rampOuter = -5.45;
const rampInner = rampOuter + gradeWidth, rampCenter = (rampOuter + rampInner) / 2;
const seam = 0.038, serviceFloor = 0.15, rearFloor = 0.10;

type Panel = {
  wall: typeof south; left: number; right: number; from: number; to: number;
  height: (u: number, v: number) => number; color: number;
};
function panel(wall: typeof south, left: number, right: number, from: number, to: number,
  rise: number | Panel["height"], color: number): Panel {
  return { wall, left, right, from, to, height: typeof rise === "number" ? () => rise : rise, color };
}

const court = 0xbdb4a1, coping = 0xb0a99b, lowerSlab = 0xaead9e;
const treads = Array.from({ length: flightCount }, (_, i) => {
  const tread = (flightHead - flightFoot) / flightCount;
  return panel(south, flightLeft, flightRight, flightFoot + tread * i, flightFoot + tread * (i + 1),
    seam + (southFloor - seam) * (i + 1) / flightCount, coping);
});
const sideRamp = panel(south, rampToe, rampHead, rampOuter, rampInner,
  u => seam + (southFloor - seam) * (u - rampToe) / (rampHead - rampToe), lowerSlab);
const terrace = [
  ...treads, sideRamp,
  panel(south, rampHead, flightLeft, rampOuter, -4.85, southFloor, court),
  panel(south, 27.9, rampHead, rampInner, 0.02, southFloor, court),
  panel(south, rampHead, flightRight, -4.85, 0.02, southFloor, court),
  panel(south, 35.45, 42.95, -2.97, -2.55, southFloor + 0.14, coping),
  panel(south, 35.45, 42.95, -2.55, 0.01, mainFloor, coping),
  panel(south, 28.94, 31.66, -1.49, 0.01, southFloor + 0.13, lowerSlab),
  panel(south, 2.23, 5.59, -1.73, -0.01, serviceFloor, lowerSlab),
  panel(east, -3.7, 6.1, -3.08, 0.02, southFloor, court),
  panel(east, 1.3, 4.4, -1.25, 0.02, southFloor + 0.10, lowerSlab),
  panel(north, 47.35, 52.43, -2.21, 0.01, rearFloor, lowerSlab),
];

const southDoor = south.point(39.4, -0.65), labDoor = south.point(30.3, -0.59);
const serviceDoor = south.point(3.9, -0.58), namedDoor = east.point(2.85, -0.64);
const backDoor = north.point(50.22, -0.57);
const southApproach = [
  { x: -145.5, z: 625.4 }, south.point(39.4, -10.5), south.point(39.4, -7.5),
  south.point(39.4, -4.2),
];
const alley = [{ x: -197.5, z: 630.8 }, south.point(0.05, -2.95), south.point(3.9, -2.95)];
export const practiceOtherApproaches = {
  south: [...southApproach, southDoor],
  ramp: [south.point(25.72, rampCenter), south.point(26.28, rampCenter), south.point(rampHead, rampCenter),
    south.point(36.15, -4.35), south.point(39.4, -3.45), southDoor],
  lab: [...southApproach, south.point(33.4, -3.5), south.point(30.3, -2.3), labDoor],
  service: [...alley, serviceDoor],
  east: [...southApproach, south.point(43.2, -3.85), east.point(-0.73, -1.77),
    east.point(2.85, -1.75), namedDoor],
  north: [{ x: -207.5, z: 663.0 }, north.point(51.3, -3.27), north.point(50.22, -2.52), backDoor],
};

function worldPoint(u: number, v: number, pose = at) {
  const [x, , z] = pose(u, 0, v);
  return { x, z };
}

// Keep the western planter, the recess and the opposite wing in the initial
// view from the lane, clear of the rounded corner and the hydrant.
const camera = { x: -198.65, z: 635.55 };
const rampFoot = worldPoint(-0.88, rampStart - 0.2);
// A direct line to the glass strikes the tall side of the ramp. Aim the
// initial forward input across the low edge while keeping the sign in view.
const rampAim = worldPoint(rampLeft + 0.38, rampStart + 0.05);
export const practiceEntranceDoor = worldPoint(-0.42, -0.77);
export const practiceEntranceStart = {
  ...camera,
  yaw: Math.atan2(rampAim.x - camera.x, rampAim.z - camera.z),
  pitch: 0.085,
};
export const practiceEntranceApproach = [practiceEntranceStart, rampFoot, practiceEntranceDoor];

function grade(v: number) {
  return threshold * Math.max(0, Math.min(1, (v - rampStart) / (landingStart - rampStart)));
}

export function practiceEntranceHeight(x: number, z: number) {
  const east = x - centerX, north = z - centerZ;
  const u = (east * dx + north * dz) / width / notchScale, v = (-east * dz + north * dx) / width;
  if (u >= rampLeft && u <= rampRight && v >= rampStart && v <= 0) return grade(v);
  if (x < -210 || x > -140 || z < 620 || z > 685) return undefined;
  let height: number | undefined;
  for (const slab of terrace) {
    const { u, v } = slab.wall.local(x, z);
    if (u >= slab.left && u <= slab.right && v >= slab.from && v <= slab.to) {
      const next = slab.height(u, v);
      height = Math.max(height ?? next, next);
    }
  }
  return height;
}

function footprint(left: number, right: number, from: number, to: number, pose = at) {
  return { points: [worldPoint(left, from, pose), worldPoint(left, to, pose),
    worldPoint(right, to, pose), worldPoint(right, from, pose)] };
}
const hydrant = { u: -0.12, v: -15.51 };
const hedge = { left: 28.13, right: 31.08, front: -3.68, back: -3.24 };
const southPots = [36.34, 36.76, 37.18, 41.66, 42.08, 42.5];
export const practiceEntranceFootprints = [
  footprint(hydrant.u - 0.32, hydrant.u + 0.34, hydrant.v - 0.37, hydrant.v + 0.37),
  footprint(hedge.left, hedge.right, hedge.front, hedge.back, south.at),
  ...southPots.map(u => footprint(u - 0.16, u + 0.16, -0.68, -0.32, south.at)),
  footprint(45.92, 47.21, -0.74, -0.01, north.at),
  footprint(northPlanter.left, northPlanter.right, northPlanter.from, northPlanter.to),
  { points: westBrickPlanter.map(([u, v]) => worldPoint(u, v)) },
  footprint(westRail.x - 0.022, westRail.x + 0.022, westRail.from, westRail.to, notchFrame),
  footprint(westPier.left, westPier.right, westPier.front, 0, notchFrame),
  footprint(westGlass.left, westGlass.right, westGlass.front, 0, notchFrame),
  footprint(-13.85, -11.23, westCurb.from, westCurb.to, roadside),
  ...[
    panel(south, 37.45, 41.35, -0.20, 0.055, mainFloor, 0),
    panel(south, 29.43, 31.17, -0.16, 0.045, southFloor, 0),
    panel(south, 2.84, 4.96, -0.16, 0.045, serviceFloor, 0),
    panel(east, 1.30, 4.40, -0.22, 0.045, southFloor, 0),
    panel(north, 49.01, 51.43, -0.18, 0.045, rearFloor, 0),
    panel(north, 10.7, 45.4, -8.35, -3.38, 0, 0),
    panel(south, rampToe + 0.25, flightLeft - 0.04, rampOuter - 0.052, rampOuter + 0.062, 0, 0),
  ].map(({ wall, left, right, from, to }) => ({
    points: [wall.point(left, from), wall.point(left, to), wall.point(right, to), wall.point(right, from)],
  })),
];

export const practiceEntranceLabels: WorldLabel[] = [
  { text: "창업교육센터", center: notchFrame(0, 3.30, -0.205), right: [dx / width, dz / width],
    groundAnchor: practiceEntranceDoor, width: 1.83, height: 0.28, color: "#10181a" },
  { text: "주차금지", center: at(hydrant.u - 0.306, 0.62, hydrant.v), right: [dz / width, -dx / width],
    width: 0.29, height: 0.076, color: "#99291a" },
  { text: "제1실습관", center: east.at(2.85, 3.94, -1.135), groundAnchor: namedDoor, right: east.right,
    width: 1.91, height: 0.26, color: "#ded1a4" },
  { text: "110", center: south.at(30.44, 2.85, -0.319), groundAnchor: labDoor, right: south.right,
    width: 0.174, height: 0.082, color: "#f2f3e9" },
  { text: "제1실습관", center: south.at(39.0, 19.93, -0.109), groundAnchor: southDoor, right: south.right,
    width: 2.83, height: 0.56, color: "#43535d" },
  { text: "18", center: south.at(41.11, 19.93, -0.109), groundAnchor: southDoor, right: south.right,
    width: 0.95, height: 0.75, color: "#cc9b19" },
];

function top(mesh: WorldMesh, pose: Frame, x0: number, x1: number, z0: number, z1: number,
  y0: number, y1: number, color: number) {
  mesh.quad(pose(x0, y0, z0), pose(x0, y1, z1), pose(x1, y1, z1), pose(x1, y0, z0), color);
}

function drawApproach(mesh: WorldMesh) {
  // The west lane is shared. Its asphalt opens out to the ramp and short side drive.
  // Overlap the mapped lane where the apparent curb fades into the shared apron.
  mesh.batch("ground");
  const apron = [
    [-10.95, -20], [-5.96, -20], [0.35, -18.1], [14.2, -17.1], [14.2, -14.85],
    [2.21, -14.8], [2.21, -0.06], [-2.28, -0.06], [-2.29, 16.1], [-10.95, 16.1],
  ];
  mesh.withPaving(sharedAsphalt, () => {
    mesh.floor(apron.map(([x, z]) => worldPoint(x, z, roadside)), 0.024, roadColor);
    top(mesh, at, -3.6, 2.21, -12.4, 0, 0.025, 0.025, roadColor);
  });

  // June 1212021371 and the orthophoto show the zebra over the paved alley
  // mouth. Its station and stripe widths are fitted against the corner.
  for (let i = 0; i < 8; i++) {
    const offset = -10.75 + i * 1.34;
    top(mesh, roadside, offset, offset + 0.58, -17.45, -14.75, 0.034, 0.034, 0xdbdbcf);
  }
  drawFireBayMarkings(mesh, westFireBay);
  top(mesh, roadside, -4.75, -4.35, 17.82, 18.14, 0.045, 0.045, 0x2f3334);
  for (let u = -4.70; u < -4.36; u += 0.075)
    top(mesh, roadside, u, u + 0.018, 17.82, 18.14, 0.048, 0.048, 0x787978);
}

function drawRamp(mesh: WorldMesh) {
  // June 2026 Kakao 1212021371 shows tan interlocking blocks around the mat.
  const tan = 0xc6b38d;
  const blocks = pavingAlong("brick", worldPoint(rampLeft, rampStart), worldPoint(rampLeft, 0));
  mesh.withPaving(blocks, () => {
    top(mesh, at, rampLeft, rampRight, rampStart, landingStart, 0.025, threshold + 0.025, tan);
    top(mesh, at, rampLeft, rampRight, landingStart, 0, threshold + 0.025, threshold + 0.025, tan);
  });
  for (const edge of [rampLeft, rampRight]) {
    mesh.triangle(at(edge, 0.025, rampStart), at(edge, 0.025, landingStart),
      at(edge, threshold + 0.025, landingStart), 0xa29682);
    mesh.quad(at(edge, 0.025, landingStart), at(edge, threshold + 0.025, landingStart),
      at(edge, threshold + 0.025, 0), at(edge, 0.025, 0), 0xa29682);
  }
  const matStart = -3.14, matEnd = -2.16;
  top(mesh, notchFrame, -0.95, 0.43, matStart, matEnd,
    grade(matStart) + 0.033, grade(matEnd) + 0.033, 0x719489);
  // A slim pale border follows the slope. The opposite edge meets the wall.
  top(mesh, notchFrame, westPier.left, westPier.left + 0.08, rampStart, landingStart,
    0.03, threshold + 0.03, 0xe6d7b4);
  for (const v of [westRail.from, westRail.to]) {
    mesh.box(notchFrame, westRail.x, threshold, v, 0.04, 0.87, 0.04, 0xe2e8e5);
  }
  mesh.box(notchFrame, westRail.x, threshold + 0.86, (westRail.from + westRail.to) / 2,
    0.05, 0.046, westRail.to - westRail.from + 0.04, 0xe2e8e5);
}

function tintedPanel(mesh: WorldMesh, pose: Frame, left: number, right: number,
  bottom: number, high: number, depth: number, shade: number, light: number) {
  const a = pose(left, bottom, depth), b = pose(left, high, depth);
  const c = pose(right, high, depth), d = pose(right, bottom, depth);
  mesh.painted(a, b, c, [shade, light, light]);
  mesh.painted(a, c, d, [shade, light, shade]);
}

// The school panorama shows the same recess. Kakao 1212021371 resolves
// the newer dark lettering on the BACK wall and the narrow left return.
// Glass, canopy and jambs share a metric frame, independent of the lane.
function drawDoor(mesh: WorldMesh) {
  const pose = notchFrame;
  const { left, right, front } = westGlass;
  const doorFloor = threshold + 0.025, trim = 0x9ba9a5;
  const canopy = 3.62;
  const pierCenter = (westPier.left + westPier.right) / 2;
  mesh.box(pose, pierCenter, 0.024, westPier.front / 2, westPier.right - westPier.left,
    canopy - 0.024, -westPier.front, 0xd9e1e2);
  for (const y of [1, 2, 3]) {
    tintedPanel(mesh, pose, westPier.left, westPier.right, y, y + 0.015,
      westPier.front - 0.005, 0x899391, 0x899391);
  }
  // Deep shadow under the soffit. The right-hand return is the building
  // wall, not a second freestanding post in front of the glazing.
  tintedPanel(mesh, pose, right, width / 2, doorFloor, canopy, -0.04, 0xc1c9c8, 0x818988);
  for (const y of [1, 2, 3]) {
    tintedPanel(mesh, pose, right, width / 2, y, y + 0.015, -0.046, 0x656e6e, 0x656e6e);
  }
  mesh.box(pose, 0, doorFloor, -0.10, right - left, 2.49, 0.17, trim);
  for (const side of [-1, 1]) {
    const l = side < 0 ? left + 0.041 : 0.016;
    const r = side < 0 ? -0.016 : right - 0.041;
    tintedPanel(mesh, pose, l, r, doorFloor + 0.095, 2.585, front,
      side < 0 ? 0x182223 : 0x0d171a, side < 0 ? 0x395450 : 0x182928);
    // The lower panes reflect the apron. Leave the notices unlettered.
    tintedPanel(mesh, pose, l, r, doorFloor + 0.095, doorFloor + 0.31,
      front - 0.005, 0x415452, 0x172222);
    mesh.box(pose, side * 0.11, 1.43, front - 0.06, 0.03, 0.28, 0.032, 0xc1c6be);
    mesh.box(pose, side * 0.49, 1.44, front - 0.052, 0.764, 0.024, 0.032, 0xabb7b1);
  }
  for (const u of [left + 0.017, 0, right - 0.017]) {
    mesh.box(pose, u, doorFloor, front, 0.032, 2.12, 0.026, 0x6a7570);
  }
  for (const u of [-0.53, -0.15]) {
    tintedPanel(mesh, pose, u - 0.17, u + 0.17, 2.265, 2.49, front - 0.008, 0xd5dcd9, 0xf4f5f3);
    tintedPanel(mesh, pose, u - 0.17, u + 0.17, 2.445, 2.49, front - 0.013, 0x616e86, 0x7e8e9f);
  }
  mesh.box(pose, 0, doorFloor, front, right - left, 0.089, 0.045, 0x9ea6a3);
  tintedPanel(mesh, pose, left + 0.04, right - 0.04, 2.69, 2.93, front, 0x32403c, 0x162723);
  mesh.box(pose, 0, 2.98, -0.096, right - left, canopy - 2.98, 0.16, 0xc7cbc8);
  tintedPanel(mesh, pose, left, right, 2.99, canopy, -0.18, 0xd4d7d2, 0x919c96);
  for (const y of [3.045, 3.115]) {
    tintedPanel(mesh, pose, left + 0.09, right - 0.21, y, y + 0.018, -0.187, 0x666d69, 0x535955);
  }

  const coverWidth = width + 0.18;
  mesh.box(pose, -0.09, canopy, -0.69, coverWidth, 0.29, 1.38, 0xc0cbcc);
  top(mesh, pose, -width / 2 - 0.18, width / 2, -1.38, 0, canopy, canopy, 0xa5afac);
  mesh.box(pose, -0.09, canopy + 0.29, -0.69, coverWidth + 0.04, 0.044, 1.43, 0xe3e8e6);
  for (const u of [-1.07, 0.27]) {
    tintedPanel(mesh, pose, u, u + 0.016, canopy, canopy + 0.29, -1.386, 0x758382, 0x758382);
  }
  // Narrow condenser and its feed running back along the cladding.
  mesh.box(pose, 0.68, canopy + 0.334, -0.65, 0.99, 0.69, 0.48, 0xe4e1d2);
  for (let i = 0; i < 10; i++) {
    const u = 0.25 + i * 0.065;
    tintedPanel(mesh, pose, u, u + 0.032, 4.03, 4.56, -0.895, 0x969e95, 0xbec0b2);
  }
  mesh.box(pose, 1.30, 4.08, -0.77, 0.3, 0.044, 0.05, 0xdddac9);
  // The feed bends down the right return to the paved landing.
  mesh.box(pose, 1.38, threshold, -0.77, 0.047, 4.10 - threshold, 0.05, 0xc4bba5);
  mesh.box(pose, 1.38, threshold, -0.775, 0.059, 0.08, 0.068, 0x404545);
}

// Small orange guard, round marker and drain beside the wrapped bed in
// 1212021371. The hit area includes the guard, outside the through lane.
function drawHydrant(mesh: WorldMesh) {
  const { u, v } = hydrant;
  const local: Frame = (x, y, z) => at(u + z / notchScale, y, v - x);
  const orange = 0xf46227;
  mesh.column(local(0, 0, 0), local(0, 0.45, 0), 0.13, 0.10, orange, 8);
  mesh.column(local(0, 0.45, 0), local(0, 0.50, 0), 0.125, 0.125, 0xc84323, 8);
  for (const side of [-1, 1]) {
    mesh.box(local, 0.154 * side, 0.26, 0, 0.12, 0.115, 0.12, 0xc64924);
    mesh.column(local(0.314 * side, 0, -0.18), local(0.314 * side, 0.24, -0.18), 0.022, 0.022, orange);
  }
  mesh.box(local, 0, 0.218, -0.18, 0.67, 0.04, 0.045, orange);
  mesh.box(local, 0, 0.29, -0.127, 0.05, 0.37, 0.032, orange);
  const rim = (i: number) => local(0.18 * Math.cos(i * Math.PI / 8), 0.62 + 0.18 * Math.sin(i * Math.PI / 8), -0.178);
  for (let i = 0; i < 16; i++) mesh.triangle(local(0, 0.62, -0.178), rim(i + 1), rim(i), 0xe84c20);
  mesh.quad(local(-0.153, 0.565, -0.188), local(-0.153, 0.675, -0.188),
    local(0.153, 0.675, -0.188), local(0.153, 0.565, -0.188), 0xfff2df);
  top(mesh, local, 0.21, 0.71, -0.15, 0.18, 0.043, 0.043, 0x303739);
  for (let x = 0.24; x < 0.71; x += 0.051) top(mesh, local, x, x + 0.016, -0.15, 0.18, 0.048, 0.048, 0x7b7d76);
}

function drawPlanters(mesh: WorldMesh) {
  const { left, right, from, to, height } = northPlanter;
  const x = (left + right) / 2, z = (from + to) / 2, w = right - left, d = to - from;
  mesh.box(at, x, 0.027, z, w, height, d, 0x645e54);
  const face = left - 0.006;
  for (let y = 0.105, row = 0; y < height; y += 0.103, row++) {
    mesh.quad(at(face, y, from), at(face, y + 0.012, from), at(face, y + 0.012, to), at(face, y, to), 0x8b8578);
    for (let v = from + 0.24 + (row % 2) * 0.22; v < to - 0.1; v += 0.47) {
      mesh.quad(at(face, y - 0.078, v), at(face, y + 0.008, v),
        at(face, y + 0.008, v + 0.018), at(face, y - 0.078, v + 0.018), 0x8b8578);
    }
  }
  mesh.box(at, x, height + 0.01, z, w + 0.065, 0.058, d + 0.04, 0x83796a);
  for (let n = 0, v = from + 0.36; v < to - 0.27; n++, v += 0.57) {
    const h = 0.22 + 0.045 * Math.sin(n * 1.77);
    mesh.column(at(x, height + 0.06, v), at(x + 0.06 * Math.sin(n * 2), height + h, v),
      0.41, 0.32, n % 2 ? 0x819a45 : 0x6d8b38, 5);
  }

  const base = 0.026, cap = 0.565;
  for (let i = 0; i < westBrickPlanter.length; i++) {
    const [u, v] = westBrickPlanter[i], [p, q] = westBrickPlanter[(i + 1) % westBrickPlanter.length];
    mesh.quad(at(u, base, v), at(u, cap, v), at(p, cap, q), at(p, base, q), i % 2 ? 0x53514b : 0x59564d);
    // The long inner course meets the cladding and is hidden from the lane.
    if (i === 8 || i === 9) continue;
    const span = Math.hypot((p - u) * notchScale, q - v);
    const dx = (q - v) / span * 0.006 / notchScale, dz = (u - p) * notchScale / span * 0.006;
    const face = (t: number, y: number) => at(u + (p - u) * t + dx, y, v + (q - v) * t + dz);
    for (let row = 0; row < 6; row++) {
      const y = 0.091 + 0.076 * row;
      mesh.quad(face(0, y), face(0, y + 0.007), face(1, y + 0.007), face(1, y), 0x807a6d);
      for (let along = 0.18 + (row % 2) * 0.24; along < span - 0.06; along += 0.48) {
        mesh.triangle(face(along / span, y - 0.069), face(along / span, y), face((along + 0.012) / span, y), 0x777164);
      }
    }
  }
  mesh.floor(westBrickPlanter.map(([u, v]) => worldPoint(u, v)), cap + 0.006, 0xa89c7d);
  mesh.floor([[1.05, -5.63], [0.93, -15.73], [1.32, -16.6], [2.62, -16.79], [2.89, -16.47],
    [1.84, -16.31], [1.72, -5.60]].map(([u, v]) => worldPoint(u, v)), cap + 0.013, 0x6a824b);
  // Two low rows wrap around the brick return. Keep the alley end clear.
  for (let i = 0; i < 88; i++) {
    const row = i % 2;
    const u = (i < 80 ? 1.18 + row * 0.35 : 1.7 + (i - 80) * 0.136) + Math.sin(i * 3.84) * 0.06;
    const v = i < 80 ? -16.23 + i * 0.132 : -16.54 + row * 0.14;
    const h = 0.19 + 0.056 * Math.sin(i * 1.24);
    const color = i % 2 ? 0x83a447 : 0x6b913e;
    mesh.triangle(at(u - 0.18, cap + 0.018, v - 0.09), at(u + 0.13, cap + h, v + 0.10),
      at(u + 0.21, cap + 0.018, v - 0.03), color);
    mesh.triangle(at(u - 0.19, cap + 0.01, v - 0.17), at(u - 0.25, cap + h * 0.90, v + 0.06),
      at(u + 0.25, cap + 0.01, v + 0.14), color);
  }
}

function drawWestBank(mesh: WorldMesh) {
  const { inner, outer, from, to } = westCurb;
  mesh.box(roadside, (inner + outer) / 2, 0, (from + to) / 2, inner - outer, 0.14, to - from, 0x999588);
  mesh.withPaving(pavingAlong("concrete", worldPoint(outer, from, roadside)), () =>
    top(mesh, roadside, outer, inner, from, to, 0.141, 0.141, 0xbfb9aa));
  const leaves = [0x4d6840, 0x536f45, 0x5e7848, 0x4c6241];
  for (let i = 0, station = from + 0.75; station < to; i++, station += 1.15) {
    const root = -12.36 - 0.18 * Math.sin(i * 1.73);
    const crown = 1.16 + 0.36 * Math.sin(i * 2.66);
    mesh.column(roadside(root, 0.05, station), roadside(root - 0.5, crown, station + 0.3),
      1.17, 0.91, leaves[i % leaves.length], 6);
    mesh.column(roadside(root - 0.72, 0.48, station + 0.61), roadside(root - 1.21, crown + 0.81, station + 0.12),
      1.21, 0.94, leaves[(i + 2) % leaves.length], 6);
  }
}

function drawDoorway(mesh: WorldMesh, pose: Frame, u: number, y: number, w: number,
  kind: "glass" | "metal" | "rear", canopy: number) {
  const glass = kind === "glass";
  const doorHeight = glass ? 2.45 : 2.05, trim = 0x9a9d91;
  mesh.box(pose, u, y, -0.13, w + 0.15, doorHeight + 0.15, 0.23, trim);
  const left = u - w / 2, right = u + w / 2;
  if (glass) {
    tintedPanel(mesh, pose, left, u, y + 0.05, y + doorHeight - 0.03, -0.274, 0x192625, 0x496566);
    tintedPanel(mesh, pose, u, right, y + 0.05, y + doorHeight - 0.03, -0.274, 0x1c2d2e, 0x3a5450);
  } else {
    const steel = kind === "rear" ? [0x9cb9b7, 0x496464] : [0xc7cac1, 0x949890];
    tintedPanel(mesh, pose, left, right, y + 0.05, y + doorHeight - 0.03, -0.274, steel[0], steel[1]);
  }
  mesh.box(pose, u, y + doorHeight + 0.10, -0.16, w + 0.18, 0.31, 0.16, 0x53615f);
  tintedPanel(mesh, pose, left, right, y + doorHeight + 0.15, y + doorHeight + 0.38,
    -0.25, glass ? 0x3c5251 : 0x8c9187, 0x242b29);
  mesh.box(pose, u, y + 0.03, -0.28, w, 0.082, 0.044, 0x818983);
  for (const divider of [u - w / 2, u, u + w / 2]) {
    mesh.box(pose, divider, y + 0.04, -0.293, 0.038, doorHeight, 0.058, trim);
  }
  for (const side of [-1, 1]) {
    if (glass) {
      mesh.box(pose, u + side * 0.16, y + 0.91, -0.329, 0.044, 0.30, 0.058, 0xc2c4b5);
      mesh.box(pose, u + side * 0.5, y + 0.93, -0.33, 0.68, 0.025, 0.024, 0xa6ada2);
    } else if (kind === "rear") {
      mesh.box(pose, u + side * 0.16, y + 0.70, -0.36, 0.049, 0.59, 0.06, 0x283233);
    } else {
      // The SU SPEC close-up of room 110 shows two round metal knobs.
      const knob = u + side * 0.11;
      mesh.box(pose, knob, y + 0.935, -0.313, 0.046, 0.046, 0.078, 0x676963);
      const rim = (t: number) => pose(knob + 0.04 * Math.cos(t), y + 0.96 + 0.04 * Math.sin(t), -0.348);
      for (let i = 0; i < 8; i++) {
        mesh.painted(pose(knob, y + 0.96, -0.376), rim(i * Math.PI / 4), rim((i + 1) * Math.PI / 4),
          [0xc3bfb3, 0x515655, i < 4 ? 0xefebe2 : 0x747675]);
      }
    }
  }
  mesh.box(pose, u, y + doorHeight + 0.44, -canopy / 2, w + 0.78, 0.20, canopy, 0xc7c7bc);
  const underside = y + doorHeight + 0.44;
  top(mesh, pose, left - 0.39, right + 0.39, -canopy, 0, underside - 0.009, underside - 0.009, 0x838f8e);
  mesh.box(pose, u, underside, -canopy - 0.018, w + 0.79, 0.048, 0.044, 0x737d7d);
  mesh.box(pose, u, y + doorHeight + 0.61, -canopy / 2, w + 0.91, 0.065, canopy + 0.12, 0xd1d5cd);
}

function drawTerrace(mesh: WorldMesh) {
  for (const slab of terrace) {
    const { wall, left, right, from, to, height, color } = slab;
    mesh.batch("solid", wall.point((left + right) / 2, from));
    const a = wall.at(left, height(left, from), from), b = wall.at(left, height(left, to), to);
    const c = wall.at(right, height(right, to), to), d = wall.at(right, height(right, from), from);
    const finish = pavingAlong(slab === sideRamp ? "concrete" : "slab", wall.point(0, 0), wall.point(1, 0));
    mesh.withPaving(finish, () => mesh.quad(a, b, c, d, color));
    mesh.quad(wall.at(left, seam, from), a, d, wall.at(right, seam, from), 0x977b6d);
    mesh.quad(wall.at(left, seam, from), a, b, wall.at(left, seam, to), 0x9b8274);
    mesh.quad(wall.at(right, seam, from), d, c, wall.at(right, seam, to), 0x9b8274);
  }

  // The low brick wall and continuous rail run along the outside edge of the ramp.
  mesh.batch("solid", south.point(rampHead, rampOuter));
  const edgeHeight = (u: number) => sideRamp.height(Math.min(u, rampHead), rampOuter);
  const railEnd = flightLeft - 0.07;
  const planter = (hedge.left + hedge.right) / 2;
  mesh.box(south.at, planter, southFloor, (hedge.front + hedge.back) / 2,
    hedge.right - hedge.left, 0.23, hedge.back - hedge.front, 0x844b39);
  // 1212021260 shows continuous low foliage and clipped crowns above
  // the outer handrail. Keep the planted strip clear of the terrace.
  for (let i = 0; i < 9; i++) {
    const u = hedge.left + 0.17 + 0.325 * i;
    mesh.column(south.at(u, 1.04, -3.45), south.at(u, 1.82 + 0.09 * Math.sin(i), -3.45),
      0.27, 0.26, i % 2 ? 0x4c763b : 0x5a8e44);
    if (i !== 1 && i !== 7) continue;
    mesh.column(south.at(u, 1.1, -3.45), south.at(u, 2.3, -3.45), 0.07, 0.052, 0x674d3b);
    mesh.column(south.at(u, 2.17, -3.45), south.at(u, 3.02, -3.45), 0.44, 0.96, 0x396337, 8, false);
    mesh.column(south.at(u, 3.02, -3.45), south.at(u, 3.89, -3.45), 0.96, 0.52, 0x4f783d, 8);
  }
  for (const [a, b] of [[rampToe + 0.25, rampHead], [rampHead, railEnd]]) {
    const x = (u: number, height: number) => south.at(u, edgeHeight(u) + height, rampOuter - 0.035);
    for (let i = 1; i < 9; i++) {
      const v = i / 9;
      const p = (u: number, dy: number) => south.at(u, edgeHeight(u) * v + dy, rampOuter - 0.014);
      mesh.quad(p(a, -0.006), p(a, 0.006), p(b, 0.006), p(b, -0.006), 0xc5ae9d);
    }
    for (const h of [0.50, 0.91]) mesh.quad(x(a, h - 0.035), x(a, h), x(b, h), x(b, h - 0.035), 0x9ea8a3);
  }
  for (let u = rampToe + 0.27; u < railEnd; u += 0.33) {
    const y = edgeHeight(u);
    mesh.column(south.at(u, y, rampOuter), south.at(u, y + 0.94, rampOuter), 0.027, 0.027, 0x9ea8a3, 5);
  }
  // Tactile strips on both sides of the low double step and at the door.
  top(mesh, south.at, 35.5, 42.86, -3.43, -3.11, southFloor + 0.008, southFloor + 0.008, 0xc9ab59);
  top(mesh, south.at, 35.86, 42.51, -2.38, -2.06, mainFloor + 0.008, mainFloor + 0.008, 0xe5c161);
  top(mesh, south.at, 37.9, 41.0, -0.94, -0.62, mainFloor + 0.008, mainFloor + 0.008, 0xc9ab59);
}

function roundWindows(mesh: WorldMesh, wall: Frame, u: number, levels: number[]) {
  const metal = 0xb1bdb9;
  for (const y of levels) {
    for (let i = 0; i < 16; i++) {
      const oval = (t: number, scale: number, depth: number) =>
        wall(u + Math.cos(t) * scale * 0.79, y + Math.sin(t) * scale * 0.72, depth);
      const a = i * Math.PI / 8, b = (i + 1) * Math.PI / 8;
      // The transom divides the reflected lower pane from the shaded upper pane.
      const rim = i < 8 ? 0x1f3f49 : 0x6897ab;
      mesh.painted(wall(u, y, -0.15), oval(a, 1, -0.15), oval(b, 1, -0.15),
        [i < 8 ? 0x3d6c78 : 0x305865, rim, rim]);
      mesh.quad(oval(a, 1, -0.029), oval(a, 1, -0.19), oval(b, 1, -0.19), oval(b, 1, -0.029), 0x798982);
      mesh.quad(oval(a, 1, -0.19), oval(a, 0.89, -0.19), oval(b, 0.89, -0.19), oval(b, 1, -0.19), metal);
    }
    mesh.box(wall, u, y, -0.18, 1.52, 0.03, 0.04, metal);
  }
}

function drawOtherEntrances(mesh: WorldMesh) {
  mesh.batch("ground");
  // June 1212021371 shows the narrow tan course along Practice Hall and the
  // darker interlocking alley against the wall of the auditorium.
  const alleyBlocks = pavingAlong("brick", south.point(0, 0), south.point(1, 0));
  mesh.withPaving(alleyBlocks, () => {
    top(mesh, south.at, -0.43, rampToe, -4.18, -1.42, seam, seam, 0x97928b);
    top(mesh, south.at, -0.43, rampToe, -1.42, 0.01, seam, seam, 0xb8ac96);
  });
  mesh.withPaving(pavingAlong("concrete", south.point(rampToe, 0)), () =>
    top(mesh, south.at, rampToe, 42.8, -4.18, 0.01, seam, seam, 0xaaa193));
  mesh.withPaving(sharedAsphalt, () => {
    top(mesh, south.at, -2.85, rampToe, -5.76, -4.18, 0.032, 0.032, roadColor);
    top(mesh, south.at, -3.82, -0.43, -5.76, -2.82, 0.031, 0.031, roadColor);
    mesh.floor([
      { x: -148.3, z: 621.65 }, { x: -142.3, z: 621.65 },
      south.point(44.15, -6.68), south.point(25.65, -6.68), south.point(31.8, -11.9),
    ], seam, roadColor);
    mesh.floor([
      { x: -210.3, z: 653.2 }, { x: -200.7, z: 658.15 }, north.point(51.95, -4.1),
      north.point(45.3, -4.1), north.point(45.3, -9.2), { x: -214.7, z: 671.5 },
    ], seam - 0.002, roadColor);
  });
  top(mesh, north.at, 2.2, 45.3, -4.16, 0.01, seam, seam, 0xa9ab9d);
  // The northwest entrance paving ends against the asphalt apron in 1212021387.
  mesh.withPaving(pavingAlong("slab", north.point(45.3, 0), north.point(54.4, 0)), () =>
    top(mesh, north.at, 45.3, 54.4, -4.16, 0.01, seam, seam, 0xa4a6a2));
  top(mesh, north.at, 45.3, 54.4, -4.16, -3.96, seam + 0.002, seam + 0.002, 0xc7beb0);
  drawTerrace(mesh);

  mesh.batch("solid", southDoor);
  drawDoorway(mesh, south.at, 39.4, mainFloor, 3.75, "glass", 0.40);
  // The stair entrance has a flush white surround with a sensor above
  // the glass, distinct from the projecting canopy and plate at 110.
  mesh.box(south.at, 39.4, 3.99, -0.458, 4.64, 0.33, 0.075, 0xe0e3de);
  mesh.box(south.at, 38.48, 4.03, -0.53, 0.062, 0.24, 0.075, 0xb3b5ad);
  mesh.column(south.at(38.48, 3.974, -0.553), south.at(38.48, 4.078, -0.553), 0.045, 0.091, 0xf5f2e0);
  for (const [i, u] of southPots.entries()) {
    const top = mainFloor + (i % 3 === 1 ? 0.32 : 0.22);
    const p = (h: number) => south.at(u, h, -0.5);
    mesh.column(p(mainFloor), p(top), 0.13, 0.19, 0x984d3b, 7);
    mesh.column(p(top), p(top + 0.18), 0.17, 0.105, i % 3 ? 0x3b5c38 : 0x793b40, 7);
    if (i % 3 === 1) mesh.column(p(top + 0.16), p(top + 0.43), 0.076, 0.095, 0x51673d, 6);
  }
  for (const u of [38.03, 40.77]) {
    tintedPanel(mesh, south.at, u - 0.395, u + 0.395, mainFloor + 0.10, mainFloor + 2.41,
      -0.298, 0x182d29, 0x22544a);
    mesh.box(south.at, u, mainFloor + 1.08, -0.3, 0.79, 0.055, 0.03, 0xb6bdbb);
  }
  for (const u of [38.49, 40.31]) mesh.box(south.at, u, mainFloor + 0.04, -0.31, 0.064, 2.45, 0.045, 0xb2bbb5);
  tintedPanel(mesh, south.at, 38.06, 38.36, 2.64, 3.04, -0.312, 0xe0e5db, 0xf2f2ec);
  tintedPanel(mesh, south.at, 38.06, 38.36, 2.99, 3.04, -0.318, 0x345290, 0x345290);
  drawDoorway(mesh, south.at, 30.3, southFloor + 0.13, 1.72, "metal", 1.5);
  mesh.box(south.at, 30.58, 2.713, -0.298, 0.5, 0.20, 0.033, 0x363b3c);
  mesh.box(south.at, 31.21, 2.15, -0.281, 0.055, 0.16, 0.066, 0x1c2021);
  drawDoorway(mesh, south.at, 3.9, serviceFloor, 2.06, "metal", 1.48);
  // Rest the condensers on the canopy lids rather than above them.
  const metalCap = 2.05 + 0.61 + 0.065;
  for (const [u, y, boxWidth] of [[3.36, serviceFloor + metalCap, 0.95], [4.27, serviceFloor + metalCap, 0.73],
    [30.15, southFloor + 0.13 + metalCap, 0.89]]) {
    mesh.box(south.at, u, y, -0.57, boxWidth, 0.58, 0.51, 0xd5d6ca);
    const fan = (t: number) => south.at(u - 0.062 + 0.226 * Math.cos(t), y + 0.29 + 0.22 * Math.sin(t), -0.832);
    for (let i = 0; i < 16; i++) {
      mesh.triangle(south.at(u - 0.062, y + 0.29, -0.835),
        fan((i + 1) * Math.PI / 8), fan(i * Math.PI / 8), i % 2 ? 0x545d5e : 0x858b87);
    }
    tintedPanel(mesh, south.at, u - 0.11, u - 0.014, y + 0.245, y + 0.335, -0.842, 0x9a9c96, 0xc0c6c1);
  }

  mesh.batch("solid", namedDoor);
  drawDoorway(mesh, east.at, 2.85, southFloor + 0.10, 2.92, "glass", 1.06);
  roundWindows(mesh, east.at, 2.85, [5.0, 8.5, 12.0]);

  mesh.batch("solid", backDoor);
  drawDoorway(mesh, north.at, 50.22, rearFloor, 2.31, "rear", 1.62);
  mesh.box(north.at, 46.56, 0.06, -0.37, 1.27, 1.36, 0.72, 0xc0c7c7);
  for (let i = 0; i < 10; i++) {
    // The grille is inset in the condenser face. No volume behind each slot.
    const y = 0.19 + 0.11 * i;
    for (const u of [46.26, 46.86])
      tintedPanel(mesh, north.at, u - 0.25, u + 0.25, y, y + 0.061, -0.741, 0x263338, 0x556366);
  }
  // Blue upright on the planter at the turn. Its small print is unreadable.
  const post = northPlanter.to - 0.2;
  mesh.box(at, -3.54, 0.42, post, 0.29, 1.84, 0.245, 0x224a83);
  mesh.box(at, -3.54, 2.19, post, 0.305, 0.022, 0.25, 0xe4eeef);
  // The pale badge and vertical strokes face the bus apron (positive v).
  tintedPanel(mesh, at, -3.64, -3.44, 2.02, 2.15, post + 0.127, 0x7ba7ca, 0xd6e3ed);
  for (let i = 0; i < 8; i++) {
    const y = 1.21 + i * 0.098;
    tintedPanel(mesh, at, -3.60, -3.48, y, y + 0.065, post + 0.127, 0xadc6d9, 0xf4f7ee);
  }
  // Pipe turns along the corner beneath the rear-door canopy.
  mesh.box(north.at, 51.85, 0.24, -0.14, 0.10, 2.34, 0.12, 0xa5b4b3);
  mesh.box(north.at, 52.27, 0.18, -0.14, 0.96, 0.105, 0.12, 0xdfdfd6);
  // In the northwest June roadview, three circular windows sit beside the
  // tall silver ventilation duct above the lower parking canopy.
  roundWindows(mesh, north.at, 42.25, [6.65, 11.65, 16.65]);
  mesh.box(north.at, 45.0, 4.07, -0.44, 0.72, 19.82, 0.63, 0xb3c9d5);
  mesh.box(north.at, 31.45, 3.37, -0.44, 26.15, 0.72, 0.63, 0x94aeba);
  // Four bent sections connect the horizontal run to the riser.
  const bend = (i: number, r: number, z: number) => north.at(
    44.52 + r * Math.sin(i * Math.PI / 8), 4.21 - r * Math.cos(i * Math.PI / 8), z);
  for (let i = 0; i < 4; i++) {
    mesh.quad(bend(i, 0.12, -0.755), bend(i + 1, 0.12, -0.755),
      bend(i + 1, 0.84, -0.755), bend(i, 0.84, -0.755), 0xb3c9d5);
    mesh.quad(bend(i, 0.84, -0.755), bend(i + 1, 0.84, -0.755),
      bend(i + 1, 0.84, -0.13), bend(i, 0.84, -0.13), 0x829aa8);
  }
  // 1212021387: the riser reflects sky, while the horizontal run catches
  // the green bank. Join the folded metal panels at the standing seams.
  for (let y = 4.18; y <= 23.8; y += 1.43) {
    const limit = Math.min(y + 1.43, 23.89);
    tintedPanel(mesh, north.at, 44.64, 45.36, y, limit, -0.76, 0x78a3bb, 0xc6dfed);
    // The standing seams wrap the exposed faces, flush with the sheet.
    tintedPanel(mesh, north.at, 44.62, 45.38, y, y + 0.041, -0.775, 0x586675, 0x8599a0);
    for (const u of [44.62, 45.38]) mesh.quad(north.at(u,y,-0.775), north.at(u,y+0.041,-0.775),
      north.at(u,y+0.041,-0.105), north.at(u,y,-0.105), 0x657985);
  }
  for (let u = 18.4; u <= 44.5; u += 1.13) {
    const limit = Math.min(u + 1.13, 44.52);
    tintedPanel(mesh, north.at, u, limit, 3.37, 4.09, -0.76, 0xb9c6c5, 0x637f7f);
    tintedPanel(mesh, north.at, u - 0.019, u + 0.019, 3.36, 4.10, -0.775, 0x45535b, 0x8599a0);
    top(mesh, north.at, u - 0.019, u + 0.019, -0.775, -0.105, 3.36, 3.36, 0x414b4f);
  }
  for (let u = 18.63; u < 44.5; u += 3.39) {
    mesh.box(north.at, u, 3.31, -0.395, 0.067, 0.063, 0.79, 0x414b4f);
    mesh.column(north.at(u, 2.94, -0.024), north.at(u, 3.325, -0.71), 0.035, 0.035, 0x505b61, 4, false);
  }
  const shedStart = 10.7, shedEnd = 45.4, shedDepth = -5.865;
  mesh.box(north.at, (shedStart + shedEnd) / 2, 0, shedDepth, shedEnd - shedStart, 2.32, 4.97, 0x929785);
  // 1212021387. Pale sheet roof, deep folded edge and a dark framed
  // rectangle on the end wall. Its lower part is obscured by a parked car.
  top(mesh, north.at, shedStart - 0.22, shedEnd + 0.22, -8.49, -3.21, 2.38, 3.14, 0xc7d4d7);
  mesh.quad(north.at(shedEnd, 2.31, -8.49), north.at(shedEnd, 2.38, -8.49),
    north.at(shedEnd, 3.14, -3.21), north.at(shedEnd, 2.31, -3.21), 0x7d8277);
  const rim = shedEnd + 0.22;
  const fascia = (x: number, low: number, high: number, color: number) =>
    mesh.quad(north.at(x, low, -8.49), north.at(x, high, -8.49),
      north.at(x, high + 0.76, -3.21), north.at(x, low + 0.76, -3.21), color);
  fascia(rim, 2.02, 2.38, 0x435568);
  fascia(rim + 0.01, 2.08, 2.11, 0x8796a5);
  tintedPanel(mesh, north.at, shedStart - 0.22, rim, 2.02, 2.38, -8.49, 0x42556b, 0x667484);
  const endPanel = (x: number, a: number, b: number, y: number, h: number, color: number) =>
    mesh.quad(north.at(x,y,a), north.at(x,h,a), north.at(x,h,b), north.at(x,y,b), color);
  endPanel(shedEnd + 0.012, -6.31, -4.17, 0.55, 1.74, 0x292e2b);
  endPanel(shedEnd + 0.024, -6.23, -4.25, 0.63, 1.66, 0x676a60);
  for (let u = 19.4; u <= 43; u += 5.7) {
    mesh.box(north.at, u, 0.05, -3.34, 2.70, 2.18, 0.11, 0x914f42);
    mesh.box(north.at, u, 0.05, -3.26, 0.047, 2.18, 0.052, 0x503f37);
  }
}

export function drawPracticeEntrance(mesh: WorldMesh) {
  drawApproach(mesh);
  mesh.batch("solid", practiceEntranceDoor);
  drawRamp(mesh);
  drawDoor(mesh);
  drawPlanters(mesh);
  drawHydrant(mesh);
  drawWestBank(mesh);
  drawOtherEntrances(mesh);
}
