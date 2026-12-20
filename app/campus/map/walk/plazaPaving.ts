import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavedApron } from "./pavedWalk";
import { pavingAlong } from "./pavementFinish";
import type { Vertex, WorldMesh } from "./worldMesh";

// The 2026-05-10 university drone view and VR F show the ring between Paul Hall
// and the library. The north-up aerial tile places its northern notch around 9°.
export const solomonCenter = { x: -80, z: 454 };
const brickRadius = 10.10;
// The pale inset spans about 54% of the brick diameter in the May drone
// photograph, also visible in the two overhead images.
const stoneRadius = 5.5;
const seedRadius = 4.18;
const degrees = Math.PI / 180;
type Plan = readonly WorldPoint[];
const outline = (pairs: number[][]): WorldPoint[] => pairs.map(([x, z]) => ({ x, z }));

// Estimated limits of the visible paving, inside the three surrounding roads.
const roadEdge = [[-72.0, 477.3], [-61.2, 448.0], [-60.6, 445.8], [-60.6, 444.2],
  [-61.2, 442.8], [-63.4, 441.0], [-82.7, 429.9], [-95.8, 422.9]];
const forecourt = outline([[-111.7, 446.5], [-109.6, 460.4], [-92.3, 469.9], ...roadEdge]);
// SYU's May drone view shows a rose-coloured wedge between the gravel and
// the circular inlay. The striped courses continue past the southern pines.
const southJoin = outline([[-95.1, 429.2], [-89.4, 434.9], [-80.7, 444.0]]);
const northJoin = outline([[-88.3, 459.2], [-99.4, 465.8]]);
const stripedPavement = [...southJoin, ...northJoin, ...outline([[-92.3, 469.9], ...roadEdge])];
// Narrow asphalt margin between the photographed kerb and the mapped service
// carriageway (ways 1485896228 and 968368469). The two meet at the southeast bend.
export const solomonLaneMargin = pavedApron(outline([...roadEdge, [-101.7, 420.5], [-100.4, 416.0], [-82.2, 424.8],
  [-56.9, 441.7], [-70.7, 477.8]]), 0.052);
const northMargin = outline([[-110.55, 461.15], [-109.6, 460.4], [-92.3, 469.9], [-72, 477.3],
  [-71.2, 480.6], [-92.1, 473.4], [-110.55, 463.4]]);

// The continuous west footway and its northern lowered end appear in
// Kakao 1212021708, 1212021718 and 1212021726 (June 2026).
const westEdge = [
  { road: [-131.8, 423.9], inner: [-129.7, 423.1], y: 0.132 },
  { road: [-128.95, 429.85], inner: [-126.83, 428.74], y: 0.132 },
  { road: [-122.78, 440.88], inner: [-120.63, 439.76], y: 0.132 },
  { road: [-117.40, 450.50], inner: [-115.25, 449.33], y: 0.132 },
  { road: [-112.97, 458.33], inner: [-110.90, 457.29], y: 0.132 },
  { road: [-112.13, 459.73], inner: [-110.4, 459.02], y: 0.099 },
  { road: [-110.55, 461.15], inner: [-109.2, 460.88], y: 0.052 },
] as const;
const westCourse = westEdge.slice(1).map((next, i) => {
  const prior = westEdge[i];
  return { prior, next, ring: [prior.road, next.road, next.inner, prior.inner].map(([x, z]) => ({ x, z })) };
});

export function solomonWestWalkHeight(x: number, z: number) {
  if (x < -132 || x > -109 || z < 422.9 || z > 461.2) return 0;
  for (const { prior, next, ring } of westCourse) {
    if (!insideRing(x, z, ring)) continue;
    if (prior.y === next.y) return prior.y;
    const offset = ({ road, inner }: typeof westEdge[number]) => {
      const dx = inner[0] - road[0], dz = inner[1] - road[1];
      return Math.abs(dx * (z - road[1]) - dz * (x - road[0])) / Math.hypot(dx, dz);
    };
    const from = offset(prior), to = offset(next);
    const t = from / (from + to);
    return prior.y + (next.y - prior.y) * t;
  }
  return 0;
}

function drawWestWalk(mesh: WorldMesh) {
  // Gravel is painted later in the flat-ground layer. Use depth-tested geometry
  // for the raised walk so overlapping gravel stays below the pavers and kerb.
  mesh.batch("solid", { x: -119, z: 445 });
  const vertex = ({ road, inner, y }: typeof westEdge[number], t: number): Vertex =>
    [road[0] + (inner[0] - road[0]) * t, y, road[1] + (inner[1] - road[1]) * t];
  const along = (p: Vertex): WorldPoint => ({ x: p[0], z: p[2] });
  const tiles = pavingAlong("brick", along(vertex(westEdge[0], 0)), along(vertex(westEdge[4], 0)));
  const kerb = pavingAlong("slab", along(vertex(westEdge[0], 0)), along(vertex(westEdge[4], 0)));
  for (const { prior, next } of westCourse) {
    const p = vertex(prior, 0), q = vertex(next, 0);
    const band = (lo: number, hi: number, color: number) =>
      mesh.quad(vertex(prior, lo), vertex(next, lo), vertex(next, hi), vertex(prior, hi), color);
    mesh.quad([p[0], 0.025, p[2]], p, q, [q[0], 0.025, q[2]], 0x878c87);
    mesh.withPaving(kerb, () => band(0, 0.09, 0xd7d6ce));
    mesh.withPaving(tiles, () => {
      band(0.09, 0.24, 0x667c69);
      band(0.24, 0.69, 0xa28370);
      band(0.80, 1, 0x6e826f);
    });
    const tactile = pavingAlong("tactileBars", along(vertex(prior, 0.69)), along(vertex(next, 0.69)));
    mesh.withPaving(tactile, () => band(0.69, 0.80, 0xd5ba68));
  }
}

function circle(radius: number): WorldPoint[] {
  return Array.from({ length: 64 }, (_, i) => {
    const angle = i * Math.PI / 32;
    return { x: solomonCenter.x + radius * Math.sin(angle), z: solomonCenter.z + radius * Math.cos(angle) };
  });
}

// Each grey stone seed is bounded by an arc of the common outer circle and an
// inward-bowing circular arc. The inner arcs touch their neighbours tangentially,
// leaving the curved pale triangle and the three outward widening slots.
function seedOutline(bearing: number): WorldPoint[] {
  const offset = 0.96;
  const innerRadius = offset * Math.sqrt(3) / 2;
  const intersection = (1 + offset * offset - innerRadius * innerRadius) / (2 * offset);
  const halfWidth = Math.sqrt(1 - intersection * intersection);
  const angle = bearing * degrees, sn = Math.sin(angle), cs = Math.cos(angle);
  const point = (side: number, forward: number) => ({
    x: solomonCenter.x + seedRadius * (side * cs + forward * sn),
    z: solomonCenter.z + seedRadius * (forward * cs - side * sn),
  });
  const outer = [], inner = [];
  for (let i = 0; i <= 24; i++) {
    const side = halfWidth * (i / 12 - 1);
    outer.push(point(side, Math.sqrt(1 - side * side)));
    if (i > 0 && i < 24) inner.push(point(side, offset - Math.sqrt(innerRadius * innerRadius - side * side)));
  }
  return outer.concat(inner.reverse());
}

// Intersect parallel courses with the paving outline so a joint ends at the
// stone edge, including where the grey grove and striped forecourt meet.
function courses(mesh: WorldMesh, plan: Plan, bearing: number, spacing: number, width: number, y: number, color: number) {
  const angle = bearing * degrees, dx = Math.sin(angle), dz = Math.cos(angle);
  const uv = plan.map(p => {
    const x = p.x - solomonCenter.x, z = p.z - solomonCenter.z;
    return { along: dx * x + dz * z, across: dz * x - dx * z };
  });
  const offsets = uv.map(p => p.across);
  const last = Math.max(...offsets);
  function vertex(across: number, along: number): [number, number, number] {
    return [solomonCenter.x + dx * along + dz * across, y, solomonCenter.z + dz * along - dx * across];
  }
  for (let across = Math.ceil(Math.min(...offsets) / spacing) * spacing; across < last; across += spacing) {
    const hits: number[] = [];
    for (let i = 0; i < uv.length; i++) {
      const a = uv[i], b = uv[(i + 1) % uv.length];
      if ((a.across > across) === (b.across > across)) continue;
      const t = (across - a.across) / (b.across - a.across);
      hits.push(a.along + t * (b.along - a.along));
    }
    hits.sort((a, b) => a - b);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      const lo = across - width / 2, hi = across + width / 2;
      mesh.quad(vertex(lo, hits[i]), vertex(lo, hits[i + 1]), vertex(hi, hits[i + 1]), vertex(hi, hits[i]), color);
    }
  }
}

export function drawPlazaPaving(mesh: WorldMesh) {
  drawWestWalk(mesh);
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", solomonLaneMargin.points[0]), () => {
    mesh.floor(solomonLaneMargin.points, solomonLaneMargin.height, 0x777b78);
    mesh.floor(northMargin, 0.052, 0x777b78);
    // 1212021726: the lowered end opens into the wide junction at the
    // posts. Fill the outside of the bend without paving over the inlay.
    mesh.floor(outline([[-115.4,459.4],[-110.55,461.15],[-100.7,466.83],
      [-102.5,471.15],[-107,470.75],[-111.8,468.2],[-114.6,463.5]]),0.051,0x747a77);
    // 1212020693: asphalt shoulder opposite the south gravel margin.
    mesh.floor(outline([[-107.3,411.8],[-93.1,418.6],[-82.2,424.8],[-78.5,421.7],
      [-81.9,419.9],[-90.6,414.8],[-100.8,410.4],[-105.1,409.5]]),0.051,0x777b78);
  });
  // Yellow/white apron marking, 1212020697 and 1212020685. Its end
  // meets the gravel/brick transition. The photos do not give a rise.
  const stripe = (i: number, along: number): Vertex => {
    const across = i * 7.05 / 13;
    return [-96.22 + 0.435 * across + 0.9 * along, 0.054, 422.61 - 0.9 * across + 0.435 * along];
  };
  // The approach stripe ends flush with the near edge of the speed table.
  mesh.quad(stripe(6.37, -10.48), stripe(6.37, -1.45), stripe(6.63, -1.45), stripe(6.63, -10.48), 0xe6b744);
  for (let i = 0; i < 13; i++) {
    mesh.quad(stripe(i, -1.45), stripe(i, 1.45), stripe(i + 1, 1.45), stripe(i + 1, -1.45),
      i % 2 ? 0xf3f0e5 : 0xe4b445);
  }
  const stripeBearing = 60;
  const stripedBrick = pavingAlong("brick", solomonCenter, {
    x: solomonCenter.x + Math.sin(stripeBearing * degrees), z: solomonCenter.z + Math.cos(stripeBearing * degrees),
  });
  mesh.withPaving(stripedBrick, () => {
    mesh.floor(forecourt, 0.053, 0xaf9388);
    mesh.floor(stripedPavement, 0.054, 0x959e82);
    courses(mesh, stripedPavement, stripeBearing, 0.60, 0.20, 0.055, 0xd6bc77);
  });
  // Pale edging on the two brick joins and the three street frontages.
  for (const edge of [southJoin, northJoin, forecourt.slice(1)]) {
    for (let i = 1; i < edge.length; i++) {
      const a = edge[i - 1], b = edge[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const nx = (b.z - a.z) * 0.13 / length, nz = (a.x - b.x) * 0.13 / length;
      mesh.withPaving(pavingAlong("slab", a, b), () =>
        mesh.quad([a.x, 0.056, a.z], [b.x, 0.056, b.z],
          [b.x + nx, 0.056, b.z + nz], [a.x + nx, 0.056, a.z + nz], 0xdad6c9));
    }
  }

  const edge = circle(brickRadius), brick = circle(brickRadius - 0.12);
  const stone = pavingAlong("concrete", solomonCenter);
  mesh.withPaving(stone, () => mesh.floor(edge, 0.058, 0xe4dece));
  mesh.withPaving(pavingAlong("radialBrick", solomonCenter), () => mesh.floor(brick, 0.059, 0xe0a68e));

  mesh.withPaving(stone, () => mesh.floor(circle(stoneRadius), 0.063, 0xe3dcd1));
  for (let i = 0; i < 48; i++) {
    const angle = i * Math.PI / 24;
    const dx = Math.sin(angle), dz = Math.cos(angle);
    function radial(r: number, offset: number): [number, number, number] {
      return [solomonCenter.x + r * dx + offset * dz, 0.064, solomonCenter.z + r * dz - offset * dx];
    }
    mesh.quad(radial(seedRadius, -0.012), radial(stoneRadius, -0.012), radial(stoneRadius, 0.012), radial(seedRadius, 0.012), 0xc7c1b6);
  }
  for (const bearing of [69, 189, 309]) {
    const seed = seedOutline(bearing);
    mesh.withPaving(stone, () => mesh.floor(seed, 0.066, 0x89867f));
    courses(mesh, seed, 17, 0.58, 0.022, 0.067, 0x76746f);
    courses(mesh, seed, 107, 0.58, 0.022, 0.067, 0x76746f);
  }
}
