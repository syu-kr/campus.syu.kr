import type { WorldPoint } from "./campusWorld";
import { cornerWalk } from "./educationEntrances";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { drawScienceThreePlanter, scienceThreePlanter } from "./scienceThreePlanter";
import { drawScienceThreeParking, scienceThreeBend, scienceThreeCrossing, scienceThreeParkingFootprints, scienceThreeParkingHeight } from "./scienceThreeParking";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";
import type { WorldLabel } from "./worldLabels";

// VWorld dt_d010 and dt_d162 return this 1,587.33 m² outline at both campus pins.
// The matching registry height is 19.89 m, with four floors over one basement.
// SYU VR 33 and June 2026 Kakao 1212020868 place the open porch under its roof.
const [northWest, northEast, far, corner, nearWall, ...returns] = [
  [62.65, 474.17], [125.66, 517.16], [137.66, 499.43], [74.11, 458.17],
  [69.23, 464.51], [66.98, 463.0], [62.15, 469.41], [64.74, 471.42],
].map(([x, z]) => ({ x, z }));
export const scienceThreeBuilding = {
  id: 382309978, height: 19.89,
  points: [northWest, northEast, far, corner, nearWall, ...returns],
};
const yaw = Math.atan2(far.x - corner.x, far.z - corner.z);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const at = frame(corner.x, corner.z, yaw);
const length = Math.hypot(far.x - corner.x, far.z - corner.z);
const frontWidth = Math.hypot(nearWall.x - corner.x, nearWall.z - corner.z);
const porchLeft = -4.68, doorWall = 8.85, doorU = -2.41;
const apronY = 0.145, terraceY = 0.519, treadCount = 3, tread = 0.38;
const rise = (terraceY - apronY) / treadCount;
const stepsFront = 4.35, stepsBack = stepsFront + treadCount * tread;
const rampLeft = 10.18, rampRight = 12.62, rampFoot = -1.10;

// The building and the straight section of R23 have different bearings.
// Intersect each frontage section with the kerb 3.08 m from the lane axis
// (2.80 asphalt + 0.28 gutter). Use the same cut for walking and rendering.
function kerbLine({ x, z, yaw: bearing }: WorldPoint & { yaw: number }) {
  const offset = (corner.x - x) * Math.cos(bearing) - (corner.z - z) * Math.sin(bearing);
  const across = Math.sin(yaw - bearing);
  return { v: (3.08 - offset) / across, slope: -Math.cos(yaw - bearing) / across };
}
const straight = kerbLine(scienceThreeCrossing), bend = kerbLine(scienceThreeBend);
const turnU = (straight.v - bend.v) / (bend.slope - straight.slope);
const kerbAt = (u: number) => Math.min(straight.v + u * straight.slope, bend.v + u * bend.slope);
// Stop before the parking mouth and the northern junction. The pale stripe
// continues beyond the planter and the accessible ramp (1212020864, 1212020876).
const walkLeft = -17.6, walkRight = 20, walkWidth = 2.25;
const frontage = [[walkLeft, turnU], [turnU, walkRight]];
const apronFront = Math.min(kerbAt(porchLeft), kerbAt(rampRight));

// Two June 2026 Kakao angles (1212020868, 1212020859) and SYU VR 33
// show the higher stairs past the entrance. Run, risers and landing depth are photo fits.
const upperLeft = 5.80, upperRight = 10.95, upperFoot = 24.65;
const upperCount = 12, upperRise = 0.142, upperTread = 0.27;
const upperMid = upperFoot + upperCount * upperTread, upperRestart = upperMid + 0.74;
const upperHead = upperRestart + upperCount * upperTread, upperEnd = upperHead + 2.35;
const upperMidY = terraceY + upperCount * upperRise, upperY = upperMidY + upperCount * upperRise;
// VR 33 and 1212020868 show matching slab ends on the two sides of
// the stair, with an inset window below the one against the building.
const upperReturns = [[0, upperLeft - 0.10], [upperRight + 0.10, upperRight + 4.46]];
const upperWall = upperHead + 0.76;

function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

// 1212020876 / 0880: the striped brick walk crosses the side opening.
// Join the two actual end sections, including the change in kerb width.
const startEdge = [0, walkWidth].map(depth => point(walkLeft, kerbAt(walkLeft) + depth));
const endEdge = cornerWalk[cornerWalk.length - 1];
const join = [...startEdge, endEdge[1], endEdge[0]];
const joinY = 0.13;
const station = ({ x, z }: WorldPoint) => -0.6 * x + 0.8 * z;
const startStation = Math.max(...startEdge.map(station)), endStation = station(endEdge[0]);
function vergeY(p: WorldPoint) {
  const progress = Math.max(0, Math.min(1, (station(p) - startStation) / (endStation - startStation)));
  return apronY + (joinY - apronY) * progress;
}
function drawVerge(mesh: WorldMesh) {
  const vertex = (t: number, w: number, base = false): Vertex => {
    const [a, b] = [startEdge, endEdge].map(([l, r]) => ({
      x: l.x + w * (r.x - l.x), z: l.z + w * (r.z - l.z),
    }));
    const p = { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) };
    return [p.x, base ? 0 : vergeY(p), p.z];
  };
  mesh.batch("ground", startEdge[0]);
  const band = (t: number, s: number, l: number, r: number, color: number) =>
    mesh.quad(vertex(t, l), vertex(s, l), vertex(s, r), vertex(t, r), color);
  mesh.withPaving(pavingAlong("brick", startEdge[0], endEdge[0]), () => {
    for (let i = 0; i < 13; i++) {
      const color = [0xb57558, 0x9c996c, 0xb78765, 0xa86854][i % 4];
      band(i / 13, (i + 1) / 13, 0.08, 1.24 / walkWidth, color);
      band(i / 13, (i + 1) / 13, 1.36 / walkWidth, 1, color);
    }
  });
  band(0, 1, 1.24 / walkWidth, 1.36 / walkWidth, 0xf3ecdb);
  band(0, 1, 0, 0.08, 0xced2ce);
  const gutter = (t: number, w: number): Vertex => {
    const [x, , z] = vertex(t, w);
    return [x, 0.029, z];
  };
  mesh.quad(gutter(0, -0.14), gutter(1, -0.14), gutter(1, 0), gutter(0, 0), 0xb1a695);
  for (const w of [0, 1]) mesh.quad(vertex(0, w, true), vertex(0, w), vertex(1, w), vertex(1, w, true), 0x909697);
}

const roadView = { x: 69.23, z: 447.63 };
const start = { ...roadView, yaw: 46 * Math.PI / 180, pitch: 0.03 };
const door = point(doorU, doorWall - 0.45);
const thresholdConnection = [point(2.65, 8.05), point(doorU, 8.05), door];
export const scienceThreeEntrance = {
  start, door, approach: [start, point(2.65, 2.85), point(2.65, 6.15), ...thresholdConnection],
};
const rampCenter = (rampLeft + rampRight) / 2;
export const scienceThreeRampApproach = [start, point(rampCenter, -1.7), point(rampCenter, rampFoot),
  point(rampCenter, stepsBack + 0.03), point(rampCenter, 8.05), ...thresholdConnection];

const upperCenter = (upperLeft + upperRight) / 2;
const upperStart = { ...point(upperCenter, 0.65), yaw, pitch: 0.02 };
const upperStop = point(upperCenter, upperEnd - 0.95);
export const scienceThreeUpperStair = {
  start: upperStart,
  stop: upperStop,
  approach: [upperStart, point(upperCenter, stepsBack + 0.3), point(upperCenter, upperFoot - 0.2),
    point(upperCenter, (upperMid + upperRestart) / 2), upperStop],
};

// The GIS outline traces the slab above the open porch. The glass and brick
// walls remain solid at ground level. The space under that slab is traversable.
export const scienceThreeBuildingFootprint = { points: [northWest, northEast, far,
  point(0, doorWall), point(porchLeft, doorWall), point(porchLeft, 0), nearWall, ...returns] };

type Strip = { l: number; r: number; f: number; b: number; low: number; high: number };
const apron = { l: porchLeft, r: rampLeft, f: apronFront, b: stepsFront, low: apronY, high: apronY };
const ramp = { l: rampLeft, r: rampRight, f: rampFoot, b: stepsBack, low: apronY, high: terraceY };
const rampLanding = { ...ramp, f: apronFront, b: rampFoot, high: apronY };
const steps: Strip[] = Array.from({ length: treadCount }, (_, i) => {
  const y = apronY + (i + 1) * rise;
  return { l: porchLeft, r: rampLeft, f: stepsFront + i * tread, b: stepsFront + (i + 1) * tread, low: y, high: y };
});
const terraces: Strip[] = [
  { l: porchLeft, r: rampRight, f: stepsBack, b: doorWall, low: terraceY, high: terraceY },
  { l: 0, r: rampRight, f: doorWall, b: 25.8, low: terraceY, high: terraceY },
];
const surfaces = [...terraces, ...steps, ramp, rampLanding, apron];
const upperFlights = [
  { f: upperFoot, b: upperMid, low: terraceY, high: upperMidY },
  { f: upperRestart, b: upperHead, low: upperMidY, high: upperY },
];
const upperSteps = upperFlights.flatMap(({ f, low }) => Array.from({ length: upperCount }, (_, i) => {
  const y = low + (i + 1) * upperRise;
  return { l: upperLeft, r: upperRight, f: f + i * upperTread, b: f + (i + 1) * upperTread, low: y, high: y };
}));
const upperLandings = [
  { l: upperLeft, r: upperRight, f: upperMid, b: upperRestart, low: upperMidY, high: upperMidY },
  { l: upperLeft, r: upperRight, f: upperHead, b: upperEnd, low: upperY, high: upperY },
];
const upperSurfaces = [...upperLandings, ...upperSteps];
const heightIn = (v: number, { f, b, low, high }: Strip) => low + (high - low) * (v - f) / (b - f);

export function scienceThreeEntranceHeight(x: number, z: number) {
  if (x > 84 && z < 435) return scienceThreeParkingHeight(x, z);
  if (x >= 52 && x <= 61 && z >= 469 && z <= 480 && insideRing(x, z, join)) return vergeY({ x, z });
  const dx = x - corner.x, dz = z - corner.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  const tolerance = 1e-8;
  if (u >= walkLeft && u <= walkRight && (u < porchLeft || u > rampRight)) {
    const depth = v - kerbAt(u);
    if (depth >= -tolerance && depth <= walkWidth + tolerance) return apronY;
  }
  if (u >= upperLeft && u <= upperRight && v >= upperFoot && v <= upperEnd) {
    const surface = upperSurfaces.find(({ f, b }) => v >= f - tolerance && v <= b + tolerance);
    return surface?.low;
  }
  for (const strip of surfaces) {
    const { l, r, f, b } = strip;
    if (u >= l - tolerance && u <= r + tolerance && v >= f - tolerance && v <= b + tolerance) {
      if ((strip === apron || strip === rampLanding) && v < kerbAt(u) - tolerance) return;
      return heightIn(v, strip);
    }
  }
}

const columns = [
  { u: 0.02, v: 6.82, radius: 0.56, height: 7.15 },
  { u: 0.53, v: 12.05, radius: 0.39, height: 3.42 },
  { u: 0.53, v: 16.93, radius: 0.39, height: 3.42 },
];
const rails = [
  { u: rampLeft, f: rampFoot + 0.38, b: stepsBack - 0.52 },
  { u: rampRight, f: rampFoot + 0.20, b: stepsBack },
  { u: rampRight, f: stepsBack, b: 23.85 },
];
function barrier(l: number, r: number, f: number, b: number) {
  return { points: [point(l, f), point(l, b), point(r, b), point(r, f)] };
}

export const scienceThreeEntranceFootprints = [
  scienceThreePlanter,
  ...columns.map(({ u, v, radius }) => ({ points: Array.from({ length: 8 }, (_, i) =>
    point(u + radius * Math.cos(i * Math.PI / 4), v + radius * Math.sin(i * Math.PI / 4))) })),
  ...rails.map(({ u, f, b }) => barrier(u - 0.055, u + 0.055, f, b)),
  ...[upperLeft, upperRight].map(u => barrier(u - 0.055, u + 0.055, upperFoot, upperEnd)),
  ...upperReturns.map(([l, r]) => barrier(l, r, upperWall, upperEnd)),
  ...scienceThreeParkingFootprints,
];

export const scienceThreeEntranceLabels: WorldLabel[] = [{
  text: "제3과학관", center: at(-2.12, 4.04, 6.22), right: [cos, -sin], width: 1.79, height: 0.29, color: "#594d43",
}];

function frontPanel(mesh: WorldMesh, l: number, r: number, low: number, high: number, v: number, color: number) {
  mesh.quad(at(l, low, v), at(l, high, v), at(r, high, v), at(r, low, v), color);
}

function sidePanel(mesh: WorldMesh, f: number, b: number, low: number, high: number, u: number, color: number) {
  mesh.quad(at(u, low, f), at(u, high, f), at(u, high, b), at(u, low, b), color);
}

export function drawScienceThreePorticoWall(mesh: WorldMesh, a: WorldPoint, b: WorldPoint) {
  // The projecting stair volume ends in plain brick (1212020872). Its
  // vertical window beside the portico is on the next wall.
  const west = [nearWall, ...returns, northWest];
  if (west.includes(a) && west.includes(b)) {
    const width = Math.hypot(b.x - a.x, b.z - a.z);
    const wall = frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
    const strip = (y: number, top: number, depth: number, color: number) =>
      mesh.quad(wall(0, y, depth), wall(0, top, depth), wall(width, top, depth), wall(width, y, depth), color);
    strip(0, scienceThreeBuilding.height, 0, 0xa2604e);
    for (const y of [4.4, 8.8, 13.2, 17.6]) {
      strip(y, y + 0.076, -0.036, 0x713f33);
      strip(y + 0.076, y + 0.23, -0.036, 0xb6775f);
    }
    return true;
  }
  const other = Math.hypot(a.x - corner.x, a.z - corner.z) < 0.02 ? b :
    Math.hypot(b.x - corner.x, b.z - corner.z) < 0.02 ? a : undefined;
  if (!other) return false;
  const brick = 0x9d7466, majorGlass = 0x507b80, pale = 0xcfcbc0;
  const roof = scienceThreeBuilding.height;
  if (Math.hypot(other.x - nearWall.x, other.z - nearWall.z) < 0.02) {
    // The surveyed stair return sits just forward of the portico plane.
    // Close its offset so the alley is not visible through the brick corner.
    mesh.quad([nearWall.x, 0, nearWall.z], [nearWall.x, roof, nearWall.z],
      at(-frontWidth, roof, 0), at(-frontWidth, 0, 0), brick);
    frontPanel(mesh, -frontWidth, porchLeft, 0, roof, 0, brick);
    frontPanel(mesh, porchLeft, 0, 7.03, roof, 0, brick);
    // SYU VR 33 and 1212020859/0868. The vertical bank turns the corner
    // above the porch. It is separate from the tall stair-core window.
    for (let i = 0; i < 3; i++) {
      const left = porchLeft + 0.29 + i * 1.51;
      frontPanel(mesh, left, left + 0.91, 7.56, roof - 3.95, -0.044, majorGlass);
      frontPanel(mesh, left - 0.09, left, 7.56, roof - 3.95, -0.07, 0x724638);
      for (const y of [9.28, 11.71, 14.22]) frontPanel(mesh, left, left + 0.91, y, y + 0.085, -0.06, pale);
    }
    frontPanel(mesh, porchLeft, 0, 7.03, 7.56, -0.055, pale);
    frontPanel(mesh, -6.55, -4.99, 0.84, roof - 0.78, -0.026, majorGlass);
    frontPanel(mesh, -5.82, -5.74, 0.84, roof - 0.78, -0.035, 0xafbfb8);
    for (let y = 1.66; y < roof - 0.8; y += 1.73) frontPanel(mesh, -6.55, -4.99, y, y + 0.08, -0.032, 0xb0b4aa);
    frontPanel(mesh, -frontWidth, 0, roof - 0.36, roof, -0.045, pale);
    return true;
  }
  if (Math.hypot(other.x - far.x, other.z - far.z) < 0.02) {
    sidePanel(mesh, 0, length, 7.03, roof, 0, brick);
    sidePanel(mesh, doorWall, length, 0, 7.03, 0, brick);
    // 1212020855/0859: a horizontal bank of grouped windows above the
    // vertical bays. Retain the surveyed height and the red parapet.
    const sill = roof - 3.63, head = roof - 0.96;
    sidePanel(mesh, 0, length, sill - 0.32, head + 0.11, 0.04, 0xe2e1d4);
    sidePanel(mesh, 0, length, head + 0.11, roof, 0.09, 0xa96750);
    sidePanel(mesh, 0, length, roof - 0.12, roof, 0.13, pale);
    for (let v = 0.35; v < length - 1; v += 4.84) {
      const end = Math.min(v + 4.21, length - 0.36);
      sidePanel(mesh, v, end, sill, head, 0.068, 0x41646c);
      sidePanel(mesh, v, end, sill + 1.04, sill + 1.14, 0.08, 0xa8b8b4);
      for (let t = v + 1.06; t < end - 0.1; t += 1.06) {
        sidePanel(mesh, t, t + 0.07, sill, head, 0.09, 0xa8b8b4);
      }
    }
    sidePanel(mesh, 0, length, 7.03, 7.56, 0.055, pale);
    for (let v = 0.68; v + 1.4 < length; v += 2.42) {
      sidePanel(mesh, v, v + 1.40, 7.56, sill - 0.32, 0.025, majorGlass);
      for (const y of [9.28, 11.71, 14.22]) sidePanel(mesh, v, v + 1.4, y, y + 0.085, 0.034, pale);
      sidePanel(mesh, v - 0.09, v, 7.56, sill - 0.32, 0.051, 0x724638);
      sidePanel(mesh, v + 1.4, v + 1.55, 7.56, sill - 0.32, 0.051, 0xbd8066);
    }
    sidePanel(mesh, doorWall, upperFoot, 3.42, 7.03, 0.10, 0xe6e4da);
    for (let v = doorWall + 0.55; v < length - 1.4; v += 4.6) {
      const depth = v < upperFoot ? 0.13 : 0.022;
      sidePanel(mesh, v, v + 2.70, 4.65, 6.39, depth, majorGlass);
      for (const t of [v + 0.86, v + 1.77]) sidePanel(mesh, t, t + 0.075, 4.65, 6.39, depth + 0.02, pale);
    }
    return true;
  }
  return false;
}

export function drawScienceThreeEntrance(mesh: WorldMesh) {
  drawScienceThreeParking(mesh);
  drawScienceThreePlanter(mesh);
  drawVerge(mesh);
  const stone = 0xd2cfc4, metal = 0xbabfba;
  const brickFinish = pavingAlong("brick", corner, point(0, 1));
  const slabFinish = pavingAlong("slab", corner, point(0, 1));
  mesh.batch("solid", corner);
  function surface({ l, r, f, b, low, high }: Strip, color: number) {
    mesh.quad(at(l, low, f), at(l, high, b), at(r, high, b), at(r, low, f), color);
  }
  // Kakao 1212020864 and 1212020868, June 2026. A pale line runs
  // parallel to the kerb across the red/olive bands on both landings.
  function edge(l: number, r: number, from: number, to: number, color: number, y = apronY) {
    mesh.quad(at(l, y, kerbAt(l) + from), at(l, y, kerbAt(l) + to),
      at(r, y, kerbAt(r) + to), at(r, y, kerbAt(r) + from), color);
  }
  mesh.withPaving(brickFinish, () => {
    const bands = [0xb67f66, 0xb68f73, 0xa59875, 0xbc8870];
    for (const strip of [apron, rampLanding, { l: walkLeft, r: porchLeft, b: null },
      { l: rampRight, r: turnU, b: null }, { l: turnU, r: walkRight, b: null }]) {
      const count = Math.ceil((strip.r - strip.l) / 0.83);
      for (let i = 0; i < count; i++) {
        const l = strip.l + i * 0.83, r = Math.min(strip.r, l + 0.83);
        const color = bands[i % bands.length];
        edge(l, r, 0.19, 1.24, color);
        mesh.quad(at(l, apronY, kerbAt(l) + 1.36), at(l, apronY, strip.b ?? kerbAt(l) + walkWidth),
          at(r, apronY, strip.b ?? kerbAt(r) + walkWidth), at(r, apronY, kerbAt(r) + 1.36), color);
      }
    }
  });
  for (const [l, r] of frontage) {
    edge(l, r, 1.24, 1.36, 0xf3ecdb);
    edge(l, r, -0.30, 0, 0xb1a695, 0.029);
    mesh.quad(at(l, 0.023, kerbAt(l)), at(l, apronY, kerbAt(l)),
      at(r, apronY, kerbAt(r)), at(r, 0.023, kerbAt(r)), 0x909697);
  }
  for (const [l, r] of [[walkLeft, porchLeft], [rampRight, turnU], [turnU, walkRight]]) {
    mesh.quad(at(l, 0, kerbAt(l) + walkWidth), at(l, apronY, kerbAt(l) + walkWidth),
      at(r, apronY, kerbAt(r) + walkWidth), at(r, 0, kerbAt(r) + walkWidth), 0x909697);
  }
  mesh.withPaving(slabFinish, () => {
    for (const [l, r] of frontage) edge(l, r, 0, 0.19, 0xced2ce);
    for (const strip of [ramp, ...terraces, ...steps, ...upperSurfaces]) surface(strip, stone);
  });
  for (const step of steps) {
    frontPanel(mesh, step.l, step.r, step.low - rise, step.low, step.f, 0x8e918c);
  }
  for (const step of upperSteps) {
    frontPanel(mesh, step.l, step.r, step.low - upperRise, step.low, step.f, 0x898a87);
    mesh.quad(at(step.l, step.low + 0.006, step.f), at(step.l, step.low + 0.006, step.f + 0.04),
      at(step.r, step.low + 0.006, step.f + 0.04), at(step.r, step.low + 0.006, step.f), 0xb6b6ad);
  }
  // These returns border the existing landing. No additional through path
  // or entrance is inferred from the recessed glazing.
  for (const [l, r] of upperReturns) {
    const fascia = upperY + 0.55;
    mesh.box(at, (l + r) / 2, 0, (upperWall + upperEnd) / 2, r - l, upperY, upperEnd - upperWall, 0x918b80);
    mesh.box(at, (l + r) / 2, upperY - 0.45, (upperHead + upperEnd) / 2, r - l, 1, upperEnd - upperHead, 0xd9dbd8);
    for (let u = l + 0.96; u < r; u += 0.96)
      frontPanel(mesh, u, u + 0.022, upperY - 0.45, fascia, upperHead - 0.012, 0x9b9e9d);
    frontPanel(mesh, l, r, fascia - 0.13, fascia - 0.10, upperHead - 0.012, 0x969993);
  }
  for (let i = 0; i < 4; i++) {
    const l = 1.65 + i * 0.62;
    frontPanel(mesh, l, l + 0.54, 1.54, 2.55, upperWall - 0.025, 0x344546);
    frontPanel(mesh, l, l + 0.54, 1.83, 1.9, upperWall - 0.034, 0xd8d5c9);
  }
  for (const u of [upperLeft, upperRight]) {
    const lamp = u === upperLeft ? u - 0.46 : u + 0.46;
    mesh.column(at(u, terraceY, upperFoot), at(u, terraceY + 2.87, upperFoot), 0.078, 0.057, 0x4b4941, 5, false);
    mesh.column(at(u, terraceY + 2.8, upperFoot), at(lamp, terraceY + 2.8, upperFoot), 0.03, 0.03, 0x4b4941, 4, false);
    mesh.column(at(lamp, terraceY + 2.52, upperFoot), at(lamp, terraceY + 2.78, upperFoot), 0.117, 0.17, 0xf2ebdb, 6);
    for (const { f, b, low, high } of [...upperFlights, ...upperLandings]) {
      mesh.quad(at(u, terraceY, f), at(u, low, f), at(u, high, b), at(u, terraceY, b), stone);
      for (const h of [0.36, 0.84]) {
        mesh.quad(at(u, low + h, f), at(u, high + h, b), at(u, high + h + 0.04, b), at(u, low + h + 0.04, f), metal);
      }
      for (const t of [0, 0.48]) {
        const v = f + (b - f) * t, y = low + (high - low) * t;
        mesh.quad(at(u, y, v), at(u, y + 0.88, v), at(u, y + 0.88, v + 0.045), at(u, y, v + 0.045), metal);
      }
    }
  }
  for (const [f, y] of [[stepsFront - 0.37, apronY], [stepsBack + 0.39, terraceY]]) {
    mesh.withPaving(pavingAlong("tactileDots", point(0, f), point(1, f)), () =>
      surface({ l: apron.l + 0.16, r: rampLeft - 0.35, f, b: f + 0.30,
        low: y + 0.005, high: y + 0.005 }, 0xe9c24c));
  }
  for (const { u, f, b } of rails) {
    for (let i = 0, count = Math.ceil((b - f) / 2.1); i <= count; i++) {
      const v = f + (b - f) * i / count, y = heightIn(Math.min(v, stepsBack), ramp);
      frontPanel(mesh, u - 0.031, u + 0.031, y, y + 0.79, v, metal);
    }
    const nearY = heightIn(Math.min(f, stepsBack), ramp), farY = heightIn(Math.min(b, stepsBack), ramp);
    for (const h of [0.34, 0.76]) {
      mesh.quad(at(u, nearY + h, f), at(u, farY + h, b), at(u, farY + h + 0.044, b), at(u, nearY + h + 0.044, f), metal);
    }
  }
  mesh.quad(at(rampRight, 0, rampFoot), at(rampRight, apronY, rampFoot),
    at(rampRight, terraceY, stepsBack), at(rampRight, 0, stepsBack), 0xa6a19a);
  sidePanel(mesh, stepsBack, 25.8, 0, terraceY, rampRight, 0xa6a19a);

  // Stone ceiling and supports under the cantilever. The wall behind the
  // nearest column carries the sliding glass main entrance.
  mesh.box(at, porchLeft / 2, 7.03, 4.48, -porchLeft + 0.55, 0.37, 8.97, stone);
  // 1212020868. The deep stone beam shades a recessed soffit.
  // The panels and inset light spacing are fitted to the column diameter.
  function ceiling(l: number, r: number, f: number, b: number, y: number, color: number) {
    mesh.quad(at(l, y, f), at(r, y, f), at(r, y, b), at(l, y, b), color);
  }
  ceiling(porchLeft, 0.24, 0, doorWall, 7.02, 0x666966);
  for (let i = 0; i < 9; i++) {
    const u = porchLeft + 0.48 + i * 0.49;
    ceiling(u, u + 0.022, 0, doorWall, 7.006, 0x434947);
  }
  for (const u of [-3.43, -1.47]) {
    for (let v = 0.84; v < doorWall; v += 1.66) {
      ceiling(u - 0.12, u + 0.12, v - 0.12, v + 0.12, 6.997, 0x343934);
      ceiling(u - 0.085, u + 0.085, v - 0.085, v + 0.085, 6.987, 0xe4e1d4);
    }
  }
  // 1212020868: the name is on the return of the stone beam. Continue it
  // to the brick pier and the recessed horizontal windows above the doors.
  mesh.box(at, -2.03, 3.42, 7.55, 5.30, 1.17, 2.60, 0xe9e7de);
  mesh.quad(at(porchLeft, 3.42, 6.25), at(0.62, 3.42, 6.25), at(0.62, 3.42, doorWall), at(porchLeft, 3.42, doorWall), stone);
  mesh.box(at, 0.32, 3.42, 16.75, 1.33, 1.17, 15.8, stone);
  // The colonnade reads as a dark recess behind the pale columns, with
  // divided glazing below the beam. Keep the existing solid back wall.
  sidePanel(mesh, doorWall, upperFoot, terraceY, 3.42, 0.022, 0x393e3c);
  sidePanel(mesh, doorWall, 18.6, terraceY + 0.14, 3.12, 0.042, 0x243b3c);
  for (let i = 0; i < 8; i++) {
    const v = doorWall + 1.2 * i;
    sidePanel(mesh, v, v + 0.061, terraceY + 0.14, 3.12, 0.056, 0x5e6664);
  }
  sidePanel(mesh, doorWall, 18.6, 2.56, 2.63, 0.067, 0x626b66);
  const shade = (l: number, r: number, f: number, b: number) =>
    surface({ l, r, f, b, low: terraceY + 0.002, high: terraceY + 0.002 }, 0x737675);
  mesh.withPaving(slabFinish, () => {
    shade(porchLeft, 0, 6.25, doorWall);
    shade(0, 0.94, doorWall, upperFoot);
  });
  for (const { u, v, radius, height } of columns) {
    mesh.column(at(u, terraceY, v), at(u, height, v), radius, radius * 0.94, 0xe6e4dd, 12, false);
    for (let y = terraceY + 0.78; y < height - 0.1; y += 0.78) {
      const r = radius * (1 - 0.06 * (y - terraceY) / (height - terraceY)) + 0.011;
      mesh.column(at(u, y, v), at(u, y + 0.018, v), r, r, 0xb5b4af, 12, false);
    }
  }
  sidePanel(mesh, 0, doorWall, 0, 7.03, porchLeft, 0x9d7466);
  sidePanel(mesh, 0.03, 2.18, 0.6, 7.02, porchLeft + 0.019, 0x345559);
  for (const v of [0.06, 0.76, 1.44, 2.12]) sidePanel(mesh, v, v + 0.048, 0.6, 7.02, porchLeft + 0.043, metal);
  for (let y = 0.72; y < 7; y += 0.89) sidePanel(mesh, 0.03, 2.18, y, y + 0.058, porchLeft + 0.045, metal);
  frontPanel(mesh, porchLeft, 0.05, 0, 7.03, doorWall, 0x4e4e47);
  sidePanel(mesh, 2.23, doorWall, 3.42, 6.97, porchLeft + 0.06, stone);
  sidePanel(mesh, 2.52, 8.52, 4.68, 6.54, porchLeft + 0.09, 0x335659);
  for (let v = 3.36; v < 8.48; v += 0.86) sidePanel(mesh, v, v + 0.06, 4.68, 6.54, porchLeft + 0.11, metal);
  sidePanel(mesh, 2.52, 8.52, 5.08, 5.15, porchLeft + 0.12, metal);
  frontPanel(mesh, porchLeft, 0, 4.59, 6.95, doorWall - 0.03, stone);
  frontPanel(mesh, -4.38, -0.32, 4.68, 6.54, doorWall - 0.07, 0x35595b);
  for (let u = -3.59; u < -0.35; u += 0.81) frontPanel(mesh, u, u + 0.065, 4.68, 6.54, doorWall - 0.09, metal);
  frontPanel(mesh, -4.38, -0.32, 5.08, 5.15, doorWall - 0.10, metal);
  frontPanel(mesh, doorU - 1.47, doorU + 1.47, terraceY, terraceY + 2.45, doorWall - 0.035, 0x2c4646);
  for (const u of [doorU - 1.47, doorU - 0.79, doorU, doorU + 0.79, doorU + 1.47]) {
    frontPanel(mesh, u - 0.026, u + 0.026, terraceY, terraceY + 2.46, doorWall - 0.046, 0xa5afa5);
  }
  frontPanel(mesh, doorU - 1.47, doorU + 1.47, terraceY + 1.98, terraceY + 2.045, doorWall - 0.046, 0xa5afa5);
}
