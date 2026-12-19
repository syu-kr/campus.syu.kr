import type { WorldPoint } from "./campusWorld";
import { approachLabels, approachPosts, drawRoadApproaches, schoolFootprints } from "./roadApproaches";
import { drawParkingLine } from "./parkingMarkings";
import { pavingAlong } from "./pavementFinish";
import { entryIsland as island } from "./rotaryLayout";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// The stone faces the incoming pine avenue.
const yaw = -0.43;
const atStone = frame(island.x, island.z, yaw);
const right: [number, number] = [Math.cos(yaw), -Math.sin(yaw)];
const reverseRight: [number, number] = [-right[0], -right[1]];
const rearFaceDepth = 0.80;
const engravingDepth = rearFaceDepth + 0.014;
const sides = 28;
const curbRadius = island.curb;

// June 2026 street view shows the centerline ending before the zebra.
export const avenueCenterlineEnd = { x: -141.6, z: 373.45 };

function circle(radius: number): WorldPoint[] {
  return Array.from({ length: sides }, (_, i) => {
    const angle = i * 2 * Math.PI / sides;
    return { x: island.x + radius * Math.cos(angle), z: island.z + radius * Math.sin(angle) };
  });
}

export const avenueFootprints = [{ points: circle(curbRadius) }, ...schoolFootprints];

// Positions represent the photographed row on the west pavement. Spacing is estimated.
const lamps = [
  // 1212020093/0103/0111, and the lower bend in 0132/0157/0183/0187.
  // Follow the inside edge of the west pavement, leaving its centreline open.
  { x: -10.45, z: 33.1, yaw: 0.03 }, { x: -9.64, z: 58.6, yaw: 0.03 },
  { x: -8.94, z: 80.9, yaw: 0.03 }, { x: -8.18, z: 105.2, yaw: 0.03 },
  { x: -4.76, z: 130.5, yaw: -0.16 }, { x: -11.38, z: 151.6, yaw: -0.54 },
  { x: -24.67, z: 171.9, yaw: -0.66 }, { x: -43.08, z: 193, yaw: -0.82 },
  { x: -67.05, z: 217.9, yaw: -0.57 },
  { x: -81.7, z: 243.8, yaw: -0.46 }, { x: -98.1, z: 275.6, yaw: -0.49 },
  { x: -114.4, z: 306.6, yaw: -0.49 }, { x: -131.0, z: 338.7, yaw: -0.47 },
];
export const avenuePosts = [...lamps.map(({ x, z }) => ({ x, z, radius: 0.16 })), ...approachPosts];

export const avenueLabels: WorldLabel[] = [
  ...approachLabels,
  { text: "사람을 변화시키는 교육", center: atStone(0, 1.98, -0.85), right, width: 3.69, height: 0.36, color: "#34382f", font: "serif" },
  { text: "세상을 변화시키는 대학", center: atStone(0, 1.44, -0.85), right, width: 3.69, height: 0.36, color: "#34382f", font: "serif" },
  // Kakao 1212021799 and the university centennial history show the reverse engraving.
  { text: "교훈", center: atStone(0, 2.28, engravingDepth), groundAnchor: island,
    right: reverseRight, width: 0.75, height: 0.25, color: "#30372f", font: "serif" },
  ...["진리", "사랑", "봉사"].flatMap((word, column) => [...word].map((text, row): WorldLabel => ({
    text, center: atStone(1.08 - 1.08 * column, 1.82 - 0.42 * row, engravingDepth), groundAnchor: island,
    right: reverseRight, width: 0.32, height: 0.30, color: "#30372f", font: "serif",
  }))),
];

function stoneIsland(mesh: WorldMesh) {
  mesh.batch("solid", island);
  const curb = avenueFootprints[0].points;
  const hedge = circle(curbRadius - 0.23);
  const crown = circle(curbRadius - 0.48);
  const blocks = [0xa5a69c, 0xb0b0a6, 0xb7b9ad, 0x9d9f96, 0xacaca6];
  const leaves = [0x5c893c, 0x608f3e, 0x669642, 0x5c873b];
  mesh.floor(curb, 0.41, 0xcec9b7);
  mesh.floor(crown, 0.93, 0x6c9843);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, a = curb[i], b = curb[j];
    const h = hedge[i], k = hedge[j], c = crown[i], d = crown[j];
    mesh.quad([a.x, 0, a.z], [a.x, 0.41, a.z], [b.x, 0.41, b.z], [b.x, 0, b.z], blocks[i % blocks.length]);
    mesh.quad([h.x, 0.42, h.z], [h.x, 0.71, h.z], [k.x, 0.71, k.z], [k.x, 0.42, k.z], 0x4a7537);
    mesh.quad([h.x, 0.71, h.z], [c.x, 0.93, c.z], [d.x, 0.93, d.z], [k.x, 0.71, k.z], leaves[i % leaves.length]);
  }

  // Irregular granite shoulders surround the dressed faces for both inscriptions.
  const profile = [[-2.42, 0.81], [-2.54, 1.32], [-2.4, 1.91], [-2.12, 2.34],
    [-1.58, 2.56], [-0.86, 2.68], [-0.37, 2.72], [0.15, 2.68], [0.6, 2.78],
    [1.15, 2.7], [1.74, 2.52], [2.18, 2.3], [2.45, 1.87], [2.5, 1.32], [2.34, 0.81]];
  const face = profile.map(([x, y]) => atStone(x * 0.94, 1.68 + (y - 1.68) * 0.94, -0.83));
  const shoulder = profile.map(([x, y], i) => atStone(x, y, -0.55 + 0.08 * Math.cos(i * 1.8)));
  const rear = profile.map(([x, y]) => atStone(x * 0.85, 1.59 + (y - 1.59) * 0.88, rearFaceDepth));
  const granite = [0xdfdbcb, 0xd8d5c9, 0xd5d2c5, 0xe3dfd2];
  for (let i = 0; i < profile.length; i++) {
    const j = (i + 1) % profile.length;
    mesh.triangle(atStone(0, 1.7, -0.83), face[i], face[j], 0xddd9ca);
    mesh.quad(face[i], shoulder[i], shoulder[j], face[j], granite[i % granite.length]);
    mesh.quad(shoulder[i], rear[i], rear[j], shoulder[j], granite[(i + 1) % granite.length]);
    mesh.triangle(atStone(0, 1.6, rearFaceDepth), rear[j], rear[i], 0xc6c9c2);
  }
}

// The photographed fixture has a short tail and a long, upward-curving lamp blade.
function lamp(mesh: WorldMesh, at: Frame) {
  mesh.column(at(0, 0, 0), at(0, 0.3, 0), 0.16, 0.13, 0x858985, 5);
  mesh.column(at(0, 0.3, 0), at(0, 6.25, 0), 0.097, 0.061, 0x8b9491, 5, false);
  mesh.column(at(0, 3.33, 0), at(0, 4.67, 0), 0.086, 0.078, 0x375578, 5, false);
  // In the June 2026 roadview the paired event banners hang below the lamp, clear of the road.
  mesh.box(at, 0, 2.97, 0, 1.33, 0.035, 0.035, 0x858d87);
  for (const [side, color] of [[-1, 0xd5e9e5], [1, 0x647db4]]) {
    const inner = side * 0.12, outer = side * 0.61;
    mesh.quad(at(inner, 2.96, 0), at(outer, 2.96, 0), at(outer + 0.04, 1.88, -0.07), at(inner + 0.03, 1.88, -0.11), color);
    mesh.quad(at(inner + 0.03, 1.88, -0.11), at(outer + 0.04, 1.88, -0.07),
      at(outer - 0.02, 1.73, -0.04), at(inner, 1.73, -0.07), 0x73b7c3);
  }
  const blade = [[-0.73, 5.88], [0, 5.85], [0.65, 5.87], [1.33, 5.98], [1.97, 6.16], [2.48, 6.38]];
  for (let i = 1; i < blade.length; i++) {
    const [x, y] = blade[i - 1], [u, v] = blade[i];
    mesh.quad(at(x, y, -0.085), at(x, y + 0.11, -0.085), at(u, v + 0.11, -0.085), at(u, v, -0.085), 0x767d7c);
    mesh.quad(at(u, v, 0.085), at(u, v + 0.11, 0.085), at(x, y + 0.11, 0.085), at(x, y, 0.085), 0x767d7c);
    mesh.quad(at(x, y + 0.11, -0.085), at(x, y + 0.11, 0.085), at(u, v + 0.11, 0.085), at(u, v + 0.11, -0.085), 0x979b98);
    mesh.quad(at(x, y, 0.085), at(x, y, -0.085), at(u, v, -0.085), at(u, v, 0.085), i >= 3 ? 0xe0dfc6 : 0x747977);
  }
}

function rotaryPaint(mesh: WorldMesh) {
  mesh.batch("ground");
  const yellow = 0xe0b84b, white = 0xeeeade, y = 0.052;
  // The east branch opens into the gym lot beside the painted splitter.
  mesh.withPaving(pavingAlong("asphalt", island), () => mesh.floor([
    { x: -145.25, z: 383.7 }, { x: -139.9, z: 381.8 }, { x: -127.4, z: 383.9 },
    { x: -124.8, z: 385.9 }, { x: -125.5, z: 390.5 }, { x: -133.7, z: 393.3 }, { x: -139.1, z: 396.5 },
  ], 0.03, 0x777d7b));
  // The narrower, off-centre kerb leaves exposed asphalt inside R12.
  // Overlap the old road ribbon at its inner edge, including both forks.
  mesh.withPaving(pavingAlong("asphalt", island), () => {
    mesh.floor(circle(11.15), 0.027, 0x777d7b);
    // June 1212021685 faces back up the inbound arm across the yellow
    // strip. Continue that arm to R18 instead of leaving a grass wedge.
    mesh.floor([[-180.6, 405.5], [-173.1, 396.8], [-170.1, 395.0], [-167, 392.9], [-159, 391.9], [-150, 399],
      [-150.5, 405.5], [-160.9, 402.7], [-173.0, 400.8], [-178.2, 407.3]].map(([x, z]) => ({ x, z })), 0.029, 0x777d7b);
    // Flare into the north and east crossings before narrowing to the
    // mapped road width. Both ends of the stripes lie on the apron.
    mesh.floor([[-155, 401], [-149.7, 408.7], [-147.0, 413.9], [-143.0, 416.5],
      [-138.9, 423.0], [-133.7, 420.0], [-138.0, 408.1], [-140.3, 403.4],
      [-135.3, 400.2], [-137, 396.3]].map(([x, z]) => ({ x, z })), 0.031, 0x777d7b);
    mesh.floor([[-142.6, 399.6], [-135.4, 404.2], [-131.2, 406.4], [-125.0, 407.1],
      [-122.1, 402.4], [-134.1, 396.4], [-140.4, 394.9]].map(([x, z]) => ({ x, z })), 0.032, 0x777d7b);
  });
  // The yellow/white panels are separate from the zebras further along
  // the north and east arms (1212021702, 1212021799 and 1212020714).
  function stripes(at: Frame, width: number, length: number, count: number, alternating: boolean) {
    const step = width / count;
    for (let i = 0; i < count; i++) {
      if (!alternating && i % 2) continue;
      const l = -width / 2 + i * step, r = l + step, d = length / 2;
      mesh.quad(at(l, y, -d), at(l, y, d), at(r, y, d), at(r, y, -d), i % 2 ? yellow : white);
    }
  }
  stripes(frame(-143.8, 410.5, 0.55), 8.4, 2.25, 15, true);
  stripes(frame(-138.3, 417.9, 0.51), 5.55, 2.65, 11, false);
  stripes(frame(-167.1, 395.6, -1.09), 3.3, 2.15, 7, true);
  stripes(frame(-136.2, 400.4, 1.12), 3.6, 1.95, 7, true);
  stripes(frame(-130.2, 402.8, 1.12), 5.55, 2.55, 11, false);
  const inner = circle(curbRadius + 0.06), outer = circle(island.stripe);
  for (let i = 0; i < sides; i++) {
    const a = outer[i], b = outer[(i + 1) % sides];
    drawParkingLine(mesh, [a.x, a.z], [b.x, b.z], y, yellow, 0.12);
    const start = inner[i];
    drawParkingLine(mesh, [start.x, start.z], [a.x, a.z], y, yellow, 0.14);
  }
  const arrow = (x: number, z: number, yaw: number, length: number) => {
    const at = frame(x, z, yaw);
    mesh.floor([[-0.09, -0.5], [0.09, -0.5], [0.09, 0.16], [0.35, 0.16], [0, 0.5], [-0.35, 0.16], [-0.09, 0.16]]
      .map(([u, v]) => { const [x, , z] = at(u, y, v * length); return { x, z }; }), y, white);
  };
  arrow(-143.6, 386.1, -0.19, 3.5);
  arrow(-138.7, 393.0, 0.57, 3.8);
  arrow(-148.9, 400.9, -1.29, 3.1);
  arrow(-158.4, 396.2, -2.80, 3.2);
  arrow(-143.45, 373.2, 2.79, 2.8);
  // 1212021664 / 1685: both white arrows point from Theology toward
  // the roundabout. Fit the tips to the lane and the existing striped band.
  arrow(-214.2, 409.86, Math.atan2(34.9, 16.2), 3.15);
  arrow(-171.6, 397.95, Math.atan2(4.5, -2.35), 3.15);

  const approach = frame(-140.5, 370.3, -0.334);
  for (const [left, right, distance] of [[0, 3.18, 0.72], [-3.18, 0, 11.05]]) {
    const [x, , z] = approach(left, y, distance), [endX, , endZ] = approach(right, y, distance);
    drawParkingLine(mesh, [x, z], [endX, endZ], y, white, 0.29);
  }
  const inboundEdge = [[-132.2, 357.85], [-134.92, 364.45], [-137.56, 371.35], [-138.55, 374.1]] as const;
  for (let i = 1; i < inboundEdge.length; i++)
    drawParkingLine(mesh, inboundEdge[i - 1], inboundEdge[i], y, white, 0.11);
  // Narrow triangular noses face the island. The wider west splitter has
  // parallel bars (1212021685, 1212020293), not another circular hatch.
  const outlines = [
    [[-141.6, 396.8], [-137.1, 398.8], [-140.9, 393.9]],
    [[-149.2, 403.9], [-145.9, 407.4], [-147.0, 403.2]],
    [[-167.8, 396.9], [-164.3, 400.8], [-160.0, 399.7], [-161.7, 393.9]],
  ] as const;
  for (const ring of outlines) {
    ring.forEach((p, i) => drawParkingLine(mesh, p, ring[(i + 1) % ring.length], y, yellow, 0.14));
  }
  drawParkingLine(mesh, [-141.3, 395.4], [-139.6, 395.6], y, yellow, 0.13);
  drawParkingLine(mesh, [-148.1, 405.1], [-146.6, 404.5], y, yellow, 0.13);
  for (let i = 0; i < 3; i++) {
    const x = -165.9 + 2.1 * i;
    drawParkingLine(mesh, [x, 396.1 - i], [x - 0.4, i === 0 ? 398.5 : 400.6 - (i - 1) * 0.55], y, yellow, 0.15);
  }
}

export function drawAvenue(mesh: WorldMesh) {
  drawRoadApproaches(mesh);
  rotaryPaint(mesh);
  stoneIsland(mesh);
  for (const post of lamps) {
    mesh.batch("solid", post);
    lamp(mesh, frame(post.x, post.z, post.yaw));
  }
}
