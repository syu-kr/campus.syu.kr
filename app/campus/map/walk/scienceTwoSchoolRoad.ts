import { eastGateNorthWalkEdge, eastGateSchoolRoadEdge, eastGateSouthWalkEdge } from "./eastGate";
import { childcareLaneBlockFinish, childcareLaneEastWalk, childcareLaneMouth, childcareLaneWestWalk } from "./childcareLane";
import { insideRing } from "./groundMovement";
import { drawParkingLine } from "./parkingMarkings";
import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

const roadY = 0.038;
const yaw = Math.atan2(0.86, 0.51);
const along = Math.sin(yaw), north = Math.cos(yaw);
const [nearSouth, nearNorth] = eastGateSchoolRoadEdge;
const northEdge = [{ x: 38.48, z: 530.48 }, { x: 61.90, z: 543.62 }, { x: 77.90, z: 554.0 }, nearNorth];
const southEdge = [{ x: 43.18, z: 523.87 }, { x: 66.10, z: 537.47 }, { x: 81.95, z: 547.68 }, nearSouth];
const road = [...northEdge.slice(0, -1), childcareLaneEastWalk.curb, nearNorth, ...southEdge.slice().reverse()];
const redRoadFinish = pavingAlong("asphalt", road[0]);
const gutterFinish = pavingAlong("concrete", southEdge[1]);

// The south curb stays continuous west of the gate through the shaded stretch
// in June 2026 Kakao 1212020972/1212020964. The kindergarten driveway stays open.
const southWalk = [
  { curb: { x: 62.83, z: 535.53 }, edge: { x: 63.98, z: 533.62 }, y: 0.045 },
  { curb: { x: 64.35, z: 536.44 }, edge: { x: 65.56, z: 534.44 }, y: 0.13 },
  { curb: southEdge[1], edge: { x: 67.36, z: 535.35 }, y: 0.13 },
  { curb: southEdge[2], edge: { x: 83.27, z: 545.40 }, y: 0.145 },
  { curb: nearSouth, edge: eastGateSouthWalkEdge, y: 0.145 },
];
const southPanels = southWalk.slice(1).map((b, i) => {
  const a = southWalk[i], ring = [a.curb, b.curb, b.edge, a.edge];
  return { a, b, ring };
});
const southBlockFinish = pavingAlong("brick", southWalk[0].curb, southWalk[0].edge);

// Follow the curb visible beneath the banner boards in October Naver and June Kakao.
// The two cuts line up with the existing zebra ends. Use the adjoining way's
// modeled kerb rise, not a measurement of the photographed stone.
const northJoin = childcareLaneWestWalk;
const northShift = { x: northJoin.edge.x - northJoin.curb.x, z: northJoin.edge.z - northJoin.curb.z };
const northCuts = [48.96, 62.56];
const northStations = [road[0].x, road[1].x, northJoin.curb.x,
  ...northCuts.flatMap(x => [x - 1.72, x - 0.93, x + 0.93, x + 1.72])].sort((a, b) => a - b)
  .map(x => {
    const [a, b] = x <= road[1].x ? [road[0], road[1]] : [road[1], northJoin.curb];
    const z = a.z + (b.z - a.z) * (x - a.x) / (b.x - a.x);
    const fromCut = Math.min(...northCuts.map(cut => Math.abs(x - cut)));
    const ramp = Math.max(0, Math.min(1, (fromCut - 0.93) / (1.72 - 0.93)));
    return { curb: { x, z }, edge: { x: x + northShift.x, z: z + northShift.z }, y: 0.045 + (northJoin.y - 0.045) * ramp };
  });
const northPanels = northStations.slice(1).map((b, i) => {
  const a = northStations[i], ring = [a.curb, b.curb, b.edge, a.edge];
  return { a, b, ring };
});
// Join the angled ends directly. The gate mesh places the blocks 25 mm above
// its nominal walking level, while the childcare footway uses the level itself.
const gateJoin = { curb: nearNorth, edge: eastGateNorthWalkEdge, y: childcareLaneEastWalk.y + 0.025 };
const daumPanel = { a: childcareLaneEastWalk, b: gateJoin,
  ring: [childcareLaneEastWalk.curb, nearNorth, gateJoin.edge, childcareLaneEastWalk.edge] };
const northWalkPanels = [...northPanels, daumPanel];

function walkVertex({ curb, edge }: (typeof southWalk)[number], offset: number, height: number): Vertex {
  const dx = edge.x - curb.x, dz = edge.z - curb.z;
  const distance = Math.hypot(dx, dz);
  return [curb.x + dx * offset / distance, height, curb.z + dz * offset / distance];
}

// Inward from the gate to the rotary, between the same edges used by the 3D pavement.
export const schoolRoadCenterline = northEdge.map((a, i) => {
  const b = southEdge[i];
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
}).reverse();

// October 2026 iRnlD9…, FjuXKAS… and jifj9yL… show the first panel
// before the crossings and two lane-offset pairs beyond them. The first
// panel's relief is obscured; preserve its paint on the road surface.
const humps = [
  { x: 46.6, z: 526.8, width: 3.02, length: 3.55, rise: 0 },
  { x: 69.8, z: 546.3, width: 3.14, length: 3.35, rise: 0.075 },
  { x: 74.6, z: 545.5, width: 3.14, length: 3.35, rise: 0.075 },
  { x: 87.0, z: 556.8, width: 3.14, length: 3.35, rise: 0.088 },
  { x: 93.1, z: 557.1, width: 3.14, length: 3.35, rise: 0.088 },
];
const grades = [0, 0.73, 1, 0.73, 0];
const dividerRuns = [
  { start: [42.1, 526.4], end: [49.6, 530.3], count: 6 },
  { start: [67.6, 542.9], end: [75.4, 547.4], count: 6 },
  { start: [84.6, 553.6], end: [97.4, 561.3], count: 8 },
] as const;
const postHeight = 0.64;
const white = 0xeeeae1;
type Point = readonly [x: number, z: number];

export const scienceTwoLanePosts = dividerRuns.flatMap(({ start, end, count }) =>
  Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const x = start[0] + (end[0] - start[0]) * t;
    const z = start[1] + (end[1] - start[1]) * t;
    return { x, z, radius: 0.095 };
  }));

export function scienceTwoSchoolRoadHeight(x: number, z: number) {
  if (x < 37 || x > 101 || z < 523 || z > 569) return 0;
  if (insideRing(x, z, daumPanel.ring)) return childcareLaneEastWalk.y;
  for (const { a, b, ring } of northPanels) {
    if (!insideRing(x, z, ring)) continue;
    const cross = (dx: number, dz: number) => dx * northShift.z - dz * northShift.x;
    const t = cross(x - a.curb.x, z - a.curb.z) / cross(b.curb.x - a.curb.x, b.curb.z - a.curb.z);
    return a.y + (b.y - a.y) * t;
  }
  for (const { a, b, ring } of southPanels) {
    if (!insideRing(x, z, ring)) continue;
    const dx = b.curb.x - a.curb.x, dz = b.curb.z - a.curb.z;
    const along = ((x - a.curb.x) * dx + (z - a.curb.z) * dz) / (dx * dx + dz * dz);
    return a.y + (b.y - a.y) * Math.max(0, Math.min(1, along));
  }
  for (const hump of humps) {
    const dx = x - hump.x, dz = z - hump.z;
    const u = dx * north - dz * along, v = dx * along + dz * north;
    const t = v / hump.length + 0.5;
    if (!hump.rise || t <= 0 || t >= 1 || Math.abs(u) > hump.width / 2) continue;
    const sample = t * (grades.length - 1), i = Math.floor(sample);
    return roadY + hump.rise * (grades[i] + (grades[i + 1] - grades[i]) * (sample - i));
  }
  return insideRing(x, z, road) ? roadY : 0;
}

function humpPanel(mesh: WorldMesh, { x, z, width, length, rise }: (typeof humps)[number]) {
  const at = frame(x, z, yaw);
  const left = -width / 2, right = width / 2;
  const paintEdge = (u: number) => Math.max(left, Math.min(u, right));
  const steps = rise ? grades : [0, 0];
  for (let i = 0; i < steps.length - 1; i++) {
    const a = i / (steps.length - 1), b = (i + 1) / (steps.length - 1);
    const z0 = (a - 0.5) * length, z1 = (b - 0.5) * length;
    const y0 = roadY + 0.004 + rise * steps[i], y1 = roadY + 0.004 + rise * steps[i + 1];
    mesh.quad(at(left, y0, z0), at(left, y1, z1), at(right, y1, z1), at(right, y0, z0), 0xd1a641);
    if (rise) {
      mesh.quad(at(left, roadY, z0), at(left, roadY, z1), at(left, y1, z1), at(left, y0, z0), 0xb48d3c);
      mesh.quad(at(right, roadY, z0), at(right, y0, z0), at(right, y1, z1), at(right, roadY, z1), 0xb48d3c);
    }
    for (const band of [-0.9, 0, 0.9]) {
      const x0 = band + 0.99 * (a - 0.5), x1 = band + 0.99 * (b - 0.5);
      mesh.quad(at(paintEdge(x0 - 0.24), y0 + 0.004, z0), at(paintEdge(x1 - 0.24), y1 + 0.004, z1),
        at(paintEdge(x1 + 0.24), y1 + 0.004, z1), at(paintEdge(x0 + 0.24), y0 + 0.004, z0), 0xeee7d9);
    }
  }
}

function schoolLanePaint(mesh: WorldMesh) {
  // The June and October views show a one-lane transverse white bar opposite
  // the end post in four places. The last eastbound panel ends at gray asphalt.
  const bars: readonly [Point, number][] = [[dividerRuns[0].end, 1], [dividerRuns[1].start, -1],
    [dividerRuns[1].end, 1], [dividerRuns[2].start, -1]];
  for (const [[x, z], side] of bars) {
    drawParkingLine(mesh, [x, z], [x + side * north * 3.47, z - side * along * 3.47], roadY + 0.012, white, 0.30);
  }

  // Straight/right for eastbound traffic before the first hump, straight/left
  // for westbound traffic beside the side street. These are pavement markings.
  const arrow = (x: number, z: number, bearing: number, turn: number, length: number) => {
    const at = frame(x, z, bearing);
    const a = (u: number, v: number) => {
      const [east, , north] = at(u * turn, 0, v * length / 3.08);
      return { x: east, z: north };
    };
    const y = roadY + 0.012;
    mesh.floor([a(-0.082, 0), a(-0.082, 2.22), a(0.082, 2.22), a(0.082, 0)], y, white);
    mesh.floor([a(-0.31, 2.20), a(0, 3.08), a(0.31, 2.20)], y, white);
    mesh.floor([a(0.02, 0.43), a(0.02, 0.62), a(0.45, 0.79), a(0.45, 0.61)], y, white);
    mesh.floor([a(0.43, 0.40), a(0.43, 1.02), a(0.89, 0.80)], y, white);
  };
  arrow(42.49, 524.80, yaw, 1, 2.48);
  arrow(75.62, 549.74, yaw + Math.PI, -1, 3.08);

  // The hollow diamond is in the rotary-bound lane, between the last pair of humps and the gate.
  const at = frame(92.6, 560.46, yaw);
  const diamond = [[0, -1.5], [-0.67, 0], [0, 1.5], [0.67, 0]].map(([u, v]): Point => {
    const [x, , z] = at(u, 0, v);
    return [x, z];
  });
  for (let i = 0; i < diamond.length; i++) {
    drawParkingLine(mesh, diamond[i], diamond[(i + 1) % diamond.length], roadY + 0.012, white, 0.135);
  }

  // Edge lines break at the kindergarten driveway and at the side-street crossing.
  const [mouthWest, mouthEast] = childcareLaneMouth;
  const edges: readonly Point[][] = [
    [[39.12, 530.45], [61.94, 543.43], [mouthWest.x, mouthWest.z - 0.12]],
    [[mouthEast.x, mouthEast.z - 0.15], [childcareLaneEastWalk.curb.x, childcareLaneEastWalk.curb.z - 0.15],
      [nearNorth.x + 0.11, nearNorth.z - 0.12]],
    [[43.06, 524.01], [54.60, 530.94]],
    [[62.97, 535.79], [66.07, 537.63], [81.89, 547.87], [nearSouth.x - 0.10, nearSouth.z + 0.16]],
  ];
  for (const points of edges) {
    for (let i = 1; i < points.length; i++) {
      drawParkingLine(mesh, points[i - 1], points[i], roadY + 0.012, white, 0.12);
    }
  }
}

export function drawScienceTwoSchoolRoad(mesh: WorldMesh) {
  mesh.batch("ground", road[0]);
  mesh.withPaving(redRoadFinish, () => mesh.floor(road, roadY, 0xb9635d));
  // The visible gutter only follows the continuous kerb, away from the driveway opening.
  mesh.withPaving(gutterFinish, () => {
    const y = roadY + 0.003;
    for (const { a, b } of southPanels) {
      mesh.quad(walkVertex(a, -0.25, y), walkVertex(b, -0.25, y),
        walkVertex(b, 0, y), walkVertex(a, 0, y), 0x9e9b91);
    }
    for (const { a, b } of northWalkPanels) {
      mesh.quad(walkVertex(b, -0.25, y), walkVertex(a, -0.25, y),
        walkVertex(a, 0, y), walkVertex(b, 0, y), 0x9e9b91);
    }
  });
  for (const hump of humps) humpPanel(mesh, hump);
  schoolLanePaint(mesh);
  for (const { start, end } of dividerRuns) {
    drawParkingLine(mesh, start, end, roadY + 0.009, 0xd5a646, 0.13);
  }

  mesh.batch("solid", southWalk[2].curb);
  const pavingStart = 0.19;
  mesh.withPaving(southBlockFinish, () => {
    for (const { a, b } of southPanels) {
      const ya = a.y + 0.025, yb = b.y + 0.025;
      mesh.quad(walkVertex(a, pavingStart, ya), walkVertex(b, pavingStart, yb),
        [b.edge.x, yb, b.edge.z], [a.edge.x, ya, a.edge.z], 0xa5a7a4);
    }
  });
  mesh.withPaving(gutterFinish, () => {
    for (const { a, b } of southPanels) {
      const ya = a.y + 0.025, yb = b.y + 0.025;
      mesh.quad(walkVertex(a, 0, ya), walkVertex(b, 0, yb),
        walkVertex(b, pavingStart, yb), walkVertex(a, pavingStart, ya), 0xd3d1c7);
    }
  });
  for (const { a, b } of southPanels) {
    const ya = a.y + 0.025, yb = b.y + 0.025;
    mesh.quad([a.curb.x, roadY, a.curb.z], [b.curb.x, roadY, b.curb.z],
      [b.curb.x, yb, b.curb.z], [a.curb.x, ya, a.curb.z], 0xa09e96);
  }

  mesh.withPaving(childcareLaneBlockFinish, () => {
    for (const { a, b } of northWalkPanels) {
      mesh.quad([a.edge.x, a.y, a.edge.z], [b.edge.x, b.y, b.edge.z],
        walkVertex(b, pavingStart, b.y), walkVertex(a, pavingStart, a.y), 0xaaa9a1);
    }
  });
  mesh.withPaving(gutterFinish, () => {
    for (const { a, b } of northWalkPanels) {
      mesh.quad(walkVertex(a, pavingStart, a.y), walkVertex(b, pavingStart, b.y),
        walkVertex(b, 0, b.y), walkVertex(a, 0, a.y), 0xd3d1c7);
    }
  });
  for (const { a, b } of northWalkPanels) {
    mesh.quad([b.curb.x, roadY, b.curb.z], [a.curb.x, roadY, a.curb.z],
      [a.curb.x, a.y, a.curb.z], [b.curb.x, b.y, b.curb.z], 0xa09e96);
  }

  const courses = [[0.27, 0xa95732], [0.316, 0xc1c2ae], [0.446, 0xb66436],
    [0.492, 0xc1c2ae], [postHeight, 0xa95732]] as const;
  for (const post of scienceTwoLanePosts) {
    const { x, z } = post;
    mesh.batch("solid", post);
    let base: Vertex = [x, roadY, z], radius = post.radius;
    for (const [height, color] of courses) {
      const top: Vertex = [x, roadY + height, z];
      mesh.column(base, top, radius, 0.055, color, 4, height === postHeight);
      base = top;
      radius = 0.055;
    }
  }
}
