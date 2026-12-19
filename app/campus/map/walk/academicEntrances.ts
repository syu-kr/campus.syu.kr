import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";
import { samuelBuilding, samuelFrontWall, smithBuilding, smithFrontWall, theologyBuilding, theologyFrontWall } from "./westAcademicGeometry";
import {
  studentCenterBuilding, studentCenterLoungeFraction, studentCenterLoungeWall, studentCenterMainWall, studentCenterTowerLabel,
  studentCenterNorthWall, studentCenterGlassLabels,
} from "./studentCenterBuilding";
import { drawStudentCourt, studentCourtFootprints, studentCourtHeight, studentStair } from "./studentWestCourt";

// Visible approach geometry from school VR 02, 03, 06 and 37. Dimensions are photo estimates.
function frontageLine({ x: ax, z: az }: WorldPoint, { x: bx, z: bz }: WorldPoint, height: number, fraction: number) {
  const width = Math.hypot(bx - ax, bz - az), yaw = -Math.atan2(bz - az, bx - ax);
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const origin = { x: ax + (bx - ax) * fraction, z: az + (bz - az) * fraction };
  const at = frame(origin.x, origin.z, yaw);
  const point = (u: number, v: number): WorldPoint => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  };
  const local = (x: number, z: number) => {
    const dx = x - origin.x, dz = z - origin.z;
    return [dx * cos - dz * sin, dx * sin + dz * cos] as const;
  };
  const axis: [number, number] = [cos, -sin];
  return { origin, point, local, at, yaw, width, height, right: axis };
}

const theology = frontageLine(...theologyFrontWall, theologyBuilding.height, 0.5);
const smith = frontageLine(...smithFrontWall, smithBuilding.height, 0.48);
const samuel = frontageLine(...samuelFrontWall, samuelBuilding.height, 0.5);
const student = frontageLine(...studentCenterMainWall, studentCenterBuilding.height, 0.5);
const studentNorth = frontageLine(...studentCenterNorthWall, studentCenterBuilding.height, 0.5);
// The 2024 school floor plan places the dining vestibule beside the stair
// core. June 2026 roadview shows its low glass entrance from the west forecourt.
const studentLounge = frontageLine(...studentCenterLoungeWall, studentCenterBuilding.height, studentCenterLoungeFraction);
type Site = ReturnType<typeof frontageLine>;
const pavingY = 0.046;
const stone = 0xdad5c6;

function access(site: Site, toe: number, head: number, halfWidth: number, count: number, landing: number, routeStart: number) {
  const start = { ...site.point(0, routeStart), yaw: site.yaw, pitch: 0.008 };
  const door = site.point(0, -0.53);
  return { site, toe, head, halfWidth, count, landing, routeStart,
    start, door, approach: [start, site.point(0, toe - 0.3), site.point(0, head + 0.26), door] };
}
const theologyAccess = access(theology, -6.2, -4.7, 8.9, 3, 0.52, -20.4);
// School accessibility inventory and June 2026 panoramas 1212020322/326:
// the rail-lined run rises from the right side toward the same 1F porch.
const theologyRamp = { high: 8.9, low: 16.2, inner: -2.55, outer: -4.50, apron: 17.55 };
export const theologyRampApproach = [
  theologyAccess.start, theology.point(0, -6.82), theology.point(17.0, -6.82),
  theology.point(17.0, -3.51), theology.point(8.72, -3.51),
  theology.point(8.46, -2.12), theology.point(0, -2.12), theologyAccess.door,
];
const smithAccess = access(smith, -1.6, -0.93, 2.8, 0, 0.11, -9.2);
// June 2026 roadviews and the aerial footprint show the brick walk on the
// building side of the diagonal road, with an asphalt seam at its curb.
const theologyRoadEdge = [
  { x: -255.4, z: 397.9 }, { x: -245.5, z: 406.2 },
  { x: -224.1, z: 416.0 }, { x: -211.6, z: 421.8 },
];
const theologyPath = [
  theology.point(-8.9, -8.9), theology.point(8.9, -17.45),
  theology.point(8.9, theologyAccess.toe), theology.point(-8.9, theologyAccess.toe),
];
const theologyPaving = pavingAlong("brick", theology.origin, theology.point(0, 1));
const theologySlabs = pavingAlong("slab", theology.origin, theology.point(0, 1));
const curbGrade = 0.10;

// School VR 03 from the doorway and the round gravel bed: the crossing
// broadens along the hedge, with flush stone edging around both curves.
const smithEdge = [
  [-7.8, -4.3], [-5.4, -4.5], [-4.0, -5.1], [-3.24, -6.4], [-2.8, -9.2],
  [2.8, -9.2], [3.13, -6.65], [3.74, -5.38], [4.8, -4.61], [6.15, -4.3], [10.4, -4.35],
] as const;
const smithPath = [
  ...smithEdge.map(([u, v]) => smith.point(u, v)),
  smith.point(10.4, -1.6), smith.point(-7.8, -1.6),
];
const samuelAccess = access(samuel, -2.5, -1.16, 5.0, 3, 0.48, -27.6);
// S0. The narrow path in VR 06 passes in front of the lowest tread.
// Flare away from both recessed wings before reaching the projecting porch.
const frontageStations = [[-31, -1.25], [-11, -1.25], [-6, -4.15], [6, -4.15], [11, -1.25], [31, -1.25]];
const frontageHalf = 1.2;
const lawnEdge = frontageStations[2][1] - frontageHalf;
export const samuelFrontWalk = frontageStations.map(([u, v]) => samuel.point(u, v));
const frontageWalk = [
  ...frontageStations.map(([u, v]) => samuel.point(u, v - frontageHalf)),
  ...frontageStations.map(([u, v]) => samuel.point(u, v + frontageHalf)).reverse(),
];
// The orthophoto shows the wider entrance axis and the two narrow branches
// around the four lawns. School VR 06 shows the pale stone rim along the lawn.
const samuelCourt = [
  [-319.4, 520.4], [-315.7, 525.6], [-312.6, 522.4], [-307.0, 518.2],
  [-303.0, 517.0], [-298.7, 518.2], [-293.7, 522.2], [-286.0, 525.1],
  [-284.6, 523.2], [-292.2, 519.8], [-295.8, 516.7], [-296.9, 513.3],
  [-295.0, 509.5], [-290.0, 505.1], [-284.1, 501.2], [-286.7, 496.0],
  [-291.4, 499.2], [-297.2, 503.7], [-301.5, 505.2], [-306.0, 503.9],
  [-309.2, 499.0], [-310.0, 495.5], [-312.2, 495.8], [-311.1, 500.9],
  [-308.7, 506.0], [-308.1, 509.1], [-309.2, 512.5], [-312.9, 515.0],
  [-315.5, 516.6],
].map(([x, z]) => ({ x, z }));
const samuelCourtOpenEdges = [0, 7, 14, 21];
export const samuelEastMouth = {
  x: (samuelCourt[7].x + samuelCourt[8].x) / 2,
  z: (samuelCourt[7].z + samuelCourt[8].z) / 2,
};
const studentAccess = access(student, studentStair.toe, studentStair.head, 2.25, studentStair.count, studentStair.landing, -9.8);
const studentLoungeAccess = access(studentLounge, -1.42, -0.93, 1.42, 0, 0.11, -8.65);
const entries = [theologyAccess, smithAccess, samuelAccess, studentAccess, studentLoungeAccess];
export const academicEntrances = {
  theology: theologyAccess, smith: smithAccess, samuel: samuelAccess,
  student: studentAccess, studentLounge: studentLoungeAccess,
};

export function academicEntranceHeight(x: number, z: number) {
  const courtHeight = studentCourtHeight(x, z);
  if (courtHeight !== undefined && courtHeight > studentStair.apron) return courtHeight;
  const [rampU, rampV] = theology.local(x, z);
  const { high, low, outer, inner, apron } = theologyRamp;
  if (rampU >= high && rampU <= apron && rampV >= outer && rampV <= inner)
    return theologyRampHeight(rampU);
  if (rampU >= 0 && rampU <= apron && rampV >= -7.4 && rampV < -6.2)
    return pavingY;
  if (rampU >= low && rampU <= apron && rampV >= -6.2 && rampV < outer)
    return pavingY;
  for (const { site, toe, head, halfWidth, count, landing, routeStart } of entries) {
    if (site === student) continue;
    if (Math.abs(x - site.origin.x) > 31 || Math.abs(z - site.origin.z) > 31) continue;
    const [u, v] = site.local(x, z);
    if (Math.abs(u) <= halfWidth && v >= toe && v < 0.01) {
      if (v >= head) return landing;
      const ratio = (v - toe) / (head - toe);
      return pavingY + (landing - pavingY) * (count ? (Math.floor(ratio * count) + 1) / count : ratio);
    }
    if (site !== theology && site !== smith && site !== samuel &&
      Math.abs(u) < halfWidth && v >= routeStart - 0.01 && v < toe) return pavingY;
  }
  if (courtHeight !== undefined) return courtHeight;
  if (rampU > -40 && rampU < 34 && rampV > -37 && rampV < 0) {
    for (const { curb, walk } of theologyRoadside)
      if (insideRing(x, z, curb) || insideRing(x, z, walk)) return curbGrade;
    if (insideRing(x, z, theologyPath)) return pavingY;
  }
  if (Math.abs(x - smith.origin.x) < 18 && Math.abs(z - smith.origin.z) < 18 && insideRing(x, z, smithPath)) return pavingY;
  if (x >= -338 && x <= -284 && z >= 494 && z <= 547 &&
    (insideRing(x, z, samuelCourt) || insideRing(x, z, frontageWalk))) return pavingY;
}

const theologyRoadside = theologyRoadEdge.slice(1).map((b, index) => {
  const a = theologyRoadEdge[index];
  const offset = ({ x, z }: WorldPoint, meters: number) => ({ x: x - meters * 0.44, z: z + meters * 0.90 });
  const strip = (start: number, end: number) => [offset(a, start), offset(b, start), offset(b, end), offset(a, end)];
  return { edge: [a, b], roadShoulder: strip(-1.65, -0.17), drain: strip(-0.20, 0),
    curb: strip(0, 0.16), walk: strip(0.16, 2.00) };
});

function drawTheologyForecourt(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(theologySlabs, () => mesh.floor(theologyPath, pavingY, 0x929795));
  for (const { edge: [a, b], roadShoulder, drain, curb, walk } of theologyRoadside) {
    const asphalt = pavingAlong("asphalt", a, b);
    mesh.withPaving(asphalt, () => {
      mesh.floor(roadShoulder, 0.031, 0x707574);
      mesh.floor(drain, 0.039, 0x5f625e);
    });
    mesh.withPaving(pavingAlong("slab", a, b), () => mesh.floor(curb, curbGrade + 0.002, 0xcac9be));
    mesh.withPaving(pavingAlong("brick", a, b), () => mesh.floor(walk, curbGrade, 0xc4aa91));
    mesh.quad([a.x, 0.037, a.z], [a.x, curbGrade, a.z], [b.x, curbGrade, b.z], [b.x, 0.037, b.z], 0x9fa096);
  }
  // June 1212020330 / 0334: short yellow hatching beside the granite
  // edge ends at the corner before the basement court.
  const [a, b] = theologyRoadEdge;
  const edge = frame(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
  for (let i = 0; i < 10; i++) {
    const d = 0.48 + 1.24 * i;
    mesh.quad(edge(0.24, 0.043, d), edge(0.24, 0.043, d + 0.22),
      edge(0.99, 0.043, d + 0.79), edge(0.99, 0.043, d + 0.57), 0xe0bc48);
  }
}

function drawSmithForecourt(mesh: WorldMesh) {
  mesh.batch("ground");
  const material = pavingAlong("interlockingBlock", smith.origin, smith.point(0, 1));
  mesh.withPaving(material, () => mesh.floor(smithPath, pavingY, 0x9e9486));
  // VR 03, facing the door. Both beds follow the existing curved border.
  mesh.withPaving(pavingAlong("gravel", smith.origin), () => {
    const border = smithEdge.map(([u, v]) => smith.point(u, v));
    mesh.floor([...border.slice(0, 5), smith.point(-7.8, -9.2)], 0.030, 0x939089);
    mesh.floor([...border.slice(5), smith.point(10.4, -9.1)], 0.030, 0x939089);
  });
  for (let i = 1; i < smithEdge.length; i++) {
    if (i === 5) continue; // The block walk continues toward the existing footpath.
    const [u, v] = smithEdge[i - 1], [end, next] = smithEdge[i];
    const [a, b, c, d] = [smith.point(u, v), smith.point(end, next),
      smith.point(end, next + 0.13), smith.point(u, v + 0.13)];
    mesh.floor([a, b, c, d], pavingY + 0.003, 0xbdbdb0);
  }
}

function theologyRampHeight(u: number) {
  const { high, low } = theologyRamp;
  const rise = (low - Math.min(u, low)) / (low - high);
  return pavingY + (theologyAccess.landing - pavingY) * rise;
}

function drawTheologyRamp(mesh: WorldMesh) {
  const { at } = theology;
  const { high, low, outer, inner, apron } = theologyRamp;
  mesh.batch("ground");
  mesh.withPaving(theologyPaving, () => {
    slab(mesh, theology, 0, apron, -7.4, -6.2, pavingY, 0xb1a495);
    slab(mesh, theology, low, apron, -6.2, inner, pavingY, 0xb1a495);
  });
  mesh.batch("solid", theology.origin);
  const upper = theologyRampHeight(high);
  mesh.withPaving(theologySlabs, () => {
    mesh.quad(at(high, upper, outer), at(high, upper, inner),
      at(low, pavingY, inner), at(low, pavingY, outer), stone);
  });
  for (const v of [outer, inner]) {
    mesh.quad(at(high, pavingY, v), at(high, upper, v),
      at(low, pavingY, v), at(low, pavingY - 0.02, v), 0xc6c5bb);
    for (const rail of [0.46, 0.83]) {
      mesh.quad(at(high, upper + rail, v), at(high, upper + rail + 0.047, v),
        at(low, pavingY + rail + 0.047, v), at(low, pavingY + rail, v), 0xd1d5d0);
    }
    for (let i = 0; i <= 6; i++) {
      const u = high + (low - high) * i / 6;
      facing(mesh, theology, u, theologyRampHeight(u), v, 0.047, 0.88, 0xd1d5d0);
    }
  }
}

function slab(mesh: WorldMesh, { at }: Site, left: number, right: number, toe: number, head: number,
  y: number, color: number, top = y) {
  mesh.quad(at(left, y, toe), at(left, top, head), at(right, top, head), at(right, y, toe), color);
}

function drawSamuelCourt(mesh: WorldMesh) {
  mesh.batch("ground");
  const pavers = pavingAlong("interlockingBlock", samuelAccess.start, samuelAccess.door);
  mesh.withPaving(pavers, () => {
    mesh.floor(frontageWalk, pavingY, 0x9d8e7b);
    mesh.floor(samuelCourt, pavingY, 0x9d8e7b);
    // Pale block inlays show through the weathered paving in VR 06.
    // VR 06: repeated stepped lozenges on the approach. Keep the lawn crossing flush.
    for (const v of [-23.2, -17.8, -12.4, -7]) {
      for (const offset of [-2, -1, 0, 1, 2]) {
        const half = 1.03 - Math.abs(offset) * 0.35, t = v + offset * 0.35;
        slab(mesh, samuel, -half, half, t - 0.175, t + 0.175, pavingY + 0.003, 0xc9b89d);
      }
    }
  });
  for (const [i, a] of samuelCourt.entries()) {
    if (samuelCourtOpenEdges.includes(i)) continue;
    const b = samuelCourt[(i + 1) % samuelCourt.length];
    // Leave a flush opening where the branch enters the central approach.
    const [u, v] = samuel.local(a.x, a.z), [s, t] = samuel.local(b.x, b.z);
    if (v >= lawnEdge && t >= lawnEdge) continue;
    const clip = () => samuel.point(u + (s - u) * (lawnEdge - v) / (t - v), lawnEdge);
    const edgeStart = v > lawnEdge ? clip() : a;
    const edgeEnd = t > lawnEdge ? clip() : b;
    const length = Math.hypot(edgeEnd.x - edgeStart.x, edgeEnd.z - edgeStart.z);
    const edge = frame(edgeStart.x, edgeStart.z, Math.atan2(edgeEnd.x - edgeStart.x, edgeEnd.z - edgeStart.z));
    const y = pavingY + 0.012;
    mesh.quad(edge(-0.075, y, 0), edge(-0.075, y, length), edge(0.075, y, length), edge(0.075, y, 0), 0xc4bfb3);
  }
}

function approach(mesh: WorldMesh, entry: typeof theologyAccess) {
  const { site, toe, head, halfWidth, count, landing, routeStart } = entry;
  if (site === student) return drawStudentCourt(mesh);
  const studentWalk = site === studentLounge;
  const studentStone = pavingAlong("slab", site.origin, site.point(0, 1));
  if (site === samuel) {
    drawSamuelCourt(mesh);
  } else if (site !== theology && site !== smith && !studentWalk) {
    mesh.batch("ground");
    slab(mesh, site, -halfWidth, halfWidth, routeStart, toe, pavingY, 0xb29b82);
    slab(mesh, site, -halfWidth - 0.18, -halfWidth, routeStart, toe, pavingY + 0.006, 0xcdc6b7);
    slab(mesh, site, halfWidth, halfWidth + 0.18, routeStart, toe, pavingY + 0.006, 0xcdc6b7);
    for (let v = routeStart + 0.65; v < toe; v += 0.65)
      slab(mesh, site, -halfWidth, halfWidth, v, v + 0.02, pavingY + 0.002, 0x9f8c77);
  }
  mesh.batch("solid", site.origin);
  if (count) {
    const tread = (head - toe) / count;
    for (let i = 0; i < count; i++) {
      const y = pavingY + (landing - pavingY) * (i + 1) / count;
      const previous = y - (landing - pavingY) / count;
      const a = toe + tread * i, b = a + tread;
      const { at } = site;
      slab(mesh, site, -halfWidth, halfWidth, a, b, y, stone);
      mesh.quad(at(-halfWidth, previous, a), at(-halfWidth, y, a), at(halfWidth, y, a), at(halfWidth, previous, a), stone);
      for (const u of [-halfWidth, halfWidth]) {
        mesh.quad(at(u, pavingY, a), at(u, y, a), at(u, y, b), at(u, pavingY, b), stone);
      }
    }
  } else if (studentWalk) {
    mesh.withPaving(studentStone, () => slab(mesh, site, -halfWidth, halfWidth, toe, head, pavingY, stone, landing));
  } else slab(mesh, site, -halfWidth, halfWidth, toe, head, pavingY, stone, landing);
  mesh.box(site.at, 0, pavingY, head * 0.5, halfWidth * 2, landing - pavingY, -head + 0.02, stone);
}

function doors(mesh: WorldMesh, site: Site, base: number, width: number) {
  const { at } = site;
  mesh.box(at, 0, base, -0.12, width, 2.76, 0.23, 0x365257);
  facing(mesh, site, 0, base + 2.09, -0.25, width, 0.66, 0x2b4549);
  for (const u of [-width / 2, -width / 4, 0, width / 4, width / 2])
    facing(mesh, site, u, base, -0.30, 0.067, 2.78, 0xd5d9d4);
  facing(mesh, site, 0, base + 2.03, -0.31, width, 0.077, 0xbabdb5);
  for (const u of [-0.29, 0.29]) mesh.box(at, u, base + 0.83, -0.34, 0.043, 0.44, 0.043, 0xd1c5af);
}

function facing(mesh: WorldMesh, { at }: Site, u: number, y: number, v: number, width: number, height: number, color: number) {
  const left = u - width / 2, right = u + width / 2;
  mesh.quad(at(left, y, v), at(left, y + height, v), at(right, y + height, v), at(right, y, v), color);
}

function gable(mesh: WorldMesh, site: Site, u: number, width: number, near: number, far: number, eave: number, height: number, color: number) {
  const { at } = site, a = u - width / 2, b = u + width / 2;
  mesh.triangle(at(a, eave, near), at(u, eave + height, near), at(b, eave, near), color);
  mesh.quad(at(a, eave, near), at(a, eave, far), at(u, eave + height, far), at(u, eave + height, near), color);
  mesh.quad(at(u, eave + height, near), at(u, eave + height, far), at(b, eave, far), at(b, eave, near), color);
}

function theologyFacade(mesh: WorldMesh) {
  const { at, width: w, height: h } = theology;
  mesh.box(at, 0, 0, -0.06, w, h, 0.17, 0x9e6755);
  for (let row = 0; row < 4; row++)
    for (let u = -w / 2 + 1.4; u < w / 2 - 0.9; u += 2.45) {
      if (!row && Math.abs(u) < 3.2) continue;
      const y = 1.28 + row * 3.2;
      facing(mesh, theology, u, y, -0.21, 1.12, 1.74, 0xcfc9b9);
      facing(mesh, theology, u, y + 0.09, -0.25, 0.93, 1.56, 0x688e95);
      facing(mesh, theology, u, y + 0.09, -0.265, 0.066, 1.56, stone);
      facing(mesh, theology, u, y + 1.04, -0.268, 0.93, 0.065, stone);
    }
  // Kakao 1212020322. The pale beam and piers shade the ground floor
  // outside the central portico. Keep all faces behind the actual ramp.
  const half = w / 2;
  for (const side of [-1, 1]) {
    const span = half - 8.46;
    const u = side * (8.46 + span / 2);
    facing(mesh, theology, u, 0.25, -0.17, span, 3.07, 0x704c42);
    facing(mesh, theology, u, 3.32, -0.32, span, 0.28, stone);
    facing(mesh, theology, u, 0, -0.32, span, 0.45, 0xb9afa1);
    for (let i = 0; i < 4; i++) {
      const post = side * (8.59 + i * (span - 0.37) / 3);
      facing(mesh, theology, post, 0.44, -0.37, 0.43, 2.9, 0xe9dfcb);
      facing(mesh, theology, post + side * 0.22, 0.44, -0.38, 0.11, 2.9, 0xaba898);
    }
  }
  doors(mesh, theology, theologyAccess.landing, 5);
  for (const u of [-6.9, -2.35, 2.35, 6.9]) {
    const y = theologyAccess.landing;
    mesh.box(at, u, y, -3.84, 1.45, 0.31, 1.45, stone);
    mesh.column(at(u, y + 0.31, -3.84), at(u, 6.75, -3.84), 0.63, 0.55, stone, 12);
    mesh.box(at, u, 6.66, -3.84, 1.48, 0.27, 1.42, stone);
  }
  mesh.box(at, 0, 6.91, -2.14, 16.7, 0.59, 4.85, stone);
  gable(mesh, theology, 0, 16.9, -4.66, 0.35, 7.5, 2.15, 0xbab8a7);
  // Kakao 1212020326: projecting white cornice and dentils beneath the pediment.
  facing(mesh, theology, 0, 7.34, -4.7, 17.1, 0.19, stone);
  for (let u = -7.8; u < 8; u += 1.3)
    facing(mesh, theology, u, 7.07, -4.57, 0.39, 0.24, 0xf3efe3);
  for (const u of [-8.44, 8.44]) {
    mesh.quad(at(u, 7.47, -4.69), at(u, 7.66, -4.69),
      at(0, 9.82, -4.69), at(0, 9.63, -4.69), 0xf3efe3);
  }
  mesh.box(at, 0, h - 1.0, 3.6, 7.3, 6.0, 6.3, 0x956457);
  mesh.box(at, 0, h + 4.8, 3.6, 8.0, 0.48, 6.9, stone);
  mesh.box(at, 0, h + 5.3, 3.6, 3.5, 2.1, 3.4, 0x996b55);
  mesh.column(at(0, h + 7.4, 3.6), at(0, h + 14.1, 3.6), 1.6, 0.04, 0x4c7869, 6);
}

function smithFacade(mesh: WorldMesh) {
  const { at, width: w } = smith;
  mesh.box(at, 0, 0, -0.05, w, 3.95, 0.18, 0xdfdbca);
  for (const u of [-9.3, -5.75, 5.75, 9.3]) {
    mesh.box(at, u, 0.91, -0.17, 2.72, 1.95, 0.1, 0x668987);
    facing(mesh, smith, u, 2.42, -0.24, 2.72, 0.09, stone);
    facing(mesh, smith, u, 0.86, -0.24, 2.72, 0.09, stone);
    for (let i = -4; i <= 4; i++)
      facing(mesh, smith, u + i * 0.31, 0.91, -0.26, i ? 0.036 : 0.08, 1.55, 0xb6b5a4);
  }
  doors(mesh, smith, smithAccess.landing, 4.45);
  mesh.box(at, 0, 2.91, -0.64, 5.7, 0.32, 1.32, stone);
  for (const u of [-2.6, 2.6]) mesh.box(at, u, 0.11, -0.93, 0.35, 2.82, 0.39, stone);
  // VR 03: the green gable is behind the flat, numbered entry surround.
  gable(mesh, smith, 0, 7.65, -0.22, 3.35, 3.92, 2.06, 0x67966b);
  facing(mesh, smith, 0, 2.51, -1.324, 2.96, 0.69, 0xe0d8bf);
}

function samuelFacade(mesh: WorldMesh) {
  const { at, width: w, height: h } = samuel;
  mesh.box(at, 0, 0, -0.045, w, h, 0.22, 0xd8d3c5);
  for (const u of [-3.46, 0, 3.46]) {
    mesh.box(at, u, 2.92, -0.39, 3.19, h - 2.62, 0.5, 0x5f929b);
    for (let y = 4.15; y < h; y += 1.22) facing(mesh, samuel, u, y, -0.7, 3.2, 0.09, stone);
    for (const dx of [-0.53, 0.53]) facing(mesh, samuel, u + dx, 2.92, -0.69, 0.066, h - 2.62, 0xb5bfba);
    gable(mesh, samuel, u, 3.65, -0.87, 4, h + 0.04, 1.8, stone);
  }
  for (const u of [-5.2, -1.75, 1.75, 5.2]) mesh.box(at, u, 0.18, -0.53, 0.5, h + 0.42, 0.62, stone);
  // VR 06: narrow brick piers divide the long window bands on both wings.
  const points = samuelBuilding.points;
  for (const [a, b] of [[points[10], points[9]], [points[6], points[5]]]) {
    const side = frontageLine(a, b, h, 0);
    for (let i = 0; i < 8; i++) {
      const u = 0.23 + (side.width - 0.46) * i / 7;
      facing(mesh, side, u, 0.02, -0.15, 0.42, h - 0.1, 0x9d695b);
    }
    for (let row = 0; row < 3; row++) {
      const y = row * h / 3 + 0.9;
      for (let i = 0; i < 7; i++) {
        const u = 0.23 + (side.width - 0.46) * (i + 0.5) / 7;
        facing(mesh, side, u, y, -0.135, 0.088, 1.84, 0xcdd8d6);
      }
      facing(mesh, side, side.width / 2, y + 1.18, -0.13, side.width - 1.1, 0.072, 0xc9d5cd);
    }
    facing(mesh, side, side.width / 2, h - 0.26, -0.18, side.width, 0.28, stone);
  }
  doors(mesh, samuel, samuelAccess.landing, 4.5);
}

function studentFacade(mesh: WorldMesh) {
  for (const site of [student, studentNorth]) {
    doors(mesh, site, studentAccess.landing, 3.82);
    mesh.box(site.at, 0, 4.16, -0.65, 4.42, 0.26, 1.45, stone);
  }
}

function studentLoungeFacade(mesh: WorldMesh) {
  const sill = studentLoungeAccess.landing;
  facing(mesh, studentLounge, -0.38, sill, -0.19, 3.55, 6.05, 0x729393);
  for (const u of [-2.14, -1.03, 0.21, 1.38])
    facing(mesh, studentLounge, u, sill, -0.21, 0.07, 6.05, 0xb3bab7);
  for (const y of [2.53, 3.66, 4.85, 6.11])
    facing(mesh, studentLounge, -0.38, y, -0.23, 3.55, 0.07, 0xb3bab7);
  facing(mesh, studentLounge, 4.04, sill, -0.17, 5.23, 2.77, 0x849d96);
  for (const u of [1.43, 2.69, 4.02, 5.41, 6.64])
    facing(mesh, studentLounge, u, sill, -0.21, 0.057, 2.77, 0xb3bab7);
  facing(mesh, studentLounge, 4.04, 2.89, -0.32, 5.25, 0.11, stone);
  facing(mesh, studentLounge, 0, sill, -0.31, 1.84, 2.44, 0x456466);
  for (const u of [-0.92, 0, 0.92])
    facing(mesh, studentLounge, u, sill, -0.34, 0.066, 2.44, 0xb3bab7);
  facing(mesh, studentLounge, 0, sill + 2.02, -0.34, 1.84, 0.055, 0xb3bab7);
  for (const u of [-0.16, 0.16])
    facing(mesh, studentLounge, u, sill + 0.84, -0.37, 0.045, 0.38, 0xd1c5af);
  // 1212020673. The notices on the panes are not legible.
  for (const u of [-1.51, -0.61, 0.65, 1.11]) {
    facing(mesh, studentLounge, u, 1.12, -0.38, 0.34, 0.52, 0xe0dfd4);
    facing(mesh, studentLounge, u, 1.47, -0.39, 0.34, 0.14, 0x719aae);
  }
  facing(mesh, studentLounge, 4.04, 0.19, -0.24, 5.23, 0.088, 0xb7bab2);
}

export const academicEntranceFootprints = [
  ...studentCourtFootprints,
  ...[-6.9, -2.35, 2.35, 6.9].map(u => ({ points: [
    theology.point(u - 0.70, -4.57), theology.point(u - 0.70, -3.13),
    theology.point(u + 0.70, -3.13), theology.point(u + 0.70, -4.57),
  ] })),
  ...[theologyRamp.outer, theologyRamp.inner].map(v => ({ points: [
    theology.point(theologyRamp.high, v - 0.038), theology.point(theologyRamp.low, v - 0.038),
    theology.point(theologyRamp.low, v + 0.038), theology.point(theologyRamp.high, v + 0.038),
  ] })),
];

export const academicEntranceLabels: WorldLabel[] = [
  { text: "3 스미스관", center: smith.at(0, 2.86, -1.34), right: smith.right, width: 2.46, height: 0.44, color: "#4c584e" },
  { text: "사무엘관", center: samuel.at(0, 3.22, -0.72), right: samuel.right, width: 2.04, height: 0.33, color: "#e4e2d8" },
  studentCenterTowerLabel,
  ...studentCenterGlassLabels,
];

export function drawAcademicEntrances(mesh: WorldMesh) {
  for (const entry of entries) approach(mesh, entry);
  drawTheologyForecourt(mesh);
  drawTheologyRamp(mesh);
  drawSmithForecourt(mesh);
  const facades = [theologyFacade, smithFacade, samuelFacade, studentFacade, studentLoungeFacade];
  entries.forEach(({ site }, index) => {
    mesh.batch("solid", site.origin);
    facades[index](mesh);
  });
}
