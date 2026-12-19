import geography from "./campus-geometry.json";
import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { insideRing } from "./groundMovement";
import { terrainHeight } from "./terrain";
import { campusChurchOutline, multiHallOutline } from "./westBuildingGeometry";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

type LocalPoint = readonly [number, number];
type Surface = { points: readonly LocalPoint[]; height: (u: number, v: number) => number };
type Rail = { from: LocalPoint; to: LocalPoint; low: number; high: number };

// School VR 11/12, June 2026 Kakao 1212020529/1212020516/1212021518 and aerial imagery.
// The curb, steps, ramp and door recesses are photo fits. Their dimensions are estimates.
function frontage(x: number, z: number, yaw: number) {
  const at = frame(x, z, yaw), sin = Math.sin(yaw), cos = Math.cos(yaw);
  const point = (u: number, v: number): WorldPoint => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  };
  const local = (east: number, north: number) => [
    (east - x) * cos - (north - z) * sin,
    (east - x) * sin + (north - z) * cos,
  ] as const;
  return { at, local, point, yaw, right: [cos, -sin] as const, origin: { x, z } };
}

const hall = frontage(-381.6, 567.7, -0.93);
const church = frontage(-420.1, 576.7, 0.18);
export const multiHallWallOutline = [
  ...multiHallOutline.slice(0, 22), hall.point(6.38, 0.13), hall.point(-7.72, 0.13),
  ...multiHallOutline.slice(22),
];

// 1212020516. Posts follow the straight south flank up to the rounded bay.
const canopyStart = multiHallWallOutline[31], canopyEnd = multiHallWallOutline[30];
export const hallCanopyFrame = frame(canopyStart.x, canopyStart.z,
  -Math.atan2(canopyEnd.z - canopyStart.z, canopyEnd.x - canopyStart.x));
export const hallCanopyPosts = [0.6, 4.0, 7.4, 10.8, 14.2];

// The GIS polygon includes the upper roof around the east stairs. The lower
// wall backs away from that landing and projects around the south entrance.
export const campusChurchWallOutline = [
  ...campusChurchOutline.slice(0, 5),
  { x: -413.04, z: 601.54 }, { x: -412.94, z: 598.64 }, { x: -411.06, z: 597.47 },
  { x: -406.82, z: 596.98 }, { x: -402.52, z: 597.58 },
  ...campusChurchOutline.slice(7, 18),
  church.point(1.92, 0.12), church.point(-4.32, 0.12), church.point(-5.88, 0.82),
  church.point(-7.2, 3.25), ...campusChurchOutline.slice(19),
];

export const westComplexBuildingFootprints = [multiHallWallOutline, campusChurchWallOutline].map(points => ({ points }));

const paving = 0.057, hallRise = 0.61, churchRise = 3.18;
const sandstone = 0xc8c0ae, brick = 0x9d614f, wallTrim = 0xd5cbb6, iron = 0xb9babc;
const rectangle = (left: number, right: number, front: number, back: number): LocalPoint[] =>
  [[left, front], [left, back], [right, back], [right, front]];
const flat = (points: readonly LocalPoint[], y: number): Surface => ({ points, height: () => y });

function stairs(left: number, right: number, toe: number, head: number, upper: number, count: number): Surface[] {
  return Array.from({ length: count }, (_, i) => {
    const start = toe + i * (head - toe) / count;
    const end = toe + (i + 1) * (head - toe) / count;
    return flat(rectangle(left, right, start, end), paving + (i + 1) * (upper - paving) / count);
  });
}

const road = geography.roads.find(item => item.id === 968368474)!;
const [rear, near] = [8958925384, 8958925385].map(id => {
  const [, x, z] = road.nodes.find(node => node[0] === id)!;
  return hall.local(x, z);
});
const roadTilt = (near[1] - rear[1]) / (near[0] - rear[0]);
const roadHalfWidth = road.width * Math.hypot(1, roadTilt) * 0.5;
const center = (u: number) => rear[1] + (u - rear[0]) * roadTilt;
const curb = (u: number) => center(u) + roadHalfWidth;
const hallApron = flat([[-9.25, curb(-9.25) - 0.06], [-8.2, -3.73], [-5.6, 0.13],
  [6.7, 0.13], [9.5, -1.28], [13.3, -2.25], [12.6, -5.85], [7.3, curb(7.3) - 0.06]], paving);
// 1212020513, 0516 and 0520. The asphalt runs from the turning zebra
// under the low side cover and right up to the rounded bay and stair.
// Follow the surveyed wall along the north, below the crossing paint.
const southApron = flat([
  hall.local(-402.67, 552.9), hall.local(-392.55, 551.06), hall.local(-384.25, 548.57),
  hall.local(-380.86, 551.61), ...hallApron.points.slice(0, 3),
  ...multiHallWallOutline.slice(23, 32).map(p => hall.local(p.x, p.z)),
], 0.041);
const hallLanding = flat(rectangle(-6.55, 6.55, -3.72, 0.13), hallRise);
const hallSteps = stairs(-6.55, 6.55, -5.55, -3.72, hallRise, 4);
// VR 11. Each bronze column is a little past the outer jamb of a door pair.
const hallColumns = [-2.66, 2.66], columnRadius = 0.26, columnDepth = -0.46;
const ramp: { center: LocalPoint; y: number }[] = [
  { center: [12.63, -3.08], y: paving },
  { center: [10.95, -3.92], y: 0.18 },
  { center: [8.95, -4.76], y: 0.34 },
  { center: [7.35, -4.55], y: 0.49 },
  { center: [6.12, -3.12], y: hallRise },
];
const rampWidth = 1.55;
const rampEdges = ramp.map(({ center: [u, v] }, i) => {
  const { center: a } = ramp[Math.max(0, i - 1)], { center: b } = ramp[Math.min(i + 1, ramp.length - 1)];
  const du = b[0] - a[0], dv = b[1] - a[1], k = rampWidth / (2 * Math.hypot(du, dv));
  return [[u - dv * k, v + du * k], [u + dv * k, v - du * k]] as const;
});
const rampDeck = ramp.slice(1).map(({ center: b, y: high }, i): Surface => {
  const { center: a, y: low } = ramp[i], du = b[0] - a[0], dv = b[1] - a[1];
  const edges = [rampEdges[i][0], rampEdges[i + 1][0], rampEdges[i + 1][1], rampEdges[i][1]];
  return { points: edges, height: (u, v) => low + (high - low) *
    Math.max(0, Math.min(1, ((u - a[0]) * du + (v - a[1]) * dv) / (du * du + dv * dv))) };
});
const rampRails = ramp.slice(1).map(({ y: high }, i): Rail => ({
  from: rampEdges[i][0], to: rampEdges[i + 1][0], low: ramp[i].y, high,
}));

const hallDoor = hall.point(0, -0.54);
export const hallForestEdge = hall.point(0, center(0) - roadHalfWidth);
const hallStart = { ...hall.point(0, center(0) - roadHalfWidth - 0.78), yaw: hall.yaw, pitch: -0.012 };
export const multiHallEntrance = {
  start: hallStart, door: hallDoor,
  approach: [hallStart, hall.point(0, curb(0)), hall.point(0, -5.28), hall.point(0, -2.98), hallDoor],
};
export const multiHallRampApproach = [
  hallStart, hall.point(0, center(0)), hall.point(7.2, center(7.2)),
  hall.point(14.1, -4.2), hall.point(13.7, -1.29),
  ...ramp.map(({ center: [u, v] }) => hall.point(u, v)),
  hall.point(5.8, -2.08), hall.point(0, -2.08), hallDoor,
];

const churchToe = -11.55, churchHead = -3.43;
const churchForecourt = flat(rectangle(-5.3, 4.1, -17.3, churchToe + 0.03), paving);
const churchLanding = flat(rectangle(-1.92, 1.92, churchHead, 0.09), churchRise);
const churchSteps = stairs(-1.92, 1.92, churchToe, churchHead, churchRise, 19);
const churchRails: Rail[] = [-1.92, 1.92].map(u => ({
  from: [u, churchToe - 0.04], to: [u, churchHead], low: paving, high: churchRise,
}));
const churchDoor = church.point(0, -0.65);
const churchStart = { ...church.point(0, -17), yaw: church.yaw, pitch: 0.08 };
export const churchEntrance = {
  start: churchStart, door: churchDoor,
  approach: [churchStart, church.point(0, churchToe - 0.35), church.point(0, -7.53),
    church.point(0, churchHead + 0.35), churchDoor],
};
// The south stair opens onto the paved spur around the lower brick wing.
const churchSpur = [
  { x: -381.8, z: 548.3 }, { x: -393.1, z: 550.1 }, { x: -405, z: 551.8 },
  { x: -415.2, z: 556.3 }, churchStart,
];
export const churchForecourtApproach = [...churchSpur.slice(0, -1), ...churchEntrance.approach];

// School VR 14 shows the flight by the lower hall's round wall and its upper white door.
// June 2026 Kakao 1212020538 and aerial imagery register it at the northeast notch of the shared footprint.
const eastStair = frontage(-410.2, 599.65, -Math.PI / 2);
const eastDoorFace = frontage(-412.28, 599.06, -2.31);
const eastToe = -9.02, eastHead = -0.68, eastHalfWidth = 1.78, eastStepsCount = 21;
const eastSteps = stairs(-eastHalfWidth, eastHalfWidth, eastToe, eastHead, churchRise, eastStepsCount);
const eastLanding = flat([[-eastHalfWidth, eastHead], [-eastHalfWidth, 1.08],
  [eastHalfWidth, 3.98], [eastHalfWidth, eastHead]], churchRise);
const eastApron = flat([[-2.58, -37.8], [-4.1, -31.8], [-3.32, -22], [-2.83, eastToe - 0.06],
  [-2.04, eastToe + 0.08], [2.36, eastToe + 0.08], [2.82, -21.6], [1.85, -28.6], [-0.02, -37.8]], paving);
const eastRail: Rail = { from: [eastHalfWidth, eastToe], to: [eastHalfWidth, eastHead], low: paving, high: churchRise };
const eastParapet = rectangle(1.71, 2.06, eastHead, 3.57);
const eastStart = { ...eastStair.point(0.45, -23.55), yaw: eastStair.yaw, pitch: 0.04 };
const eastDoor = eastDoorFace.point(0, -0.57);
export const churchEastEntrance = {
  start: eastStart, door: eastDoor,
  approach: [eastStart, eastStair.point(0, eastToe - 0.5), eastStair.point(0, -5.05),
    eastStair.point(0, 0.32), eastDoor],
};

const halls = [
  { site: hall, pavers: [hallApron, southApron], raised: [...hallSteps, hallLanding, ...rampDeck] },
  { site: church, pavers: [churchForecourt], raised: [...churchSteps, churchLanding] },
  { site: eastStair, pavers: [eastApron], raised: [...eastSteps, eastLanding] },
].map(({ site, pavers, raised }) => {
  const surfaces = [...raised, ...pavers].map(surface => ({
    ...surface, ring: surface.points.map(([x, z]) => ({ x, z })),
  }));
  return { site, pavers, raised, surfaces };
});
const footprint = (site: typeof hall, points: readonly LocalPoint[]) =>
  ({ points: points.map(([u, v]) => site.point(u, v)) });
function railFootprint(site: typeof hall, { from: [a, b], to: [c, d] }: Rail) {
  const half = 0.07 / Math.hypot(c - a, d - b), u = (d - b) * half, v = (c - a) * half;
  return footprint(site, [[a - u, b + v], [c - u, d + v], [c + u, d - v], [a + u, b - v]]);
}
export const westComplexEntranceFootprints = [
  ...hallCanopyPosts.map(u => ({
    points: rectangle(u - 0.055, u + 0.055, -1.57, -1.46).map(([x, z]) => {
      const [east, , north] = hallCanopyFrame(x, 0, z);
      return { x: east, z: north };
    }),
  })),
  footprint(hall, rectangle(-4.85, 4.85, -0.125, 0.14)),
  footprint(church, rectangle(-1.82, 1.82, -0.27, 0.09)),
  ...hallColumns.map(u => footprint(hall,
    rectangle(u - columnRadius, u + columnRadius, columnDepth - columnRadius, columnDepth + columnRadius))),
  ...rampRails.map(rail => railFootprint(hall, rail)),
  ...churchRails.map(rail => railFootprint(church, rail)),
  railFootprint(eastStair, eastRail),
  footprint(eastStair, eastParapet),
  footprint(eastStair, rectangle(-eastHalfWidth - 0.14, -eastHalfWidth + 0.04, eastToe, eastHead)),
  footprint(eastStair, rectangle(2.02, 2.38, eastToe - 0.7, eastToe - 0.34)),
  footprint(eastDoorFace, rectangle(-0.57, 0.57, -0.18, 0.03)),
];

export function westComplexEntranceHeight(x: number, z: number) {
  if (x < -431 || x > -366 || z < 550 || z > 603) return undefined;
  let y: number | undefined;
  for (const { site, surfaces } of halls) {
    const [u, v] = site.local(x, z);
    for (const { ring, height } of surfaces) {
      if (!insideRing(u, v, ring)) continue;
      const h = height(u, v);
      y = Math.max(y ?? h, h);
    }
  }
  return y;
}

function floor(mesh: WorldMesh, site: typeof hall, surface: Surface, color: number, raised = false) {
  const { at } = site, { points, height } = surface;
  const ground = terrainHeight(site.origin.x, site.origin.z);
  const base = ([u, v]: LocalPoint, y: number) => {
    const vertex = at(u, y, v);
    if (raised) vertex[1] += terrainHeight(vertex[0], vertex[2]) - ground;
    return vertex;
  };
  const top = points.map(p => base(p, height(...p)));
  // The rectilinear decks and the apron boundary follow their perimeter in order.
  if (top.length === 4) mesh.quad(top[0], top[1], top[2], top[3], color);
  else {
    const outline = points.map(([u, v]) => site.point(u, v));
    mesh.floor(outline, height(0, 0), color);
  }
  if (!raised) return;
  for (let i = 0; i < top.length; i++) {
    const next = (i + 1) % top.length;
    mesh.quad(base(points[i], paving - 0.02), top[i], top[next], base(points[next], paving - 0.02), color);
  }
}

function rails(mesh: WorldMesh, at: Frame, line: Rail, railJoints?: Set<string>) {
  const { from: [a, b], to: [c, d], low, high } = line;
  const posts = Math.ceil(Math.hypot(c - a, d - b) / 1.15);
  for (let i = 0; i <= posts; i++) {
    const t = i / posts, u = a + (c - a) * t, v = b + (d - b) * t, y = low + (high - low) * t;
    if (railJoints && (i === 0 || i === posts)) {
      const joint = at(u, y, v).join(",");
      if (railJoints.has(joint)) continue;
      railJoints.add(joint);
    }
    mesh.column(at(u, y, v), at(u, y + 0.88, v), 0.038, 0.031, iron);
  }
  for (const offset of [0.54, 0.88]) {
    mesh.quad(at(a, low + offset - 0.05, b), at(a, low + offset, b),
      at(c, high + offset, d), at(c, high + offset - 0.05, d), iron);
  }
}

function hallDoors(mesh: WorldMesh) {
  // VR 11 and 1212020520. Two pairs flank a narrow fixed pane. The
  // opaque lower panels stop at the jambs, clear of the four leaves.
  const at = hall.at, y = hallRise;
  const panel = (left: number, right: number, bottom: number, top: number, v: number, color: number) =>
    mesh.quad(at(left, y + bottom, v), at(left, y + top, v),
      at(right, y + top, v), at(right, y + bottom, v), color);
  panel(-4.48, 4.48, 0, 2.88, -0.11, 0x435a5b);
  panel(-4.48, 4.48, 2.02, 2.16, -0.14, iron);
  panel(-4.48, 4.48, 0.03, 0.12, -0.14, 0x9f8e72);
  for (const sign of [-1, 1]) {
    const pair = sign * 1.06;
    for (const u of [0.22, 1.90, 4.45]) {
      panel(sign * u - 0.036, sign * u + 0.036, 0, 2.88, -0.155, iron);
    }
    panel(pair - 0.026, pair + 0.026, 0, 2.02, -0.155, iron);
    for (const offset of [-0.1, 0.1]) {
      mesh.box(at, pair + offset, y + 0.69, -0.19, 0.047, 0.66, 0.062, 0xd7a667);
    }
    const a = sign < 0 ? -4.42 : 1.94, b = sign < 0 ? -1.94 : 4.42;
    panel(a, b, 0.12, 0.93, -0.131, 0x85847f);
    for (const h of [0.34, 0.64]) panel(a, b, h, h + 0.018, -0.151, 0x494946);
  }
  for (const u of hallColumns) {
    mesh.column(at(u, y, columnDepth), at(u, 3.52, columnDepth), columnRadius, columnRadius, 0x806449, 10);
  }
}

// School VR 12 and 1212020538. The gold flame and pale open book are
// visible on both brick piers. Only the south inscription can be read.
function churchEmblem(mesh: WorldMesh, at: Frame) {
  for (const sign of [-1, 1]) {
    mesh.quad(at(0, 0, 0), at(sign * 0.04, 0.16, 0),
      at(sign * 0.45, 0.2, 0), at(sign * 0.61, 0.03, 0), 0xf3e9d4);
  }
  for (const u of [-0.16, 0, 0.16]) {
    const y = 0.27 - u * 0.6;
    mesh.quad(at(u - 0.07, y, 0), at(u - 0.19, y + 0.18, 0),
      at(u + 0.15, y + 0.52, 0), at(u + 0.18, y + 0.41, 0), 0xefbe52);
    mesh.triangle(at(u + 0.15, y + 0.52, 0), at(u + 0.2, y + 0.68, 0),
      at(u + 0.18, y + 0.41, 0), 0xfce086);
  }
}

function stairEdges(mesh: WorldMesh, site: typeof hall, steps: Surface[]) {
  // Thin shadow below the projecting stone nosings. The walking surfaces
  // and the upper and lower landing heights are unchanged.
  for (const step of steps) {
    const [[left, v], , , [right]] = step.points;
    const y = step.height(left, v), at = site.at;
    mesh.quad(at(left, y - 0.063, v - 0.009), at(left, y - 0.024, v - 0.009),
      at(right, y - 0.024, v - 0.009), at(right, y - 0.063, v - 0.009), 0x786655);
  }
}

export const westComplexEntranceLabels: WorldLabel[] = [
  { text: "이종순기념홀", center: hall.at(5.6, 2.74, -0.36), groundAnchor: hall.origin,
    right: [...hall.right], width: 1.7, height: 0.23, color: "#dcbc78" },
  { text: "삼육대학교회", center: church.at(-3.6, 7.17, -0.49), groundAnchor: church.origin,
    right: [...church.right], width: 2.91, height: 0.43, color: "#eee6d2" },
  { text: "제칠일안식일예수재림교", center: church.at(-3.6, 7.57, -0.49), groundAnchor: church.origin,
    right: [...church.right], width: 2.29, height: 0.20, color: "#eee6d2" },
];

export function drawWestComplexEntrances(mesh: WorldMesh) {
  mesh.batch("ground", church.origin);
  mesh.floor([
    ...churchSpur.map(p => ({ x: p.x - 0.55, z: p.z - 1.9 })),
    ...churchSpur.slice().reverse().map(p => ({ x: p.x + 0.55, z: p.z + 1.9 })),
  ], 0.035, 0x939188);
  // 1212020513 / 0516 / 0520. A second crossing turns around the lower
  // brick wing at the church spur, south of the one before the steps.
  const turn = frame(-384.1, 548.91, 0);
  const edge = (angle: number, radius: number) =>
    turn(Math.sin(angle) * radius, 0.049, 4.24 - Math.cos(angle) * radius);
  const stripe = (x: number, z: number, yaw: number) => {
    const at = frame(x, z, yaw);
    mesh.quad(at(-0.21, 0.049, -1.26), at(-0.21, 0.049, 1.26),
      at(0.21, 0.049, 1.26), at(0.21, 0.049, -1.26), 0xf3f0e5);
  };
  for (let i = 0; i < 6; i++) stripe(-388.50 + i * 0.79, 549.47 - i * 0.1, 0.127);
  for (let i = 0; i < 4; i++) {
    const angle = 0.07 + i * 0.19;
    mesh.quad(edge(angle, 5.50), edge(angle, 2.98),
      edge(angle + 0.10, 2.98), edge(angle + 0.10, 5.50), 0xf3f0e5);
  }
  for (let i = 0; i < 6; i++) stripe(-381.04 + i * 0.59, 550.14 + i * 0.53, -0.73);
  for (const { site, pavers, raised } of halls) {
    mesh.batch("ground", site.origin);
    const pavement = site === hall ? 0x918d88 : site === church ? 0xb5a99b : 0x686765;
    const drawPaving = () => {
      for (const patch of pavers) floor(mesh, site, patch, pavement);
    };
    if (site === eastStair || site === hall) {
      // June 2026 Kakao 1212020538 shows asphalt up to the first stair tread.
      mesh.withPaving(pavingAlong("asphalt", site.origin), drawPaving);
    } else drawPaving();
    if (site === hall) {
      for (let v = center(0) - roadHalfWidth + 0.06; v < curb(0) - 0.48; v += 0.79) {
        for (const [left, right] of [[-1.8, -0.13], [0.13, 1.8]]) {
          floor(mesh, hall, flat(rectangle(left, right, v, v + 0.44), 0.047), 0xf3f0e5);
        }
      }
      // VR 11: both yellow bands end at the split between the zebra stripes.
      floor(mesh, hall, flat(rectangle(-2.95, -0.13, -5.84, -5.56), paving + 0.011), 0xdfbd5b);
      floor(mesh, hall, flat(rectangle(-2.95, -0.13, -3.99, -3.71), hallRise + 0.011), 0xdfbd5b);
    }
    mesh.batch("solid", site.origin);
    for (const patch of raised) floor(mesh, site, patch, sandstone, true);
  }

  mesh.batch("solid", eastStair.origin);
  const east = eastStair.at;
  const pierLength = (eastHead - eastToe) / 7;
  for (let i = 0; i < 7; i++) {
    const v = eastToe + (i + 0.5) * pierLength;
    const y = paving + (i + 1) * (churchRise - paving) / 7;
    mesh.box(east, 1.88, paving - 0.03, v, 0.39, y + 0.53 - paving, pierLength, brick);
    mesh.box(east, 1.88, y + 0.48, v, 0.49, 0.10, pierLength + 0.025, wallTrim);
    mesh.box(east, -1.86, paving - 0.03, v, 0.19, y + 0.05 - paving, pierLength, 0x9a7e69);
  }
  rails(mesh, east, eastRail);
  mesh.box(east, 1.89, churchRise - 0.16, 1.44, 0.36, 0.77, 4.25, brick);
  mesh.box(east, 1.89, churchRise + 0.61, 1.44, 0.46, 0.10, 4.25, wallTrim);
  mesh.column(east(2.20, paving, eastToe - 0.52), east(2.20, 2.41, eastToe - 0.52), 0.096, 0.048, 0x535240);
  const globe = (y: number) => east(2.20, y, eastToe - 0.52);
  mesh.column(globe(2.38), globe(2.52), 0.062, 0.15, 0xe6e1d4, 10);
  mesh.column(globe(2.52), globe(2.66), 0.15, 0.062, 0xe6e1d4, 10);

  mesh.batch("solid", eastDoorFace.origin);
  const doorFace = eastDoorFace.at;
  mesh.box(doorFace, 0, churchRise, -0.15, 1.22, 2.15, 0.19, wallTrim);
  mesh.box(doorFace, 0, churchRise + 0.04, -0.26, 1.01, 2.04, 0.035, 0xe2dfd9);
  mesh.box(doorFace, 0, churchRise + 2.13, -0.23, 1.47, 0.11, 0.44, 0xe4ded0);
  mesh.box(doorFace, 0.36, churchRise + 1.02, -0.29, 0.12, 0.027, 0.05, 0x777770);

  mesh.batch("solid", hall.origin);
  const hallRailJoints = new Set<string>();
  for (const line of rampRails) rails(mesh, hall.at, line, hallRailJoints);
  hallDoors(mesh);
  stairEdges(mesh, hall, hallSteps);
  // The pale trapezoidal canopy is visible against the curved brick wings.
  const m = hall.at;
  for (const [low, high, front] of [[3.52, 3.95, -3.85], [3.95, 4.30, -3.63]]) {
    const back = 0.48, w = low === 3.52 ? 6.16 : 5.84, cap = w - 0.28;
    mesh.quad(m(-w, low, front), m(-cap, high, front + 0.24), m(cap, high, front + 0.24), m(w, low, front), wallTrim);
    mesh.quad(m(-cap, high, front + 0.24), m(-cap, high, back), m(cap, high, back), m(cap, high, front + 0.24), 0xf0ebd9);
    mesh.quad(m(-w, low, back), m(-cap, high, back), m(-cap, high, front + 0.24), m(-w, low, front), wallTrim);
    mesh.quad(m(w, low, front), m(cap, high, front + 0.24), m(cap, high, back), m(w, low, back), wallTrim);
  }
  mesh.quad(m(-6.16, 3.52, -3.85), m(6.16, 3.52, -3.85), m(6.16, 3.52, 0.48), m(-6.16, 3.52, 0.48), 0xd7c5a5);
  for (const u of [-3.9, -1.3, 1.3, 3.9]) {
    mesh.column(m(u, 3.47, -2.8), m(u, 3.52, -2.8), 0.19, 0.19, 0xaaa493, 8, false);
    mesh.column(m(u, 3.46, -2.8), m(u, 3.47, -2.8), 0.159, 0, 0xfff2d6, 8, false);
  }

  mesh.batch("solid", church.origin);
  stairEdges(mesh, church, churchSteps);
  const churchRailJoints = new Set<string>();
  for (const line of churchRails) {
    rails(mesh, church.at, line, churchRailJoints);
    const side = line.from[0] < 0 ? -1 : 1;
    for (let i = 0; i < 9; i++) {
      const v = churchToe + (churchHead - churchToe) * (i + 0.5) / 9;
      const y = paving + (churchRise - paving) * (i + 1) / 9;
      mesh.box(church.at, side * 2.06, paving - 0.035, v, 0.29, y + 0.28 - paving, 0.91, brick);
      mesh.box(church.at, side * 2.06, y + 0.24, v, 0.38, 0.10, 0.92, wallTrim);
    }
  }
  mesh.box(church.at, 0, churchRise - 0.08, -0.185, 4.22, 3.71, 0.21, brick);
  mesh.box(church.at, 0, churchRise, -0.32, 1.46, 2.19, 0.19, wallTrim);
  mesh.box(church.at, 0, churchRise + 0.07, -0.44, 1.19, 2.02, 0.049, 0xe3e0d6);
  mesh.box(church.at, 0.43, churchRise + 1.06, -0.48, 0.075, 0.037, 0.04, iron);
  mesh.box(church.at, 0, churchRise + 2.17, -0.49, 1.69, 0.13, 0.55, wallTrim);
  // VR 12. A single globe lamp stands beside the first pier. Its
  // pedestal is contained by the existing left stair parapet.
  const c = church.at;
  const post = (y: number) => c(-2.06, y, churchToe + 0.46);
  mesh.column(post(0.46), post(2.18), 0.071, 0.047, 0x493c33, 6, false);
  mesh.column(post(2.14), post(2.31), 0.064, 0.185, 0xe4dfd5, 7, false);
  mesh.column(post(2.31), post(2.50), 0.185, 0.044, 0xf4f1ea, 7);
  mesh.box(c, -0.63, churchRise + 0.06, -0.462, 0.041, 2.07, 0.034, 0x8d8173);
  mesh.box(c, 0, churchRise + 0.05, -0.451, 1.22, 0.13, 0.042, 0xbdb4aa);
  mesh.box(c, -3.62, 6.04, 0.22, 3.45, 3.47, 1.36, brick);
  churchEmblem(mesh, (u, y) => c(-3.6 + u, 7.74 + y, -0.51));
  // The short facet next to the upper east glazing. Keep the relief
  // parallel to that facet rather than facing the stair approach.
  const a = campusChurchWallOutline[12], b = campusChurchWallOutline[11];
  const eastSign = frame((a.x + b.x) / 2, (a.z + b.z) / 2, -Math.atan2(b.z - a.z, b.x - a.x));
  churchEmblem(mesh, (u, y) => eastSign(u, 7.74 + y, -0.06));
  for (const [y, width] of [[7.54, 1.22], [7.34, 2.29], [7.13, 1.50], [6.95, 1.21]]) {
    const x = width / 2;
    mesh.quad(eastSign(-x, y, -0.05), eastSign(-x, y + 0.082, -0.05),
      eastSign(x, y + 0.082, -0.05), eastSign(x, y, -0.05), 0xefe8db);
  }
  // VR 12. A round pier separates the sign wall from the upper glazing.
  // Keep the entire window ahead of the masonry, including its left edge.
  mesh.column(c(-1.77, 6.27, -0.44), c(-1.77, 8.9, -0.44), 0.32, 0.40, 0xb87f67, 10);
  const curvedDepth = (u: number) => -0.6 + (u - 1.9) ** 2 * 0.033;
  for (let i = 0; i < 8; i++) {
    const a = -1.86 + i * 0.94, b = a + 0.94, va = curvedDepth(a), vb = curvedDepth(b);
    mesh.quad(c(a, 6.33, va), c(a, 8.84, va), c(b, 8.84, vb), c(b, 6.33, vb), i % 2 ? 0x6ca0ba : 0x55889e);
    for (const y of [6.31, 7.22, 8.08, 8.82]) {
      mesh.quad(c(a, y, va - 0.035), c(a, y + 0.06, va - 0.035),
        c(b, y + 0.06, vb - 0.035), c(b, y, vb - 0.035), wallTrim);
    }
    mesh.quad(c(a - 0.035, 6.31, va - 0.077), c(a - 0.035, 8.89, va - 0.077),
      c(a + 0.035, 8.89, va - 0.077), c(a + 0.035, 6.31, va - 0.077), wallTrim);
  }
  for (let i = 0; i < 11; i++) {
    const a = -5.32 + i, b = a + 1, va = Math.min(-0.82, curvedDepth(a) - 0.48), vb = Math.min(-0.82, curvedDepth(b) - 0.48);
    mesh.quad(c(a, 8.88, va), c(b, 8.88, vb), c(b, 8.88, 0.12), c(a, 8.88, 0.12), wallTrim);
    mesh.quad(c(a, 8.88, va), c(a, 9.36, va), c(b, 9.36, vb), c(b, 8.88, vb), brick);
    mesh.quad(c(a, 8.88, va - 0.02), c(a, 9.06, va - 0.02), c(b, 9.06, vb - 0.02), c(b, 8.88, vb - 0.02), wallTrim);
    mesh.quad(c(a, 9.36, va), c(a, 9.98, va), c(b, 9.98, vb), c(b, 9.36, vb), brick);
    mesh.quad(c(a, 9.98, va), c(a, 10.06, va), c(b, 10.06, vb), c(b, 9.98, vb), wallTrim);
    mesh.quad(c(a, 10.06, va), c(a, 10.06, 0.12), c(b, 10.06, 0.12), c(b, 10.06, vb), wallTrim);
  }
}
