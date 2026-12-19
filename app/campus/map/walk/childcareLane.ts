import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { drawParkingLine } from "./parkingMarkings";
import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// The October 2025 aerial, June 2025 alley view and June 2026 main-road
// view show the same paved lane between the brick buildings.
const at = frame(82, 550.6, -0.55);
// The side lane meets the north curb of the red roadway, before its own zebra.
const curb = 4.35, backOfSidewalk = 6.42;
function point(x: number, z: number): WorldPoint {
  const [east, , north] = at(x, 0, z);
  return { x: east, z: north };
}
const asphaltFinish = pavingAlong("asphalt", point(0, 0));
export const childcareLaneBlockFinish = pavingAlong("brick", point(0, 0), point(0, 1));
const kerbFinish = pavingAlong("concrete", point(0, 0));
const warningFinish = pavingAlong("tactileDots", point(0, 0), point(0, 1));
const guideFinish = pavingAlong("tactileBars", point(0, 0), point(0, 1));
const kerbWidth = 0.18;

export const childcareLaneStart = { ...point(0, 2.2), yaw: -0.55, pitch: 0.025 };
export const childcareLaneCenter = point(0, 11.8);
// The five-bar crosswalk is offset towards the east side of this driveway.
// June Kakao 1212020954 and October Naver jifj9yL… show the curved approaches.
const cornerSections = [
  // Distance into the side lane, west edge, east edge, height beside road.
  [curb, -4.6, 8.85, 0.145], [4.75, -3.08, 7.57, 0.145],
  [5.65, -1.99, 6.47, 0.145], [backOfSidewalk, -1.52, 6.02, 0.145], [6.85, -1.34, 5.81, 0.106],
  [7.9, -1.09, 5.52, 0.052], [10.1, -1.09, 5.52, 0.052],
] as const;
const stations = [
  ...cornerSections.map(([v, l, r]) => [v, l, r]), [14.1, -3.9, 6.05],
  [17.4, -4.65, 7.8], [24, -4.7, 8.6], [32, -4.7, 4.65], [38, -3.9, 3.8],
] as const;
const lane = [...stations.map(([z, l]) => point(l, z)), ...stations.map(([z, , r]) => point(r, z)).reverse()];
const roadside = [[-14.4, -4.6], [8.85, 16.5]] as const;
export const childcareLaneMouth = [point(-4.6, curb), point(8.85, curb)];
export const childcareLaneWestWalk = {
  curb: point(roadside[0][0], curb),
  edge: point(roadside[0][0], backOfSidewalk),
  y: 0.145,
};
export const childcareLaneEastWalk = {
  curb: point(roadside[1][1], curb),
  edge: point(roadside[1][1], backOfSidewalk),
  y: 0.145,
};
const footways = roadside.map(([l, r]) => [point(l, curb), point(l, backOfSidewalk), point(r, backOfSidewalk), point(r, curb)]);
const westVerge = [point(-12, backOfSidewalk), point(-4.6, backOfSidewalk), point(-3.35, 10.1), point(-4.75, 11.5),
  point(-4.88, 17.8), point(-11.4, 16.9), point(-14.1, 10.6)];
const eastVerge = [point(8.85, backOfSidewalk), childcareLaneEastWalk.edge, point(18.8, 7.34), point(18.6, 13.9),
  point(11.4, 15.3), point(8.65, 17.4), point(7.55, 10.1)];
export const childcareLaneFootprints = [
  { points: westVerge }, { points: eastVerge },
];
export const childcareLaneBollards = [-1.75, 6.18].map(u => ({ ...point(u, 8.84), radius: 0.112 }));

// The back of each curved corner joins the straight sidewalk, then the hedge.
// Subdivide the strip so its walking height follows its rendered triangles.
const corners = [1, 2].flatMap(edge =>
  cornerSections.slice(1).map((b, i) => {
    const a = cornerSections[i];
    const back = (v: number) => {
      const t = Math.max(0, (v - backOfSidewalk) / (10.1 - backOfSidewalk));
      return edge === 1 ? -4.6 + 1.25 * t : 8.85 - 1.3 * t;
    };
    const innerA = point(a[edge], a[0]), innerB = point(b[edge], b[0]);
    const outerA = point(back(a[0]), a[0]), outerB = point(back(b[0]), b[0]);
    return { edge, innerA, innerB, outerA, outerB, riseA: a[3], riseB: b[3],
      ring: [innerA, innerB, outerB, outerA], a: a[0], b: b[0] };
  }));

export function childcareLaneHeight(x: number, z: number) {
  if (x < 55 || x > 102 || z < 541 || z > 592) return;
  if (footways.some(ring => insideRing(x, z, ring))) return 0.145;
  const v = -Math.sin(0.55) * (x - 82) + Math.cos(0.55) * (z - 550.6);
  for (const corner of corners) {
    if (v >= corner.a && v <= corner.b && insideRing(x, z, corner.ring)) {
      return corner.riseA + (corner.riseB - corner.riseA) * (v - corner.a) / (corner.b - corner.a);
    }
  }
  if (insideRing(x, z, lane)) return 0.045;
}

export function drawChildcareLane(mesh: WorldMesh) {
  mesh.batch("ground", childcareLaneStart);
  mesh.withPaving(asphaltFinish, () => {
    mesh.floor(lane, 0.045, 0x858683);
    const apron = cornerSections.filter(([v]) => v <= 6.85);
    mesh.floor([...apron.map(([v, l]) => point(l, v)),
      ...apron.map(([v, , r]) => point(r, v)).reverse()], 0.046, 0xb9635d);
  });
  // The paired grate is flush with the gray apron, in front of the middle bars.
  mesh.quad(at(1.92, 0.048, 7.14), at(1.92, 0.048, 7.48), at(2.82, 0.048, 7.48), at(2.82, 0.048, 7.14), 0x716f62);
  for (const half of [1.98, 2.42]) {
    for (let i = 0; i < 5; i++) {
      const u = half + i * 0.068;
      mesh.quad(at(u, 0.049, 7.19), at(u, 0.049, 7.43), at(u + 0.031, 0.049, 7.43), at(u + 0.031, 0.049, 7.19), 0x454841);
    }
  }
  const crossingY = 0.055;
  for (let i = 0; i < 5; i++) {
    const u = -0.51 + 1.1 * i;
    mesh.quad(at(u, crossingY, 7.82), at(u, crossingY, 10.02), at(u + 0.58, crossingY, 10.02),
      at(u + 0.58, crossingY, 7.82), 0xe9e8dc);
  }
  // The June 2025 alley panorama and October 2025 aerial show a separate
  // blue hatched access strip on the aisle side of each parking bay.
  // 1198345671: Arum's blue bay extends under the window, parallel to
  // the recessed wall. Its white hatching borders the lane, not the steps.
  const arum = frame(58.22, 579.23, Math.atan2(18.44, 13.25));
  const bay = (depth: number, along: number) => {
    const [x, , z] = arum(16.18 - along, 0, depth);
    return { x, z };
  };
  const bays = [[-0.02, 0, 1, 1.66, bay], [5.9, 24.4, -1, 2.25, point]] as const;
  for (const [u, v, side, half, place] of bays) {
    const coords = (x: number, z: number) => {
      const p = place(x, z);
      return [p.x, p.z] as const;
    };
    const outer = u - side * 1.18, inner = u + side * 1.18, aisle = inner + side * 0.94;
    const near = v - half, far = v + half;
    const white = 0xf0ece0, y = 0.061;
    mesh.floor([place(outer, near), place(outer, far), place(aisle, far), place(aisle, near)], 0.056, 0x2999b6);
    for (const edge of [outer, inner, aisle])
      drawParkingLine(mesh, coords(edge, near), coords(edge, far), 0.06, white, 0.10);
    for (const edge of [near, far])
      drawParkingLine(mesh, coords(outer, edge), coords(aisle, edge), 0.06, white, 0.10);
    for (let i = 1; i <= 5; i++) {
      const end = near + i * 0.77 * half / 2.25;
      drawParkingLine(mesh, coords(inner, end - 0.43), coords(aisle, end), y, white, 0.10);
    }
    for (let i = 0; i < 10; i++) {
      const a = -0.10 + i * 0.47;
      drawParkingLine(mesh, coords(u - 0.13 + 0.32 * Math.cos(a), v + 0.32 * Math.sin(a)),
        coords(u - 0.13 + 0.32 * Math.cos(a + 0.47), v + 0.32 * Math.sin(a + 0.47)), y, white, 0.072);
    }
    mesh.floor(Array.from({ length: 8 }, (_, i) => {
      const a = Math.PI * i / 4;
      return place(u + 0.027 + 0.107 * Math.cos(a), v + 0.74 + 0.107 * Math.sin(a));
    }), y, white);
    const silhouette = [[0.04, 0.63], [-0.01, 0.24], [0.30, 0.24], [0.54, -0.09], [0.68, -0.08]];
    for (let i = 1; i < silhouette.length; i++) {
      const [a, b] = silhouette[i - 1], [c, d] = silhouette[i];
      drawParkingLine(mesh, coords(u + a, v + b), coords(u + c, v + d), y, white, 0.082);
    }
  }

  mesh.batch("solid", childcareLaneStart);
  const capEdge = (a: WorldPoint, b: WorldPoint) => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = kerbWidth / Math.max(kerbWidth, Math.hypot(dx, dz));
    return { x: a.x + dx * t, z: a.z + dz * t };
  };
  function drawWalkBand(isKerb: boolean, color: number) {
    const [near, far] = isKerb ? [curb, curb + kerbWidth] : [curb + kerbWidth, backOfSidewalk];
    for (const [l, r] of roadside)
      mesh.quad(at(l, 0.145, near), at(l, 0.145, far), at(r, 0.145, far), at(r, 0.145, near), color);
    for (const { edge, innerA, innerB, outerA, outerB, riseA, riseB } of corners) {
      const capA = capEdge(innerA, outerA), capB = capEdge(innerB, outerB);
      const [a, b, c, d] = isKerb ? [innerA, innerB, capB, capA] : [capA, capB, outerB, outerA];
      const vertices: [Vertex, Vertex, Vertex, Vertex] = [
        [a.x, riseA, a.z], [b.x, riseB, b.z], [c.x, riseB, c.z], [d.x, riseA, d.z],
      ];
      if (edge === 1) mesh.quad(vertices[3], vertices[2], vertices[1], vertices[0], color);
      else mesh.quad(...vertices, color);
    }
  }
  mesh.withPaving(childcareLaneBlockFinish, () => drawWalkBand(false, 0xaaa9a1));
  mesh.withPaving(kerbFinish, () => drawWalkBand(true, 0xd1cec4));
  for (const [l, r] of roadside)
    mesh.quad(at(l, 0.029, curb), at(r, 0.029, curb), at(r, 0.145, curb), at(l, 0.145, curb), 0x9d9c91);
  for (const { edge, innerA, innerB, riseA, riseB } of corners) {
    const [a, b, hA, hB] = edge === 1 ? [innerB, innerA, riseB, riseA] as const
      : [innerA, innerB, riseA, riseB] as const;
    mesh.quad([a.x, 0.045, a.z], [b.x, 0.045, b.z], [b.x, hB, b.z], [a.x, hA, a.z], 0x9d9c91);
  }
  for (const [u, dir] of [[-1.35, -1], [5.78, 1]]) {
    // Tactile warning strip across the footway end, with a transverse lead-in.
    const near = u + dir * 0.49, far = u + dir * 1.53;
    mesh.withPaving(warningFinish, () => mesh.floor([point(u, 7.96), point(u, 9.92), point(near, 9.92), point(near, 7.96)], 0.056, 0xc5a652));
    mesh.withPaving(guideFinish, () => mesh.floor([point(near, 8.92), point(near, 9.24), point(far, 9.24), point(far, 8.92)], 0.056, 0xc5a652));
  }
  for (const {x,z,radius} of childcareLaneBollards) {
    let y = 0.052;
    for (const [top,color] of [[0.69,0x303634],[0.717,0xc79d43],[0.743,0x303634],
      [0.77,0xc79d43],[0.805,0x303634]]) {
      mesh.column([x,y,z], [x,top,z], radius, radius, color, 6, top === 0.805);
      y = top;
    }
  }
  for (const ring of [westVerge, eastVerge]) {
    mesh.floor(ring, 0.24, 0x75894c);
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      mesh.quad([a.x, 0.03, a.z], [a.x, 0.24, a.z], [b.x, 0.24, b.z], [b.x, 0.03, b.z], 0xa7a396);
    }
  }
  // Low shrubs and rocks retain the curved planted bank beside the outer sidewalk.
  for (const [u, v, size] of [[8.95, 7.6, 0.8], [9.45, 8.35, 1.05], [9, 9.1, 0.94],
    [11.0, 10.2, 1.40], [13.1, 10.8, 1.2], [14.8, 10.7, 1.4], [17.1, 12.3, 0.95]]) {
    const p = point(u, v);
    mesh.column([p.x, 0.23, p.z], [p.x - 0.14, 0.58, p.z + 0.15], size * 0.73, size * 0.39, 0x918e83, 5);
    mesh.column([p.x, 0.42, p.z + 0.42], [p.x + 0.22, 0.88, p.z + 0.43], size, size * 0.56, 0x5e7c43, 6);
  }
}
