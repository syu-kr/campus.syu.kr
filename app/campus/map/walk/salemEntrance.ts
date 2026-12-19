import geography from "./campus-geometry.json";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { insideRing } from "./groundMovement";
import type { WorldLabel } from "./worldLabels";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// SYU's Salem guest entrance photo and June 2026 Kakao 1212021476 show the B1
// glass doors and tactile line. The 2018 tender plan relates the paved court
// (EL 67.00) to the lobby (EL 67.20). Fit the wing to OSM way 382309971.
const dorm = geography.buildings.find(building => building.id === 382309971)!;
const [, [, bx, bz], [, ax, az]] = dorm.nodes;
const yaw = -Math.atan2(bz - az, bx - ax);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const origin = { x: ax + 5.85 * cos, z: az - 5.85 * sin };
const at = frame(origin.x, origin.z, yaw);
const point = (u: number, v: number): WorldPoint => {
  const [x, , z] = at(u, 0, v);
  return { x, z };
};
const local = (x: number, z: number) => ({
  u: (x - origin.x) * cos - (z - origin.z) * sin,
  v: (x - origin.x) * sin + (z - origin.z) * cos,
});
const rectangle = (left: number, right: number, toe: number, head: number) =>
  [point(left, toe), point(left, head), point(right, head), point(right, toe)];

const street = 0.042, threshold = 0.20, courtFoot = -9.7, courtHead = -1.0, apronFoot = -11.82;
const courtLeft = -7.6, courtRight = 9.4, doorDepth = -0.51;
const apronLevel = street - 0.002;
const guideU = 0.45, doorU = 1.42, guideTurn = -2.95, guideEnd = -1.35;
const courtHeight = (v: number) => street + (threshold - street) *
  Math.max(0, Math.min(1, (v - courtFoot) / (courtHead - courtFoot)));
const laneMidpoint = point(1.0, -12.8);
const start = { ...point(guideU, -16.55), yaw, pitch: -0.09 };
const door = point(doorU, doorDepth);
const courtApproach = [point(guideU, courtFoot), point(guideU, guideTurn),
  point(doorU, guideEnd), point(doorU, courtHead), door];

export const salemEntrance = {
  start, door,
  approach: [start, point(guideU, -12.8), ...courtApproach],
};

// The lane appears behind the church in Kakao 1212021585 and in front of
// Salem in 1212021484/1476. Its southwest end meets the Peniel alley.
const lane = [
  { x: -444.8, z: 590.4 }, { x: -450.9, z: 600.3 }, { x: -444.6, z: 608.8 },
  { x: -435.7, z: 614.4 }, { x: -426.0, z: 619.0 }, { x: -415.1, z: 621.6 },
  { x: -402.8, z: 625.7 }, { x: -397.0, z: 628.4 }, laneMidpoint,
  { x: -385.2, z: 634.5 }, { x: -376.8, z: 640.1 }, { x: -368.1, z: 646.1 },
];
export const salemLaneApproach = [...lane.slice(0, 9), ...courtApproach];

const laneHalfWidths = [1.725, 2.0, 2.45, 2.8, 2.8, 2.8, 2.8, 2.8, 2.8, 2.8, 2.8, 2.8];
const laneEdges = lane.map((p, i) => {
  const a = lane[Math.max(0, i - 1)], b = lane[Math.min(lane.length - 1, i + 1)];
  const dx = b.x - a.x, dz = b.z - a.z, half = laneHalfWidths[i] / Math.hypot(dx, dz);
  return [{ x: p.x - dz * half, z: p.z + dx * half }, { x: p.x + dz * half, z: p.z - dx * half }];
});
const laneRing = [...laneEdges.map(([left]) => left), ...laneEdges.slice().reverse().map(([, right]) => right)];
export const salemRearSeam = laneEdges[laneEdges.length - 1];
const verge = 0.075;
const walkwayInner = laneEdges.slice(5).map(([, right]) => right);
const walkwayOuter = laneEdges.slice(5).map(([left, right]) => {
  const dx = right.x - left.x, dz = right.z - left.z, scale = 1.48 / Math.hypot(dx, dz);
  return { x: right.x + dx * scale, z: right.z + dz * scale };
});
const walkwayRing = [...walkwayInner, ...walkwayOuter.slice().reverse()];
const marker = { u: -4.2, v: -8.3 };

export function salemEntranceHeight(x: number, z: number) {
  if (x < -455 || x > -357 || z < 584 || z > 653) return undefined;
  const { u, v } = local(x, z);
  if (u >= courtLeft && u <= courtRight && v >= courtFoot && v <= 0.02) return courtHeight(v);
  if (u >= -1.1 && u <= 3.2 && v >= apronFoot && v < courtFoot) return street;
  if (insideRing(x, z, eastApron)) return street;
  if (insideRing(x, z, walkwayRing)) return verge;
  if (insideRing(x, z, laneRing)) return street;
  if (u >= courtLeft && u <= courtRight && v >= apronFoot && v < courtFoot) return apronLevel;
  return undefined;
}

// June 2026 Kakao 1212021467 and 1212021463 show a low return by the east
// parking row. Its size and setback are fitted to the main wing. The visible
// doors do not establish access to the lobby or the rear ramp.
const eastCorner = Math.hypot(bx - ax, bz - az) - 5.85;
const eastReturn = { left: eastCorner - 0.72, right: eastCorner + 4.42, front: 1.26, back: 5.52 };
// The end of the permeable parking row meets grey paving on the east.
// Neither view resolves a sill behind the parked vehicle.
const eastApron = [
  point(eastCorner - 3.62, 0),
  point(eastReturn.left, 0), point(eastReturn.left, eastReturn.front),
  point(eastReturn.right, eastReturn.front), point(eastReturn.right, -6.5),
  point(eastCorner - 3.62, -8.9),
];
const shelterPosts = [-8.5, -5.8, -3.2].flatMap(v => [-7.55, -4.88].map(u => ({ u, v })));
export const salemEntranceFootprints = [
  { points: rectangle(eastReturn.left, eastReturn.right, eastReturn.front, eastReturn.back) },
  { points: rectangle(-2.88, 2.96, -0.13, 0.03) },
  { points: rectangle(marker.u - 0.67, marker.u + 0.67, marker.v - 0.25, marker.v + 0.25) },
  ...shelterPosts.map(({ u, v }) => ({ points: rectangle(u - 0.055, u + 0.055, v - 0.055, v + 0.055) })),
];

export const salemEntranceLabels: WorldLabel[] = [{
  text: "살렘관", center: at(marker.u, courtHeight(marker.v) + 0.38, marker.v - 0.291),
  right: [cos, -sin], width: 0.92, height: 0.24, color: "#383d3a",
}];

function drawCourt(mesh: WorldMesh) {
  const surface = (left: number, right: number, toe: number, head: number, offset: number, color: number) => {
    mesh.quad(at(left, courtHeight(toe) + offset, toe), at(left, courtHeight(head) + offset, head),
      at(right, courtHeight(head) + offset, head), at(right, courtHeight(toe) + offset, toe), color);
  };
  streetPaving(mesh);
  mesh.withPaving(pavingAlong("brick", origin, point(0, 1)), () => mesh.floor(eastApron, street, 0xbdb9ad));
  mesh.withPaving(pavingAlong("brick", origin, point(0, 1)), () => {
    // The forecourt photo shows a gray block apron at the lane seam.
    surface(courtLeft, courtRight, apronFoot, courtFoot, apronLevel - street, 0xb8b4aa);
    surface(-1.1, 3.2, apronFoot, courtFoot + 0.01, 0.002, 0xceba9e);
    surface(courtLeft, courtRight, courtFoot, courtHead, 0, 0xd7b99a);
    surface(courtLeft, courtRight, courtHead, 0.02, 0, 0xcdc8bc);
    surface(courtLeft, courtRight, courtFoot, courtFoot + 0.19, 0.006, 0xb6b6ad);
    for (const v of [-7.40, -4.75]) surface(courtLeft, courtRight, v, v + 0.23, 0.004, 0xc1baae);
  });
  // The dorm's entrance photo shows the guide turning towards the right-hand door.
  const guide = (u0: number, v0: number, u1: number, v1: number) =>
    mesh.withPaving(pavingAlong("tactileBars", point(u0, v0), point(u1, v1)), () => {
      mesh.quad(at(u0 - 0.15, courtHeight(v0) + 0.008, v0), at(u1 - 0.15, courtHeight(v1) + 0.008, v1),
        at(u1 + 0.15, courtHeight(v1) + 0.008, v1), at(u0 + 0.15, courtHeight(v0) + 0.008, v0), 0xd5ae58);
    });
  const dots = pavingAlong("tactileDots", origin, point(0, 1));
  mesh.withPaving(dots, () => surface(guideU - 0.55, guideU + 0.70, apronFoot + 0.24, apronFoot + 0.52, 0.008, 0xd5ae58));
  guide(guideU, apronFoot + 0.38, guideU, courtFoot);
  guide(guideU, courtFoot, guideU, guideTurn);
  guide(guideU, guideTurn, doorU, guideEnd);
  guide(doorU, guideEnd, doorU, courtHead);
  guide(doorU, courtHead, doorU, -0.20);
  mesh.withPaving(dots, () => surface(doorU - 0.33, doorU + 0.33, -1.15, -0.68, 0.009, 0xddb65d));
  // The June 2026 close view shows paired stops at the head of this blue bay.
  surface(6.1, 9.25, -9.0, -4.98, 0.010, 0x778e9d);
  for (const u of [6.15, 9.12]) surface(u, u + 0.09, -9.0, -4.98, 0.013, 0xdad9c8);
  for (const u of [6.91, 8.41]) {
    const depth = -5.31, bottom = courtHeight(depth) + 0.015, top = bottom + 0.081;
    mesh.quad(at(u - 0.37, bottom, depth - 0.09), at(u - 0.37, top, depth - 0.025),
      at(u + 0.37, top, depth - 0.025), at(u + 0.37, bottom, depth - 0.09), 0x575b53);
    mesh.quad(at(u - 0.37, top, depth - 0.025), at(u - 0.37, top, depth + 0.065),
      at(u + 0.37, top, depth + 0.065), at(u + 0.37, top, depth - 0.025), 0x62645c);
  }
}

function streetPaving(mesh: WorldMesh) {
  const vertex = (p: WorldPoint, y: number): Vertex => [p.x, y, p.z];
  const laneBlocks = pavingAlong("brick", lane[6], lane[10]);
  mesh.withPaving(laneBlocks, () => {
    for (let i = 1; i < laneEdges.length; i++) {
      const [a, b] = laneEdges[i - 1], [c, d] = laneEdges[i];
      mesh.quad(vertex(a, street), vertex(c, street), vertex(d, street), vertex(b, street), 0xc4bfb8);
    }
    for (let i = 1; i < walkwayInner.length; i++) {
      const a = walkwayInner[i - 1], b = walkwayInner[i], c = walkwayOuter[i], d = walkwayOuter[i - 1];
      mesh.quad(vertex(a, verge), vertex(b, verge), vertex(c, verge), vertex(d, verge), 0xcac1ac);
    }
  });
  for (let i = 1; i < laneEdges.length; i++) {
    const [a, b] = laneEdges[i - 1], [c, d] = laneEdges[i];
    mesh.quad(vertex(a, street + 0.004), vertex(c, street + 0.004),
      vertex({ x: c.x + 0.04 * (d.x - c.x), z: c.z + 0.04 * (d.z - c.z) }, street + 0.004),
      vertex({ x: a.x + 0.04 * (b.x - a.x), z: a.z + 0.04 * (b.z - a.z) }, street + 0.004), 0xada79d);
  }
  for (let i = 1; i < walkwayInner.length; i++) {
    const a = walkwayInner[i - 1], b = walkwayInner[i];
    mesh.quad(vertex(a, street), vertex(a, verge), vertex(b, verge), vertex(b, street), 0xafa99d);
  }
  // June 2026 Kakao 1212021472 shows alternating blocks, with a drain on the church side.
  const crossingFrame = frame(-382.7, 636.2, -0.59), y = street + 0.012;
  const band = (u0: number, u1: number, v0: number, v1: number, height: number, color: number) =>
    mesh.quad(crossingFrame(u0, height, v0), crossingFrame(u0, height, v1),
      crossingFrame(u1, height, v1), crossingFrame(u1, height, v0), color);
  mesh.withPaving(laneBlocks, () => {
    for (let i = 0; i < 16; i++) {
      const v = -2.32 + i * 0.29;
      band(-1.07, 1.07, v, v + 0.29, y, i % 2 === 0 ? 0xa6a199 : 0xdad6ce);
    }
  });
  band(1.44, 1.76, -2.43, -2.13, y, 0x5b5b57);
  for (let u = 1.46; u < 1.74; u += 0.055) band(u, u + 0.021, -2.42, -2.14, y + 0.002, 0x94938c);
}

function drawBikeShelter(mesh: WorldMesh) {
  const roof = (u: number) => 2.28 + 0.38 * Math.sin(Math.PI * (u + 7.76) / 3.06);
  for (const { u, v } of shelterPosts) {
    const y = courtHeight(v);
    mesh.box(at, u, y, v, 0.083, roof(u) - y, 0.083, 0xb5b8ad);
  }
  for (let i = 0; i < 8; i++) {
    const left = -7.76 + i * 3.06 / 8, right = left + 3.06 / 8;
    mesh.quad(at(left, roof(left), -8.87), at(left, roof(left), -2.79),
      at(right, roof(right), -2.79), at(right, roof(right), -8.87), i % 2 ? 0x7c9c90 : 0x8ca89c);
  }
}

function drawEastReturn(mesh: WorldMesh) {
  const { left, right, front, back } = eastReturn;
  const u = (left + right) / 2, v = (front + back) / 2;
  mesh.batch("solid", point(u, front));
  mesh.box(at, u, -0.54, v, right - left, 4.93, back - front, 0xdad4c8);
  mesh.box(at, u, 4.39, v, right - left + 0.12, 0.11, back - front + 0.12, 0x939790);
  const center = eastCorner + 2.25;
  frontFace(at, mesh, center - 0.93, center + 0.93, 0.012, 2.34, front - 0.04, 0x938875);
  for (const side of [-1, 1]) {
    const x = center + side * 0.43;
    frontFace(at, mesh, x - 0.415, x + 0.415, 0.025, 2.26, front - 0.055, 0xcebea3);
  }
  frontFace(at, mesh, center - 0.70, center - 0.33, 1.21, 1.45, front - 0.07, 0x417e9e);
  frontFace(at, mesh, center + 0.21, center + 0.44, 1.24, 2.06, front - 0.07, 0xede2c8);
}

export function drawSalemEntrance(mesh: WorldMesh) {
  mesh.batch("ground");
  drawCourt(mesh);
  mesh.batch("solid", origin);
  mesh.box(at, 0, threshold, -0.12, 5.9, 2.75, 0.22, 0x344b48);
  frontFace(at, mesh, -2.95, 2.95, 2.32, threshold + 2.75, -0.25, 0x293c40);
  // The school front view and June 1212021476 show a fixed centre pane
  // between two double doors. Only the fixed mullions cross the transom.
  const trim = 0xc5cbc5;
  for (const side of [-1, 1]) {
    const seam = side * doorU;
    for (const u of [side * 2.9, seam - 0.94, seam + 0.94]) {
      frontFace(at, mesh, u - 0.035, u + 0.035, threshold, 2.94, -0.27, trim);
    }
    frontFace(at, mesh, seam - 0.024, seam + 0.024, threshold, 2.25, -0.27, trim);
    for (const u of [seam - 0.085, seam + 0.085]) {
      frontFace(at, mesh, u - 0.021, u + 0.021, 1.08, 1.52, -0.32, 0xe0ded6);
    }
  }
  frontFace(at, mesh, -2.95, 2.95, threshold, threshold + 0.064, -0.27, trim);
  frontFace(at, mesh, -2.95, 2.95, 2.25, 2.32, -0.27, trim);
  for (const u of [-3.13, 3.13]) mesh.box(at, u, threshold, -0.45, 0.42, 3.05, 0.93, 0xdcdad1);
  mesh.box(at, 0, 2.97, -0.49, 6.67, 0.44, 0.96, 0xe0ded6);
  frontFace(at, mesh, -2.81, -2.57, 0.28, 2.1, -0.31, 0xbfa470);
  frontFace(at, mesh, 2.99, 3.27, 1.48, 1.86, -0.933, 0x383935);
  mesh.box(at, marker.u, courtHeight(marker.v), marker.v, 1.34, 0.62, 0.56, 0xbcb8b0);
  drawBikeShelter(mesh);
  drawEastReturn(mesh);
}
