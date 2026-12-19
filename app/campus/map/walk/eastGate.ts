import { frame, type Vertex, type WorldMesh } from "./worldMesh";
import type { WorldLabel } from "./worldLabels";
import { drawEastGateFrontage, frontageLabels } from "./eastGateFrontage";
import { approachNotices, drawApproachNotices } from "./eastGateNotices";
import geography from "./campus-geometry.json";
import { pavingAlong } from "./pavementFinish";

// 16 June 2026 Kakao street views 1212020984 → 1212020979 → 1212020972.
// Local forward follows the cameras into campus. Right is the guardhouse side.
const origin = { x: 136.78, z: 577.59 };
const bearing = 250 * Math.PI / 180;
const sin = Math.sin(bearing), cos = Math.cos(bearing);
export const eastGateRoadFrame = frame(origin.x, origin.z, bearing);
const at = eastGateRoadFrame;
const roadFinish = pavingAlong("asphalt", origin);
const gutterFinish = pavingAlong("concrete", origin);
const transverse = { x: origin.x + cos, z: origin.z - sin };
const blockFinish = pavingAlong("brick", origin, transverse);
const tactileFinish = pavingAlong("tactileBars", origin, { x: origin.x + sin, z: origin.z + cos });
// Begin before the three banners, in the same inbound lane as the checkpoint.
const [startX, , startZ] = at(-1.4, 0, -24.5);
export const eastGateStart = { x: startX, z: startZ, yaw: bearing, pitch: -0.067 };

export const eastGateRoadId = 845732268;
const mappedRoad = geography.roads.find(road => road.id === eastGateRoadId)!;
const mappedNodes = mappedRoad.nodes.map(([, x, z]) => ({
  x, z, u: (x - origin.x) * cos - (z - origin.z) * sin, v: (x - origin.x) * sin + (z - origin.z) * cos,
})).sort((a, b) => a.v - b.v);
export const eastGateOuterJoin = -66;
const outerEnd = eastGateOuterJoin, innerEnd = 42.1;
// Follow the continuous north kerb beneath Daum's retaining wall in 1212020964/0968.
// Keep the south side at -5 m and turn the north side toward the childcare lane.
const innerCenter = -1.4, innerHalfWidth = 3.6;
export const eastGateSchoolRoadEdge = [-1, 1].map(side => {
  const [x, , z] = at(innerCenter + side * innerHalfWidth, 0, innerEnd);
  return { x, z };
});
function mappedSection(v: number): readonly [number, number, number] {
  const i = mappedNodes.findIndex(node => node.v >= v);
  const a = mappedNodes[i - 1], b = mappedNodes[i];
  const slope = (b.u - a.u) / (b.v - a.v);
  // Our cross section is perpendicular to the gate axis. Intersect both
  // sides of the oblique OSM ribbon, not just a nominal 6 m horizontal slice.
  return [v, a.u + (v - a.v) * slope, mappedRoad.width / 2 * Math.hypot(1, slope)];
}
function cutPoint(v: number) {
  const [, u] = mappedSection(v);
  const [x, , z] = at(u, 0, v);
  return { x, z };
}
// The outer tail joins OSM and the inner edge joins the surveyed school road.
export const eastGateOuterLine = [...mappedNodes.filter(node => node.v < outerEnd), cutPoint(outerEnd + 0.8)];

// Surveyed camera trajectory from the outer OSM way to the red school road.
// Each cross section gives distance along the road, lateral centre and half carriageway width.
const sections = [
  // 1212021008 → 0996 → 0992 → 0988. Blend into the OSM alignment
  // outside the entrance. The earlier handoff at -28 cut across a sidewalk.
  mappedSection(outerEnd), mappedSection(outerEnd + 1.5), [-57, 6.5, 3.36],
  [-48, 3.89, 3.45], [-39, 1.96, 3.45], [-29, 0.88, 3.45], [-27.2, 0.75, 3.45],
  [-24.5, 0.56, 3.45], [-12, 0.25, 3.45], [-6, 0, 3.45], [0, 0, 3.45],
  [6, 0, 3.45], [15, 0, 4.5], [29, 0, 4.5], [34, -0.2, 3.55],
  [39, -1.0, 3.65], [innerEnd, innerCenter, innerHalfWidth],
] as const;
export const eastGateCenterline = [
  ...eastGateOuterLine.slice(0, -1),
  ...sections.map(([v, u]) => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  }),
];
const pavementWidth = 2.95, curbRise = 0.145;
const [southWalkX, , southWalkZ] = at(innerCenter - innerHalfWidth - pavementWidth, 0, innerEnd);
export const eastGateSouthWalkEdge = { x: southWalkX, z: southWalkZ };
const [northWalkX, , northWalkZ] = at(innerCenter + innerHalfWidth + pavementWidth, 0, innerEnd);
export const eastGateNorthWalkEdge = { x: northWalkX, z: northWalkZ };
function profile(v: number) {
  const i = sections.findIndex(section => section[0] >= v);
  const b = sections[i < 0 ? sections.length - 1 : i];
  const a = sections[Math.max(0, (i < 0 ? sections.length - 1 : i) - 1)];
  const t = Math.max(0, Math.min(1, (v - a[0]) / (b[0] - a[0] || 1)));
  return { center: a[1] + (b[1] - a[1]) * t, half: a[2] + (b[2] - a[2]) * t };
}
function curbHeight(v: number) {
  return curbRise * Math.min(1, Math.max(0, (v - outerEnd) / 3));
}
export function eastGatePavementHeight(x: number, z: number) {
  const dx = x - origin.x, dz = z - origin.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  if (v <= outerEnd || v > innerEnd + 1e-8) return 0;
  const { center, half } = profile(v);
  const across = Math.abs(u - center) - half;
  return across >= 0 && across <= pavementWidth ? curbHeight(v) : 0;
}

// 1212021008 / 0996. Follow the bend of the shopping street instead of
// rotating the crossing and both arrows to the gate axis.
function approachMarkings(mesh: WorldMesh) {
  const paint = 0xf6f0dd;
  const road = (u: number, v: number) => at(profile(v).center + u, 0.047, v);
  function strip(a: number, b: number, from: number, to: number) {
    mesh.quad(road(a, from), road(a, to), road(b, to), road(b, from), paint);
  }
  for (let i = 0; i < 8; i++) strip(-3.12 + i * 0.79, -2.74 + i * 0.79, -62.6, -59.4);
  strip(-3.14, 0, -58.6, -58.28);
  for (const dir of [-1, 1]) {
    const tip = dir === 1 ? -49.9 : -57.1;
    const p = (x: number, v: number) => road(dir * (1.64 + x), tip + v * dir);
    mesh.triangle(p(-0.46, -1.37), p(0, 0), p(0.46, -1.37), paint);
    mesh.quad(p(-0.115, -4.2), p(-0.115, -1.25), p(0.115, -1.25), p(0.115, -4.2), paint);
    if (dir < 0) {
      mesh.quad(p(-0.06, -3.4), p(-0.73, -2.62), p(-0.73, -2.28), p(0.09, -3.19), paint);
      mesh.triangle(p(-0.53, -2.92), p(-1.05, -2.09), p(-0.26, -2.45), paint);
    }
  }
}

// Converging yellow lines either side of the island and the two stop tables
// visible on the exit lane in 1212020972. The white panorama chevron isn't paint.
function islandMarkings(mesh: WorldMesh) {
  const yellow = 0xf1bf3d;
  for (const side of [-1, 1]) {
    for (const [tip, end] of [[12.4, 19.15], [34, 28.35]]) {
      const center = profile(tip).center;
      mesh.quad(at(center - 0.065, 0.043, tip), at(0.91 * side - 0.065, 0.043, end),
        at(0.91 * side + 0.065, 0.043, end), at(center + 0.065, 0.043, tip), yellow);
    }
    mesh.quad(at(0.85 * side, 0.043, 19.15), at(0.85 * side, 0.043, 28.35),
      at(0.98 * side, 0.043, 28.35), at(0.98 * side, 0.043, 19.15), yellow);
  }
  for (const [v, half] of [[15.9, 0.48], [17.6, 0.70], [29.5, 0.76], [31.3, 0.48]]) {
    mesh.quad(at(-half, 0.043, v), at(-half, 0.043, v + 0.14),
      at(half, 0.043, v + 0.14), at(half, 0.043, v), yellow);
  }
}

function roadSurfaces(mesh: WorldMesh) {
  const stations = [...sections.map(([v]) => v), outerEnd + 3, -2, 12.4].sort((a, b) => a - b);
  function edge(v: number, side: number, offset: number, y: number) {
    const { center, half } = profile(v);
    return at(center + side * (half + offset), y, v);
  }
  function band(a: number, b: number, side: number, near: number, far: number, ay: number, by: number, color: number) {
    const corners = [edge(a, side, near, ay), edge(b, side, near, by), edge(b, side, far, by), edge(a, side, far, ay)];
    if (side < 0) corners.reverse();
    mesh.quad(corners[0], corners[1], corners[2], corners[3], color);
  }
  // Draw the road into the ground layer so scenery shadows still fall across it.
  mesh.batch("ground", origin);
  mesh.withPaving(roadFinish, () => {
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1], b = stations[i];
      mesh.quad(edge(a, -1, 0, 0.024), edge(b, -1, 0, 0.024), edge(b, 1, 0, 0.024), edge(a, 1, 0, 0.024),
        b <= -2 ? 0xb45f5a : 0x81817e);
    }
  });
  mesh.withPaving(gutterFinish, () => {
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1], b = stations[i];
      if (b <= -2) continue;
      for (const side of [-1, 1]) band(a, b, side, -0.24, 0, 0.028, 0.028, 0x9e9b91);
    }
  });
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i];
    const red = b <= -2;
    const left = profile(a).center, right = profile(b).center;
    if (b <= 12.4 || a >= 34) mesh.quad(at(left - 0.065, 0.034, a), at(right - 0.065, 0.034, b),
      at(right + 0.065, 0.034, b), at(left + 0.065, 0.034, a), 0xe9bc44);
    for (const side of [-1, 1]) band(a, b, side, red ? -0.17 : -0.34, red ? -0.04 : -0.23,
      0.033, 0.033, red ? 0xd9b447 : 0xe8e5d9);
  }
  approachMarkings(mesh);
  islandMarkings(mesh);
  // 1212020996 / 0992. Striped speed table between the two cameras
  // on the outer red road. Keep it within the curved edge lines.
  const stripe = (i: number, v: number) => at(profile(v).center - 3.23 + i * 6.46 / 13, 0.044, v);
  for (let i = 0; i < 13; i++) {
    mesh.quad(stripe(i,-36.5),stripe(i,-33.1),stripe(i+1,-33.1),stripe(i+1,-36.5),
      i%2 ? 0xf7f2dd : 0xe9b939);
  }
  for (const [v,side] of [[-28.4,-1],[-41.2,1]]) {
    const c = profile(v).center + 1.65 * side;
    const p = (j: number, scale: number) => at(c + Math.sin(j*Math.PI/2)*0.78*scale,0.045,
      v + Math.cos(j*Math.PI/2)*1.64*scale);
    for (let i = 0; i < 4; i++) mesh.quad(p(i,1),p(i+1,1),p(i+1,0.76),p(i,0.76),0xf7f2dd);
  }
  mesh.batch("solid", origin);
  mesh.withPaving(blockFinish, () => {
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1], b = stations[i];
      for (const side of [-1, 1]) band(a, b, side, 0.27, pavementWidth,
        curbHeight(a) + 0.025, curbHeight(b) + 0.025, 0xa8aaa6);
    }
  });
  mesh.withPaving(tactileFinish, () => {
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1], b = stations[i];
      if (b > 0) continue;
      for (const side of [-1, 1]) band(a, b, side, 1.89, 2.16,
        curbHeight(a) + 0.031, curbHeight(b) + 0.031, 0xe1ba55);
    }
  });
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i];
    for (const side of [-1, 1]) {
      const ay = curbHeight(a) + 0.025, by = curbHeight(b) + 0.025;
      mesh.quad(edge(a, side, 0, 0), edge(a, side, 0, ay), edge(b, side, 0, by), edge(b, side, 0, 0), 0xa39e96);
      band(a, b, side, 0, 0.27, ay, by, 0xd6d2c8);
    }
  }
  // Transverse kerbstone joints at the two pavements' road edges.
  for (let v = outerEnd + 3; v < innerEnd; v += 1.5) for (const side of [-1, 1]) {
    band(v, v + 0.022, side, 0.01, 0.26, curbHeight(v) + 0.029, curbHeight(v + 0.022) + 0.029, 0x98948c);
  }
  for (const [u, v] of [[1.92, 6], [-2.48, 19.3], [-2.48, 28.5], [2.43, 16]]) {
    const width = 3.15;
    mesh.box(at, u, 0.03, v, width, 0.018, 1.65, 0xe6b53f);
    for (let i = 0; i < 4; i++) mesh.box(at, u - width / 2 + 0.2 + i * 0.8, 0.046, v,
      0.37, 0.006, 1.55, 0xf1eee0);
  }
}

// The gold seen from the side is the edge of three broad pale fins, repeated
// across the road. Their height and bow are fitted to the two street views.
const fins = [{ v: -1.25, h: 2.66 }, { v: -0.57, h: 3.25 }, { v: 0.11, h: 4.45 }];
const finRoot = 6.05, finWidth = 1.72;
function finInside(y: number, height: number) {
  return finRoot + 0.25 * Math.sin(Math.PI * y / height);
}
function gateFin(mesh: WorldMesh, side: number, v: number, h: number) {
  for (let i = 0; i < 8; i++) {
    const y = h * i / 8, yy = h * (i + 1) / 8;
    const a = side * finInside(y, h), b = side * finInside(yy, h);
    const outside = (u: number) => u + side * finWidth;
    for (const f of [v - 0.16, v + 0.16]) {
      mesh.quad(at(a, 0.16 + y, f), at(b, 0.16 + yy, f), at(outside(b), 0.16 + yy, f), at(outside(a), 0.16 + y, f), 0xd9d9c9);
      mesh.quad(at(a, 0.16 + y, f - 0.002), at(b, 0.16 + yy, f - 0.002),
        at(b + side * 0.10, 0.16 + yy, f - 0.002), at(a + side * 0.10, 0.16 + y, f - 0.002), 0xc4a264);
    }
    mesh.quad(at(a, 0.16 + y, v - 0.16), at(b, 0.16 + yy, v - 0.16), at(b, 0.16 + yy, v + 0.16), at(a, 0.16 + y, v + 0.16), 0xbc9e69);
    mesh.quad(at(outside(a), 0.16 + y, v - 0.16), at(outside(b), 0.16 + yy, v - 0.16),
      at(outside(b), 0.16 + yy, v + 0.16), at(outside(a), 0.16 + y, v + 0.16), 0xc6c7bd);
  }
  mesh.box(at, side * (finRoot + finWidth / 2), h + 0.15, v, finWidth, 0.027, 0.35, 0xafaFA0);
}

function guardhouse(mesh: WorldMesh) {
  mesh.box(at, 6.75, 0.04, 3.6, 2.95, 0.14, 5.2, 0xb88879);
  mesh.box(at, 6.83, 0.18, 3.64, 2.35, 2.4, 4.48, 0xd1cfc4);
  mesh.box(at, 6.83, 0.97, 3.64, 2.38, 0.96, 4.5, 0x54706e);
  // Kakao 1212020979, June 2026. Two pairs of sliding windows under
  // separate transoms, a narrow centre panel and a return at the gate end.
  mesh.box(at, 5.634, 1.56, 3.64, 0.042, 0.37, 4.4, 0x38494a);
  for (const f of [1.52, 2.06, 3.58, 3.93, 5.47, 5.80]) {
    mesh.box(at, 5.60, 0.96, f, 0.048, 0.99, 0.048, 0xc4c6be);
  }
  for (const f of [2.82, 4.70]) {
    mesh.box(at, 5.597, 0.96, f, 0.05, 0.60, 0.048, 0xb7beb9);
    mesh.box(at, 5.59, 1.54, f, 0.055, 0.057, 1.55, 0xcdd1ca);
    mesh.box(at, 5.62, 0.985, f + 0.38, 0.044, 0.54, 0.70, 0x8b908c);
  }
  mesh.box(at, 5.60, 1.49, 3.76, 0.045, 0.45, 0.31, 0xd1cfc4);
  mesh.box(at, 5.50, 2.47, 3.70, 0.32, 0.115, 4.69, 0x393f42);
  for (const f of [2.41, 3.22, 3.88, 4.38]) {
    mesh.box(at, 5.43, 2.39, f, 0.105, 0.08, 0.09, 0xf3ead3);
  }
  // Low stainless hoop on the curb. Keep the paving behind it open.
  for (const f of [2.9, 3.44]) mesh.box(at, 3.55, 0.14, f, 0.048, 0.82, 0.048, 0x959a96);
  mesh.box(at, 3.55, 0.96, 3.17, 0.048, 0.048, 0.59, 0xaaaead);
  // Kakao 1212020979: the grey fascia rolls down the end facing the gate
  // fins. It belongs to this booth, separate from the checkpoint canopy.
  mesh.box(at, 6.78, 2.58, 3.82, 2.84, 0.17, 4.60, 0x9ba5a7);
  const rim = [[1.52, 2.75], [1.29, 2.65], [1.12, 2.25], [1.04, 1.57], [1.13, 0.85], [1.38, 0.18]];
  for (let i = 1; i < rim.length; i++) {
    const [f, y] = rim[i - 1], [g, h] = rim[i];
    mesh.quad(at(5.36, y, f), at(8.20, y, f), at(8.20, h, g), at(5.36, h, g), 0x444e55);
    for (const u of [5.36, 8.20])
      mesh.quad(at(u, y, f), at(u, h, g), at(u, h, g + 0.14), at(u, y, f + 0.14), 0x323d42);
  }
  // The stacked half-hoops between the window return and the gate fins
  // are on the pavers beside the booth. Leave the passage by the curb open.
  for (let i = 0; i < 6; i++) {
    const u = 5.69 + i * 0.115;
    for (const f of [0.49, 0.98]) mesh.box(at, u, 0.17, f, 0.032, 0.88, 0.036, 0x989e9d);
    const hoop = (j: number, r: number) => at(u, 1.05 + r * Math.sin(j * Math.PI / 6),
      0.735 + r * Math.cos(j * Math.PI / 6));
    for (let j = 0; j < 6; j++)
      mesh.quad(hoop(j, 0.262), hoop(j + 1, 0.262), hoop(j + 1, 0.222), hoop(j, 0.222), 0xbfc4c5);
  }
  // A dark outreach lamp and the pine on the other side of the speed plate.
  mesh.column(at(-3.95, 0.16, -3.01), at(-3.95, 6.5, -3.01), 0.094, 0.07, 0x595f61, 5);
  mesh.box(at, -3.06, 6.37, -3.01, 1.84, 0.079, 0.074, 0x595f61);
  mesh.box(at, -2.05, 6.31, -3.01, 0.68, 0.14, 0.31, 0x494e4d);
  mesh.box(at, -2.05, 6.292, -3.01, 0.51, 0.021, 0.23, 0xe8e5d4);
  // Opposite recess houses the retractable fence visible beside the south fins.
  mesh.box(at, -7.0, 0.16, 1.68, 1.55, 0.12, 1.42, 0xa9a89f);
  for (const f of [1.05, 2.31]) mesh.box(at, -7.0, 0.28, f, 1.55, 1.59, 0.17, 0xbdbbb0);
  mesh.box(at, -7.0, 1.85, 1.68, 1.55, 0.17, 1.43, 0xc6c4bb);
  for (let i = 0; i < 6; i++) mesh.box(at, -6.45 - i * 0.14, 0.29, 1.68, 0.033, 1.32, 0.78, 0x8d9b98);
  drawApproachNotices(mesh, at);
}

// Low centre rails between the red pavement and the gate fins (1212020988).
// They follow the painted line and end before the guardhouse.
const dividerStations = [-21.3, -15.2, -9.1];
function dividerCenter(v: number) { return profile(v).center; }
function drawDividers(mesh: WorldMesh) {
  for (const station of dividerStations) {
    const tip = (v: number) => at(dividerCenter(v), 0.61, v);
    for (const end of [station - 2.25, station + 2.25]) {
      for (const sign of [-1, 1]) {
        const foot = at(dividerCenter(end) + sign * 0.31, 0.04, end);
        mesh.column(foot, tip(end), 0.035, 0.031, 0xe4ad39, 4, false);
      }
    }
    for (let i = 0; i < 10; i++) {
      const v = station - 2.25 + 0.45 * i;
      const section = (f: number, y: number) => at(dividerCenter(f) - 0.029, y, f);
      const finish = i % 2 ? 0x393734 : 0xe7bb39;
      mesh.quad(section(v, 0.545), section(v, 0.62), section(v + 0.45, 0.62), section(v + 0.45, 0.545), finish);
      mesh.quad(section(v, 0.62), at(dividerCenter(v) + 0.036, 0.62, v),
        at(dividerCenter(v + 0.45) + 0.036, 0.62, v + 0.45), section(v + 0.45, 0.62), finish);
    }
  }
}

// The circular 20 plate is separate from the small standing board in the
// middle, immediately before the red road gives way to the two gate fins.
function drawGateSigns(mesh: WorldMesh) {
  const red = 0xba3e3d;
  const disc = (u: number, y: number, v: number, radius: number) => {
    for (const [scale, depth, color] of [[1, v, red], [0.78, v - 0.011, 0xf6f4eb]]) {
      const rim = (i: number) => at(u + scale * radius * Math.cos(i * Math.PI / 10),
        y + scale * radius * Math.sin(i * Math.PI / 10), depth);
      for (let i = 0; i < 20; i++) mesh.triangle(at(u, y, depth), rim(i), rim(i + 1), color);
    }
  };
  mesh.column(at(3.97, 0.16, -4.6), at(3.97, 2.12, -4.6), 0.05, 0.044, 0x676c67);
  disc(3.97, 2.04, -4.66, 0.306);
  mesh.box(at, 3.97, 0.53, -4.65, 0.32, 1.14, 0.052, 0xe2c651);
  const v = -3.3;
  mesh.box(at, 0, 0.08, v, 0.61, 1.16, 0.16, 0xd2b463);
  mesh.box(at, 0, 0.15, v - 0.084, 0.53, 1.06, 0.018, 0xebeadb);
  disc(0, 0.91, v - 0.101, 0.216);
  // 1212020984, oblique and frontal. A dog silhouette, not a letter P.
  const ink = 0x333435;
  const silhouette = (u: number, y: number) => at(u, y, v - 0.127);
  const patch = (a: number, y: number, b: number, h: number) =>
    mesh.quad(silhouette(a, y), silhouette(a, y + h), silhouette(b, y + h), silhouette(b, y), ink);
  patch(-0.094, 0.876, 0.064, 0.065);
  patch(0.041, 0.924, 0.102, 0.076);
  patch(0.086, 0.946, 0.139, 0.033);
  for (const u of [-0.088, 0.025]) patch(u, 0.812, u + 0.028, 0.074);
  mesh.triangle(silhouette(-0.094, 0.908), silhouette(-0.125, 0.999), silhouette(-0.065, 0.928), ink);
  mesh.triangle(silhouette(0.05, 0.981), silhouette(0.044, 1.03), silhouette(0.08, 0.982), ink);
  mesh.quad(at(-0.18, 1.03, v - 0.14), at(-0.14, 1.08, v - 0.14), at(0.17, 0.79, v - 0.14), at(0.13, 0.75, v - 0.14), red);
  mesh.box(at, 0, 0.04, v, 0.72, 0.07, 0.44, 0x6c6557);
}

const islandMid = 23.75;
function wingY(u: number) { return 4.12 + 0.37 * Math.sin(Math.abs(u) * Math.PI / 3.9); }
function checkpoint(mesh: WorldMesh) {
  mesh.box(at, 0, 0.026, islandMid, 1.55, 0.175, 9.2, 0xcec4ad);
  mesh.box(at, 0, 0.20, islandMid, 1.14, 2.00, 3.5, 0xb19468);
  mesh.box(at, 0, 1.09, islandMid, 1.18, 0.75, 3.54, 0x546560);
  mesh.box(at, 0, 2.18, islandMid, 1.2, 0.17, 3.65, 0xc4b8a2);
  const front = islandMid - 3.70, back = islandMid + 3.70;
  function rail(a: Vertex, b: Vertex, r: number, color: number) { mesh.column(a, b, r, r, color, 5); }
  for (const v of [front, islandMid, back]) {
    mesh.column(at(0, 0.2, v), at(0, 4.11, v), 0.12, 0.10, 0x9c927d);
    for (const side of [-1, 1]) {
      let previous = at(0, 2.35, v);
      for (let i = 1; i <= 7; i++) {
        const t = i / 7, u = side * 3.9 * t;
        const next = at(u, wingY(u) - 1.77 * (1 - Math.sqrt(t)) ** 2 - 0.05, v);
        rail(previous, next, 0.072, 0xb4a589); previous = next;
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const a = side * 3.9 * i / 8, b = side * 3.9 * (i + 1) / 8;
      mesh.quad(at(a, wingY(a), front - 0.22), at(a, wingY(a), back + 0.22),
        at(b, wingY(b), back + 0.22), at(b, wingY(b), front - 0.22), i % 2 ? 0xcabc9d : 0xd9c9a9);
      for (const v of [front - 0.22, back + 0.22]) mesh.quad(at(a, wingY(a), v), at(b, wingY(b), v),
        at(b, wingY(b) - 0.065, v), at(a, wingY(a) - 0.065, v), 0xa19c8f);
    }
    mesh.box(at, side * 0.57, 0.2, islandMid - side * 2.4, 0.28, 0.96, 0.46, 0x404d45);
    // Barrier is upright in the reference. Leave both vehicle passages clear.
    const v = islandMid - side * 2.4;
    const point = (i: number) => at(side * (0.6 + 0.10 * i), 0.96 + 0.53 * i, v);
    for (let i = 0; i < 5; i++) rail(point(i), point(i + 1), 0.052, i % 2 ? 0xbb534b : 0xeae6d5);
  }
  // Ribbed underside and longitudinal rails of the twin canopy.
  for (const side of [-1, 1]) {
    for (const u of [1.64 * side, 3.31 * side]) {
      mesh.box(at, u, wingY(u) - 0.108, islandMid, 0.065, 0.11, 7.82, 0x937f64);
    }
    for (let j = 1; j < 8; j += 2) {
      const v = front + j * (back - front) / 8;
      for (let i = 0; i < 8; i++) {
        const a = side * 3.9 * i / 8, b = side * 3.9 * (i + 1) / 8;
        mesh.quad(at(a, wingY(a) - 0.036, v - 0.04), at(b, wingY(b) - 0.036, v - 0.04),
          at(b, wingY(b) - 0.036, v + 0.04), at(a, wingY(a) - 0.036, v + 0.04), 0x8b7761);
      }
    }
    // Side window frames and the brushed metal belt above the transom.
    mesh.box(at, side * 0.60, 1.60, islandMid, 0.05, 0.055, 3.57, 0xc3b499);
    for (const v of [22.04, 22.9, 23.77, 24.64, 25.46])
      mesh.box(at, side * 0.6, 1.09, v, 0.045, 0.74, 0.048, 0xb8aa8d);
    mesh.box(at, side * 0.59, 1.87, islandMid, 0.08, 0.34, 3.63, 0xcabda1);
    const v = islandMid - side * 2.40;
    mesh.box(at, side * 0.53, 0.21, v, 0.15, 0.92, 0.55, 0xf7b52c);
  }
  mesh.box(at, 0, 2.35, 23.25, 0.73, 0.55, 0.46, 0xc9bda4);
  for (let i = 0; i < 6; i++) mesh.box(at, -0.367, 2.44 + i * 0.068, 23.25, 0.016, 0.035, 0.36, 0x544f45);
  // Operating-hours board faces the outer road. The white A-frame is
  // separate. Both stand within the island's existing collision bounds.
  mesh.box(at, 0, 0.68, front - 0.36, 0.58, 1.23, 0.07, 0x254e82);
  mesh.box(at, 0, 1.26, 19.649, 0.55, 0.11, 0.012, 0xb43f50);
  for (let j = 0; j < 4; j++) mesh.box(at, 0, 0.82 + j * 0.084, 19.649, 0.42, 0.018, 0.014, 0xb0bfd0);
  mesh.box(at, -0.43, 0.22, 19.34, 0.53, 0.79, 0.062, 0xbea064);
  mesh.box(at, -0.43, 0.29, 19.30, 0.46, 0.66, 0.025, 0xf4f2e8);
  for (let j = 0; j < 5; j++) mesh.box(at, -0.43, 0.42 + j * 0.096, 19.281, 0.34, 0.015, 0.01, 0x8d9499);
}

type Rect = readonly [u: number, v: number, w: number, d: number];
const blocked: Rect[] = [[-3.95, -3.01, 0.2, 0.2], [5.98, 0.735, 0.64, 0.54],
  [10.35, -33, 1, 5.8], [-6.9, -30, 0.14, 4.2],
  [10.21, -24.5, 4.18, 3.32], [3.97, -4.6, 0.32, 0.15], [0, -3.3, 0.72, 0.44],
  [3.55, 3.17, 0.048, 0.59], [6.83, 3.64, 2.35, 4.48], [-7, 1.68, 1.55, 1.42], [0, islandMid, 1.55, 9.2]];
for (const v of dividerStations) blocked.push([dividerCenter(v), v, 0.24, 4.55]);
for (const side of [-1, 1]) {
  for (const { v } of fins) blocked.push([side * (finRoot + finWidth / 2), v, finWidth, 0.32]);
  blocked.push([side * 7.52, -13.575, 0.15, 22.75]);
}
export const eastGateFootprints = blocked.map(([u, v, width, length]) => ({
  points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
    const [x, , z] = at(u + i * width / 2, 0, v + j * length / 2);
    return { x, z };
  }),
}));

const finLetters: WorldLabel[] = ["SAHMYOOK", "UNIVERSITY"].map((text, i) => ({
  text, center: at(-7.03, 1.76 - 0.23 * i, fins[0].v - 0.169),
  width: 1.1, height: 0.16, right: [cos, -sin], color: "#353b36",
}));

export const eastGateLabels: WorldLabel[] = [
  ...finLetters, ...approachNotices(at, bearing), ...frontageLabels(at, bearing),
  // Exit-side marking reads toward the street, upside down on entry.
  ...Array.from("일단정지", (text, i): WorldLabel => ({
    text, center: at(i % 2 ? -2.94 : -2.02, 0.056, i < 2 ? 22.1 : 24.04),
    onPavement: true, right: [-cos, sin], width: 0.87, height: 1.65, color: "#f7f4e5",
  })),
  { text: "20", center: at(3.97, 2.04, -4.69), right: [cos, -sin], width: 0.35, height: 0.234, color: "#272827" },
  ...["어린이", "보호구역"].flatMap((column, index) =>
    Array.from(column, (text, i): WorldLabel => ({
      text, center: at(4.04 - index * 0.14, 1.5 - i * 0.219, -4.693), right: [cos, -sin],
      width: 0.129, height: 0.169, color: "#272827",
    }))),
];

export function drawEastGate(mesh: WorldMesh) {
  roadSurfaces(mesh);
  mesh.batch("solid", origin);
  for (const side of [-1, 1]) for (const { v, h } of fins) gateFin(mesh, side, v, h);
  drawEastGateFrontage(mesh, at, dividerCenter);
  drawGateSigns(mesh);
  drawDividers(mesh);
  guardhouse(mesh);
  checkpoint(mesh);
}
