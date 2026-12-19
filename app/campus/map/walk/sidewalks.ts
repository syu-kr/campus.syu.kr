import { roads, type WorldPoint } from "./campusWorld";
import { drawParkingLine } from "./parkingMarkings";
import { pavingAlong, type Paving } from "./pavementFinish";
import { terrainHeight } from "./terrain";
import type { Vertex, WorldMesh } from "./worldMesh";

// Offsets from the mapped carriageways; the widths and 15 cm kerb are estimates.
// Positive offsets are on the right looking along an OSM way, x east and z north.
const kerb = 0.15;
const asphaltY = 0.023;
type Section = { inner: WorldPoint; outer: WorldPoint };
type Opening = { s: number; half: number; driveway?: boolean };
type Finish = "greenGuide" | "pine" | "gateBrick" | "gateVerge" | "gateMedian" | "stone" | "daniel";
type Panel = { a: Section; b: Section; h0: number; h1: number; finish: Finish; joint: boolean;
  paving: Paving; guide?: Paving; border?: Paving;
  minX: number; maxX: number; minZ: number; maxZ: number };
const panels: Panel[] = [];

const distance = (a: WorldPoint, b: WorldPoint) => Math.hypot(b.x - a.x, b.z - a.z);
const mix = (a: WorldPoint, b: WorldPoint, t: number) => ({ x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) });
const mid = (s: Section) => mix(s.inner, s.outer, 0.5);
const way = (id: number) => roads.find(r => r.id === id)!;

function offsetSections(points: WorldPoint[], inner: number, outer: number) {
  const normals = points.slice(1).map((b, i) => {
    const a = points[i], length = distance(a, b);
    return { x: (b.z - a.z) / length, z: (a.x - b.x) / length };
  });
  return points.map((p, i) => {
    const a = normals[Math.max(i - 1, 0)], b = normals[Math.min(i, normals.length - 1)];
    const miter = 1 + a.x * b.x + a.z * b.z;
    const at = (d: number) => ({ x: p.x + (a.x + b.x) * d / miter, z: p.z + (a.z + b.z) * d / miter });
    return { inner: at(inner), outer: at(outer) };
  });
}

function addWalk(line: Section[], finish: Finish, { driveways = [], levelAccess, continuous }: {
  driveways?: number[]; levelAccess?: WorldPoint; continuous?: "start" | "end";
} = {}) {
  const centers = line.map(mid), stations = [0];
  for (let i = 1; i < centers.length; i++) stations.push(stations[i - 1] + distance(centers[i - 1], centers[i]));
  const end = stations[stations.length - 1];
  const openings: Opening[] = [];
  if (continuous !== "start") openings.push({ s: 0, half: 0 });
  if (continuous !== "end") openings.push({ s: end, half: 0 });
  for (let i = 1; i < centers.length; i++) {
    const a = centers[i - 1], b = centers[i], dx = b.x - a.x, dz = b.z - a.z, length = distance(a, b);
    if (levelAccess) {
      const t = ((levelAccess.x - a.x) * dx + (levelAccess.z - a.z) * dz) / (length * length);
      if (t >= 0 && t <= 1 && distance(levelAccess, mix(a, b, t)) < 2.5) {
        openings.push({ s: stations[i - 1] + t * length, half: 1.65 });
      }
    }
    // Keep access roads open across the entire width of an oblique junction.
    for (const id of driveways) {
      const road = way(id);
      for (let j = 1; j < road.points.length; j++) {
        const p = road.points[j - 1], q = road.points[j], ux = q.x - p.x, uz = q.z - p.z;
        const det = dx * uz - dz * ux;
        if (Math.abs(det) < 1e-6) continue;
        const t = ((p.x - a.x) * uz - (p.z - a.z) * ux) / det;
        const u = ((p.x - a.x) * dz - (p.z - a.z) * dx) / det;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const cosine = Math.abs((dx * ux + dz * uz) / (length * distance(p, q)));
        const sine = Math.abs(det) / (length * distance(p, q));
        const half = (road.width / 2 + 0.15 + cosine * distance(line[i].inner, line[i].outer) / 2) / sine;
        openings.push({ s: stations[i - 1] + t * length, half, driveway: true });
      }
    }
  }
  const ramp = 1.5;
  const heights = (s: number) => kerb * Math.max(0, Math.min(1, ...openings.map(o => (Math.abs(s - o.s) - o.half) / ramp)));
  const breaks = openings.flatMap(o => [o.s - o.half - ramp, o.s - o.half, o.s + o.half, o.s + o.half + ramp]);
  for (let i = 1; i < line.length; i++) {
    const s0 = stations[i - 1], s1 = stations[i];
    const paving = pavingAlong(finish === "daniel" ? "brick" : finish === "stone" || finish === "gateVerge" ? "slab" : "concrete", centers[i - 1], centers[i]);
    const guide = finish === "greenGuide" || finish === "gateBrick"
      ? pavingAlong("tactileBars", centers[i - 1], centers[i]) : undefined;
    // Red outer pavers return above the second crossing, alongside
    // the green guide walk (1212020191); the gym grove has a soil edge.
    const upperBrick = finish === "greenGuide" && centers[i-1].z > 210 && centers[i-1].z < 256;
    const border = finish === "gateBrick" || upperBrick ? pavingAlong("brick", centers[i - 1], centers[i]) : undefined;
    const sections = [s0, ...breaks.filter(s => s > s0 && s < s1), s1];
    // Each pair also bounds the interpolation error on uneven terrain.
    if (finish !== "gateMedian") {
      for (let seam = Math.ceil(s0 / 1.5) * 1.5; seam < s1; seam += 1.5) if (seam > s0) sections.push(seam);
    }
    sections.sort((a, b) => a - b);
    const section = (s: number): Section => {
      const t = (s - s0) / (s1 - s0);
      return { inner: mix(line[i - 1].inner, line[i].inner, t), outer: mix(line[i - 1].outer, line[i].outer, t) };
    };
    for (let j = 1; j < sections.length; j++) {
      const lo = sections[j - 1], hi = sections[j];
      if (hi - lo < 0.0001 || openings.some(o => o.driveway && Math.abs((lo + hi) / 2 - o.s) < o.half)) continue;
      const a = section(lo), b = section(hi);
      const corners = [a.inner, a.outer, b.inner, b.outer];
      panels.push({ a, b, h0: heights(lo), h1: heights(hi), finish, paving, guide, border,
        joint: Math.abs(lo / 1.5 - Math.round(lo / 1.5)) < 0.001,
        minX: Math.min(...corners.map(p => p.x)), maxX: Math.max(...corners.map(p => p.x)),
        minZ: Math.min(...corners.map(p => p.z)), maxZ: Math.max(...corners.map(p => p.z)) });
    }
  }
}

const avenue = way(1485896230), gateLane = way(1485896224), sharedWestPath = way(1524803658);
const branchWays = [968368444, 968368454, 968368461, 968368455];
// The two sidewalks are visible in the university's avenue photo and the June 2026
// roadviews. The two one-way gate lanes become one two-way road at the south end.
const eastern = offsetSections(avenue.points, avenue.width / 2, avenue.width / 2 + 2.72);
const western = offsetSections(avenue.points, -avenue.width / 2, -avenue.width / 2 - 2.72);
const gateEast = offsetSections(gateLane.points, gateLane.width / 2, gateLane.width / 2 + 2.72);
const gateWest = offsetSections(sharedWestPath.points, sharedWestPath.width / 2, -sharedWestPath.width / 2);
// Share the section at the merge; building two disconnected ribbons here leaves a wedge.
const last = gateEast.length - 1;
gateEast[last] = eastern[0];
addWalk(gateEast, "gateBrick", { continuous: "end" });
addWalk(eastern, "greenGuide", { driveways: branchWays, continuous: "start" });
// 1212021831 and 1822: a grass verge separates the slab walk from the
// exit lane until the west gate pier. Keep the mapped 2 m walk beside it.
const exitWalk = (metres: number, verge: number) => {
  const t = metres / distance(mid(gateWest[0]), mid(gateWest[1]));
  const inner = mix(gateWest[0].inner, gateWest[1].inner, t);
  return { inner: { x: inner.x + verge, z: inner.z }, outer: mix(gateWest[0].outer, gateWest[1].outer, t) };
};
const pier = exitWalk(45, 2);
addWalk([exitWalk(0, 2), pier], "gateVerge", { continuous: "end" });
addWalk([pier, exitWalk(48, 0), ...gateWest.slice(1), ...western], "pine", { driveways: branchWays, continuous: "start" });

// 1212020085, 0074. The grass divider starts beyond the last black
// bollard and bends with the incoming lane, ending before the crossing.
const divider = [
  { x: -4, z: -9.3 }, { x: -3.95, z: -14.6 }, { x: -3.15, z: -19.6 },
  { x: -1.45, z: -24.5 }, { x: 1.35, z: -28.8 }, { x: 4.45, z: -32.4 },
];
addWalk(offsetSections(divider, 0.56, -0.56), "gateMedian");
const dividerLines = offsetSections(divider, 0.81, -0.81);

// Mapped external footway leading to crossing 1485896225.
const outerWalk = way(1485896233);
addWalk(offsetSections(outerWalk.points, outerWalk.width / 2, -outerWalk.width / 2), "stone");

// Two roadside landings opposite one another on the library zebra crossing.
// Limit the reconstruction to the frontage resolved in the VR and drone photo.
const zebra = way(1483392086).points;
for (const [roadId, endpoint] of [[1483392076, zebra[zebra.length - 1]], [1483392082, zebra[0]]] as const) {
  const road = way(roadId), i = road.points.findIndex(p => distance(p, endpoint) < 4.5);
  const center = road.points[i];
  const toward = (p: WorldPoint, length: number) => mix(center, p, Math.min(1, length / distance(center, p)));
  addWalk(offsetSections([toward(road.points[i - 1], 20), center, toward(road.points[i + 1], 20)],
    road.width / 2, road.width / 2 + 2.4), "stone", { levelAccess: endpoint });
}

// The surveyed entrance has its own platform and ramp. Keep the outer walk
// past that platform along the rest of the building.
const scienceFrontage = [{ x: 92.8, z: 466.8 }, { x: 99, z: 471 }, { x: 118, z: 484 }];
addWalk(offsetSections(scienceFrontage, 1.25, -1.25), "stone", { levelAccess: { x: 92.8, z: 466.8 } });

// June 2026 Kakao 1212020864/1212020868: granite kerb, narrow road gutter
// and a rectangular-paver ribbon opposite the Science 3 forecourt.
const danielLane = way(968368469), danielCurb = danielLane.width / 2 + 0.28;
const danielFrontage = [{ x: 81.86, z: 428.65 }, ...danielLane.points.slice(7, 9), { x: 56.49, z: 466.81 }];
addWalk(offsetSections(danielFrontage, -danielCurb, -danielCurb - 2.15), "daniel");

// Barycentric weights on the same diagonal used for the upper surface.
function triangleHeight(x: number, z: number, a: WorldPoint, b: WorldPoint, c: WorldPoint, ha: number, hb: number, hc: number) {
  const dx = b.x - a.x, dz = b.z - a.z, ux = c.x - a.x, uz = c.z - a.z;
  const det = dx * uz - dz * ux, u = ((x - a.x) * uz - (z - a.z) * ux) / det;
  const v = (dx * (z - a.z) - dz * (x - a.x)) / det;
  if (u < -1e-7 || v < -1e-7 || u + v > 1.0000001) return 0;
  return ha + u * (hb - ha) + v * (hc - ha);
}

export function sidewalkHeight(x: number, z: number) {
  let height = 0;
  for (const p of panels) {
    if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
    height = Math.max(height, triangleHeight(x, z, p.a.inner, p.b.inner, p.b.outer, p.h0, p.h1, p.h1),
      triangleHeight(x, z, p.a.inner, p.b.outer, p.a.outer, p.h0, p.h1, p.h0));
  }
  return height;
}

export function drawSidewalks(mesh: WorldMesh) {
  mesh.batch("ground");
  const stripe = (a: WorldPoint, b: WorldPoint) =>
    drawParkingLine(mesh, [a.x,a.z], [b.x,b.z], 0.052, 0xe9b642, 0.14);
  for (const [i, s] of dividerLines.entries()) {
    if (i === 0 || i === dividerLines.length - 1) stripe(s.inner, s.outer);
    if (i > 0) {
      stripe(dividerLines[i-1].inner, s.inner);
      stripe(dividerLines[i-1].outer, s.outer);
    }
  }
  // Side faces, paving and the tactile band meet at shared edges. Emitting each
  // in one pass keeps adjoining panels together in the renderer's draw ranges.
  for (const part of ["kerb", "surface", "guide", "border", "verge"] as const) for (const p of panels) {
    if (part === "guide" && !p.guide) continue;
    if (part === "border" && !p.border) continue;
    if (part === "verge" && p.finish !== "gateVerge") continue;
    mesh.batch("solid", p.a.inner);
    const datum = terrainHeight(p.a.inner.x, p.a.inner.z);
    function vertex(section: Section, across: number, height: number): Vertex {
      const pt = mix(section.inner, section.outer, across);
      return [pt.x, terrainHeight(pt.x, pt.z) - datum + asphaltY + height, pt.z];
    }
    const strip = (lo: number, hi: number, color: number) => {
      const a = vertex(p.a, lo, p.h0), b = vertex(p.b, lo, p.h1);
      const c = vertex(p.b, hi, p.h1), d = vertex(p.a, hi, p.h0);
      if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0) mesh.quad(a, b, c, d, color);
      else mesh.quad(c, b, a, d, color);
    };
    const green = p.finish === "pine" ? 0x596d62 : 0x68887a;
    const verge = p.finish === "gateVerge";
    const lip = verge ? 0.042 : 0.083;
    const paving = p.finish === "stone" || verge ? 0xc9bdad : p.finish === "daniel" ? 0xb3bdc1 : green;
    if (part === "verge") {
      mesh.withFinish("lawn", () => strip(lip, 0.5, 0x91a65c));
      continue;
    }
    if (part === "surface") {
      if (p.finish === "gateMedian") {
        mesh.withFinish("lawn", () => strip(lip, 1 - lip, 0x91a65c));
        continue;
      }
      mesh.withPaving(p.paving, () => {
        if (p.guide) {
          strip(0.083, 0.49, paving);
          strip(0.59, p.border ? 0.76 : 1, paving);
        } else if (p.finish === "daniel") {
          strip(0.083, 0.40, paving);
          strip(0.40, 0.58, 0xd4b994);
          strip(0.58, 1, paving);
        } else strip(verge ? 0.5 : lip, 1, paving);
      });
      continue;
    }
    if (part === "guide") {
      if (p.guide) mesh.withPaving(p.guide, () => strip(0.49, 0.59, 0xd9b351));
      continue;
    }
    if (part === "border") {
      // February 2026: red pavers run outside the gate's green footway.
      if (p.border) mesh.withPaving(p.border, () => strip(0.76, 1, 0xab7f6f));
      continue;
    }
    const low = vertex(p.a, 0, -0.026), nextLow = vertex(p.b, 0, -0.026);
    mesh.quad(low, vertex(p.a, 0, p.h0), vertex(p.b, 0, p.h1), nextLow, 0x97988d);
    mesh.quad(vertex(p.a, 1, -0.1), vertex(p.b, 1, -0.1), vertex(p.b, 1, p.h1), vertex(p.a, 1, p.h0), 0x918e83);
    strip(0, lip, 0xd2cfc3);
    if (p.finish === "gateMedian") strip(1 - lip, 1, 0xd2cfc3);
    if (p.finish === "daniel") {
      mesh.quad(vertex(p.a, 0, 0.006), vertex(p.b, 0, 0.006),
        vertex(p.b, -0.14, 0.006), vertex(p.a, -0.14, 0.006), 0xb1a695);
    }
    if (p.joint) {
      // Cap and face joints read as individual granite blocks at eye level.
      const width = Math.min(0.2, 0.021 / distance(p.a.inner, p.b.inner));
      const seam: Section = { inner: mix(p.a.inner, p.b.inner, width), outer: mix(p.a.outer, p.b.outer, width) };
      const h = p.h0 + (p.h1 - p.h0) * width + 0.001;
      mesh.quad(vertex(p.a, 0, p.h0 + 0.001), vertex(seam, 0, h), vertex(seam, lip, h), vertex(p.a, lip, p.h0 + 0.001), 0x8d8a80);
    }
  }
}
