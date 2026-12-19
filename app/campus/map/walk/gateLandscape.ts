import { drawPineVerge, pineFixtures } from "./pineVerge";
import { drawGateWoodland, fieldEdgeTrees } from "./gateWoodland";
import geography from "./campus-geometry.json";
import { pavingAlong } from "./pavementFinish";
import { terrainHeight } from "./terrain";
import type { WorldLabel } from "./worldLabels";
import { frame, triangulate, type WorldMesh } from "./worldMesh";

// Gate views 1212020089/93/97 place the map at the back of the brick lay-by.
const guide = { x: 11.6, z: 21.5 };
const yaw = 0.12;
const atGuide = frame(guide.x, guide.z, yaw);
const benches = [18.5, 15.65].map(z => ({ x: 11.9, z }));
const timber = 0x424e48;
// The map stands just beyond the red paver bay. The bench feet sit in the verge alongside it.
const guideBay = [{ x: 3.96, z: 13.5 }, { x: 4.48, z: 21.86 }, { x: 12.8, z: 21.53 }, { x: 11.45, z: 14.2 }];

// 1212020089/0097: the first two crowns lean out towards the road.
// Horizontal displacements are estimated from the fence and the two boards.
export const gateRoadsidePines = [
  { x: -14.1, z: 14.6, height: 8.3, radius: 0.24, pine: true, lean: [2.55, 0.2] },
  { x: -13.55, z: 24.4, height: 11.4, radius: 0.29, pine: true, lean: [3.1, 1.25] },
  { x: -13.28, z: 34.75, height: 12.7, radius: 0.28, pine: true, lean: [1.75, 0.58] },
];

export const gateLandscapeLabels: WorldLabel[] = [
  { text: "캠퍼스안내도", center: atGuide(0, 2.76, -0.107), width: 1.6, height: 0.18 },
  { text: "삼육대학교에 오신 것을 환영합니다", center: atGuide(0, 0.73, -0.107), width: 2.9, height: 0.17 },
  { text: "WELCOME TO SAHMYOOK UNIVERSITY", center: atGuide(0, 0.53, -0.107), width: 2.95, height: 0.11 },
].map((label): WorldLabel => ({ ...label, groundAnchor: guide, right: [Math.cos(yaw), -Math.sin(yaw)], color: "#f0f5ff" }));

// The fence is behind the west pavement in June panoramas 1212020115,
// 1212020152, 1212020183 and 1212020231. Leave the junction breaks open.
type Pair = readonly [x: number, z: number];
const fences: Pair[][] = [
  [[-15.1, 12.3], [-14.0, 25.5], [-13.7, 53], [-12.85, 80], [-12, 106.4]],
  [[-17.45, 145.7], [-27.2, 162], [-41.9, 181.6], [-59.0, 198.5]],
  [[-79.2, 231], [-92.4, 254.6], [-111.25, 291.1], [-129.8, 327], [-145.95, 358]],
];
const hedge: Pair[] = [[7.55, 22.0], [8.1, 37], [8.7, 55], [9.45, 77],
  [9.3, 93], [8.15, 105], [6.7, 113.4]];
// The views towards and away from the gym show dry pine litter beyond the east sidewalk.
const pineLitter: Pair[] = [[-97.6, 303], [-108.55, 324], [-120.1, 346], [-129.6, 364.5],
  [-123.6, 365.5], [-110.2, 350.5], [-99.2, 330.1], [-89.7, 304.0]];
// 1212020249 and the gym reverse view show two planted banks beside the block path.
const rotaryBeds: Pair[][] = [
  [[-136.0, 376.6], [-134.7, 374.2], [-131.6, 373.2], [-128.7, 374.3],
    [-128.4, 377.7], [-130.1, 379.0], [-133.5, 378.08]],
  [[-135.4, 380.12], [-132, 380.78], [-129, 381.42], [-128.5, 383.02],
    [-129.6, 384.06], [-133.5, 383.42], [-136.1, 382.55]],
];

function eachSegment(line: readonly Pair[]) {
  return line.slice(1).map((end, i) => {
    const [x, z] = line[i], [ex, ez] = end, dx = ex - x, dz = ez - z;
    return { point: { x, z }, end: { x: ex, z: ez }, length: Math.hypot(dx, dz), yaw: Math.atan2(dx, dz) };
  });
}

const fenceSegments = fences.flatMap(eachSegment);
const hedgeSegments = eachSegment(hedge);
function strip(at: ReturnType<typeof frame>, left: number, right: number, start: number, end: number) {
  return [[left, start], [right, start], [right, end], [left, end]].map(([u, v]) => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  });
}

export const gateLandscapeFootprints = [
  ...pineFixtures,
  ...fieldEdgeTrees.map(t => ({ points: strip(frame(t.x, t.z), -0.20, 0.20, -0.20, 0.20) })),
  { points: strip(atGuide, -1.89, 1.89, -0.12, 0.15) },
  ...benches.map(p => ({ points: strip(frame(p.x, p.z), -0.23, 0.23, -1.10, 1.10) })),
  ...fenceSegments.map(s => ({ points: strip(frame(s.point.x, s.point.z, s.yaw), -0.07, 0.07, 0, s.length) })),
  ...hedgeSegments.map(s => ({ points: strip(frame(s.point.x, s.point.z, s.yaw), -0.20, 1.03, 0, s.length) })),
  ...rotaryBeds.map(positions => ({ points: positions.map(([x, z]) => ({ x, z })) })),
];

function drawCampusGuide(mesh: WorldMesh) {
  mesh.batch("solid", guide);
  for (const u of [-1.76, 1.76]) mesh.box(atGuide, u, 0, 0.028, 0.15, 2.98, 0.20, 0x5c6057);
  mesh.box(atGuide, 0, 0.39, 0, 3.64, 2.51, 0.20, 0x535650);
  const panel = (left: number, right: number, bottom: number, top: number, color: number) => {
    mesh.quad(atGuide(left, bottom, -0.102), atGuide(left, top, -0.102),
      atGuide(right, top, -0.102), atGuide(right, bottom, -0.102), color);
  };
  panel(-1.7, 1.7, 2.65, 2.86, 0x2d5b90);
  panel(-1.7, 1.7, 0.43, 0.86, 0x23548e);
  panel(-1.7, 1.7, 0.87, 2.64, 0x435b46);

  // Simplified campus silhouettes on the sign, at its walking-view scale.
  const mapPoint = (x: number, z: number, face = -0.104) => atGuide(0.60 + x * 0.0026, 1.05 + z * 0.00205, face);
  const lake = geography.greenery.find(({ kind }) => kind === "water");
  if (lake) {
    for (const [a, b, c] of triangulate(lake.nodes.map(([, x, z]) => ({ x, z })))) {
      mesh.triangle(mapPoint(a.x, a.z, -0.103), mapPoint(b.x, b.z, -0.103), mapPoint(c.x, c.z, -0.103), 0x527b70);
    }
  }
  for (const building of geography.buildings) {
    const xs = building.nodes.map(([, x]) => x), zs = building.nodes.map(([, , z]) => z);
    const left = Math.min(...xs), right = Math.max(...xs), bottom = Math.min(...zs), top = Math.max(...zs);
    if (left < -380 || right > 225 || bottom < 350 || top > 700) continue;
    mesh.quad(mapPoint(left, bottom, -0.103), mapPoint(left, top, -0.103),
      mapPoint(right, top, -0.103), mapPoint(right, bottom, -0.103), 0xadb59a);
  }
  for (const road of geography.roads.filter(({ id }) => [1485896224, 1485896230, 968368455,
    1483392076, 968368469, 968368474, 968368462, 478968062].includes(id))) {
    // The sign is read at a much smaller scale than the walk geometry.
    const stride = road.nodes.length > 14 ? 3 : 1;
    for (let i = 0; i < road.nodes.length - 1; i += stride) {
      const [, x, z] = road.nodes[i], [, u, v] = road.nodes[Math.min(i + stride, road.nodes.length - 1)];
      if (Math.min(x, u) < -840 || Math.max(z, v) > 700 || Math.min(z, v) < 0) continue;
      mesh.quad(mapPoint(x, z), mapPoint(u, v), mapPoint(u + 6, v + 3), mapPoint(x + 6, z + 3), 0xdfe4cb);
    }
  }
  for (let row = 0; row < 6; row++) {
    const y = 1.12 + row * 0.083;
    panel(-1.46, -0.77 + (row % 3) * 0.085, y, y + 0.012, 0xb9c6ad);
  }
  for (const bench of benches) {
    mesh.batch("solid", bench);
    const at = frame(bench.x, bench.z);
    for (const v of [-0.82, 0.82]) mesh.box(at, 0, 0.01, v, 0.30, 0.39, 0.095, 0xd4d6cb);
    mesh.box(at, 0, 0.4, 0, 0.45, 0.071, 2.2, 0x56784d);
  }
}

export function drawGateLandscape(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.floor(pineLitter.map(([x, z]) => ({ x, z })), 0.013, 0xb0986d);
  mesh.withPaving(pavingAlong("brick", guideBay[0], guideBay[1]), () => mesh.floor(guideBay, 0.025, 0xab7f6f));
  for (const { point, end, yaw, length } of fenceSegments) {
    mesh.batch("solid", point);
    const at = frame(point.x, point.z, yaw), base = terrainHeight(point.x, point.z);
    const slope = (terrainHeight(end.x, end.z) - base) / length;
    const along = (s: number, h: number) => at(0, h + s * slope, s);
    for (const h of [0.14, 1.00])
      mesh.quad(along(0, h), along(0, h + 0.05), along(length, h + 0.05), along(length, h), timber);
    // The upper fence is farther inland and partly covered by the low verge.
    const spacing = point.z < 110 ? 0.52 : 0.72;
    for (let s = 0.2; s < length; s += spacing) {
      const w = Math.round(s / spacing) % 5 === 0 ? 0.055 : 0.026;
      mesh.triangle(along(s - w, 0.0), along(s + w, 0.0), along(s - w * 0.5, 1.09), timber);
    }
  }
  drawPineVerge(mesh);
  mesh.withFinish("greenery", () => {
    drawGateWoodland(mesh, fenceSegments, gateRoadsidePines);
    drawGateHedges(mesh);
  });
  drawCampusGuide(mesh);
}

function drawGateHedges(mesh: WorldMesh) {
  for (const { point, end, length, yaw } of hedgeSegments) {
    mesh.batch("solid", point);
    const at = frame(point.x, point.z, yaw), rise = terrainHeight(end.x, end.z) - terrainHeight(point.x, point.z);
    const sections = Math.ceil(length / 4);
    const edge = (factor: number, inner: boolean, top: boolean) => {
      const z = point.z + (end.z - point.z) * factor;
      const height = 0.63 + Math.max(0, 60 - z) * 0.009 + Math.sin(z * 1.23) * 0.065;
      return at(inner ? (top ? 0.08 : -0.20) : (top ? 0.85 : 1.03),
        rise * factor + (top ? height : 0.03), factor * length);
    };
    // Close the clipped ends so the verge does not look hollow from the guide bay.
    for (const end of [0, 1]) {
      mesh.quad(edge(end, true, false), edge(end, false, false),
        edge(end, false, true), edge(end, true, true), 0x446e3b);
    }
    for (let i = 0; i < sections; i++) {
      const a = i / sections, b = (i + 1) / sections;
      mesh.quad(edge(a, true, false), edge(a, true, true), edge(b, true, true), edge(b, true, false), 0x426341);
      mesh.quad(edge(a, true, true), edge(a, false, true), edge(b, false, true), edge(b, true, true), 0x62824b);
      mesh.quad(edge(a, false, true), edge(a, false, false), edge(b, false, false), edge(b, false, true), 0x4c713e);
    }
  }
  for (const bed of rotaryBeds) {
    const center = { x: bed.reduce((sum, [x]) => sum + x, 0) / bed.length,
      z: bed.reduce((sum, [, z]) => sum + z, 0) / bed.length };
    const top = bed.map(([x, z]) => ({ x: center.x + (x - center.x) * 0.86, z: center.z + (z - center.z) * 0.86 }));
    mesh.batch("solid", center);
    mesh.floor(top, 0.52, 0x6c9948);
    for (const [i, [x, z]] of bed.entries()) {
      const j = (i + 1) % bed.length, [ex, ez] = bed[j];
      const a = top[i], b = top[j];
      mesh.quad([x, 0, z], [x, 0.27, z], [ex, 0.27, ez], [ex, 0, ez], 0x456c3a);
      mesh.quad([x, 0.27, z], [a.x, 0.52, a.z], [b.x, 0.52, b.z], [ex, 0.27, ez], 0x5d8c40);
    }
  }
}
