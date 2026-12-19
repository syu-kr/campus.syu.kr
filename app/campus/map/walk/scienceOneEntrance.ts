import { pavingAlong } from "./pavementFinish";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { drawScienceOneCourtyardLandscape, scienceOneWingBedFootprints } from "./scienceOneCourtyardLandscape";
import { greenhouseCallLabels, scienceSlopeFootprints, scienceSlopeHeight } from "./scienceOneSlopes";
import { frame, openRing, type WorldMesh } from "./worldMesh";
import type { WorldLabel } from "./worldLabels";

export const scienceOneBuildingId = 382309964;
// The VWorld footprint agrees in both GIS building layers. The register does
// not supply a height. LoD4 roof samples cluster around 14.7 m above the terrain.
const outline = [[-18.34,614.28],[-16.50,615.13],[-11.89,602.92],[-25.22,597.89],[-30.70,613.72],
  [-58.62,603.62],[-65.18,621.15],[-24.21,636.18],[-20.34,626.01],[-22.39,625.11]].map(([x, z]) => ({ x, z }));
export const scienceOneBuilding = { id: scienceOneBuildingId, height: 14.7, points: outline };
const corner = outline[4], origin = outline[5];
const width = Math.hypot(corner.x - origin.x, corner.z - origin.z);
const yaw = -Math.atan2(corner.z - origin.z, corner.x - origin.x);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const at = frame(origin.x, origin.z, yaw);
const wingStart = outline[3], wingEnd = outline[2];
const wing = frame(wingStart.x, wingStart.z, -Math.atan2(wingEnd.z - wingStart.z, wingEnd.x - wingStart.x));
export const scienceOneCourtyardFootprints = scienceOneWingBedFootprints(wing);
const paving = 0.047, brick = 0xb08570, stone = 0xc4c0b3;
// Keep the lower stair at the forecourt position read from the aerial image.
// The longer upper terrace reaches the facade and both door landings.
const stairLeft = 7.8, stairMiddle = 13.4, stairRight = 18.75;
const lowerFront = -11.25, lowerCount = 8, lowerRun = 0.39, lowerRise = 0.145;
const head = lowerFront + lowerCount * lowerRun, terrace = paving + lowerCount * lowerRise;
const doorU = 11.8, entryLeft = 8.5, entryRight = 15.05;
const upperFront = -1.57, upperRun = 0.37, upperRise = 0.13;
const threshold = terrace + 2 * upperRise;
const returnDoorV = -3.10, returnRampFoot = 24.4, returnRampHead = 28.48;
const returnThreshold = terrace + 0.17;

function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

function rect(l: number, r: number, f: number, b: number) {
  return [point(l, f), point(l, b), point(r, b), point(r, f)];
}

function stairLine(v: number) {
  return [[stairLeft, v], [stairMiddle, v + 0.36], [stairRight, v + 0.18]] as const;
}

const start = { x: -11.9, z: 594.03, yaw: -1.89, pitch: 0.022 };
const stairFoot = point(stairMiddle, lowerFront - 1.6);
// S13 stays on the brick terrace behind the eight lower treads and the
// west bed. The cross-axis meets the stair landing before the upper flight.
const terraceDepth = head + 2.28;
export const scienceOneTerraceWalk = [2.1, stairMiddle, 21.15].map(u => point(u, terraceDepth));
const courtApproach = [start, { x: -22.0, z: 589.9 }, { x: -32.8, z: 590.8 },
  stairFoot, scienceOneTerraceWalk[1]];
const door = point(doorU, -0.51);
export const scienceOneEntrance = {
  start: { ...start, yaw: Math.atan2(stairFoot.x - start.x, stairFoot.z - start.z) },
  door,
  approach: [...courtApproach, point(doorU, -2.4), door],
};
const returnDoor = point(width - 0.57, returnDoorV);
export const scienceOneCourtyardEntrance = {
  start, door: returnDoor,
  approach: [...courtApproach, point(21.15, -4.15), point(returnRampFoot - 0.4, returnDoorV), returnDoor],
};

const court = [
  { x: -7.9, z: 596.35 }, { x: -14.03, z: 596.52 }, { x: -29.78, z: 592.17 },
  point(stairRight, -9.60), point(-1.6, -9.60), { x: -66.3, z: 588.7 },
  { x: -65.6, z: 583.2 }, { x: -58.1, z: 583.9 }, { x: -51.55, z: 575.0 },
  { x: -31.6, z: 581.8 }, { x: -21.6, z: 584.3 }, { x: -9.0, z: 591.4 },
];
const sidewalk = [{ x: -13.49, z: 594.12 }, { x: -13.03, z: 595.49 },
  { x: -8.23, z: 593.91 }, { x: -9.08, z: 592.89 }];
const westBed = rect(-3.15, stairLeft - 0.04, lowerFront - 0.08, head + 0.25);
const eastBed = [point(stairRight, lowerFront + 0.18), point(28.15, -15.45),
  point(24.95, -7.02), point(stairRight, head + 0.18)];
const planters = [
  { l: 0.95, r: 8.38, f: -1.46, b: -0.02 },
  { l: 15.38, r: 20.25, f: -1.45, b: -0.02 },
];
export const scienceOneEntranceFootprints = [
  ...scienceSlopeFootprints,
  { points: westBed }, { points: eastBed },
  ...planters.map(({ l, r, f, b }) => ({ points: rect(l, r, f, b) })),
  { points: rect(23.0, returnRampHead, -4.69, -4.58) },
];

export function scienceOneEntranceHeight(x: number, z: number) {
  const slope = scienceSlopeHeight(x, z);
  if (slope !== undefined) return slope;
  if (x < -67 || x > -7 || z < 572 || z > corner.z) return undefined;
  const dx = x - origin.x, dz = z - origin.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  const onStairLine = u >= stairLeft && u <= stairRight;
  const bend = onStairLine ? (u < stairMiddle ? 0.36 * (u - stairLeft) / (stairMiddle - stairLeft) :
    0.36 - 0.18 * (u - stairMiddle) / (stairRight - stairMiddle)) : 0;
  if (u >= 0.45 && u <= width && v >= head + bend && v <= 0.002) {
    if (u >= entryLeft && u <= entryRight && v >= upperFront)
      return terrace + Math.min(2, 1 + Math.floor((v - upperFront) / upperRun)) * upperRise;
    if (u >= returnRampFoot && v >= -4.65 && v <= -1.5)
      return terrace + (returnThreshold - terrace) * Math.min(1, (u - returnRampFoot) / (returnRampHead - returnRampFoot));
    return terrace;
  }
  if (onStairLine && v >= lowerFront + bend && v < head + bend)
    return paving + Math.min(lowerCount, 1 + Math.floor((v - lowerFront - bend) / lowerRun)) * lowerRise;
  if (insideRing(x, z, sidewalk)) return 0.109;
  if (insideRing(x, z, court)) return paving;
  return undefined;
}

export const scienceOneEntranceLabels: WorldLabel[] = [{
  text: "제1과학관", center: at(doorU, threshold + 2.92, -0.215), right: [cos, -sin],
  groundAnchor: origin, width: 2.04, height: 0.30, color: "#665632",
}, ...greenhouseCallLabels];

function front(mesh: WorldMesh, l: number, r: number, low: number, high: number, v: number, color: number) {
  mesh.quad(at(l, low, v), at(l, high, v), at(r, high, v), at(r, low, v), color);
}

export function drawScienceOneBuilding(mesh: WorldMesh) {
  const ring = openRing(scienceOneBuilding.points);
  const { height } = scienceOneBuilding;
  mesh.batch("solid", origin);
  mesh.floor(ring, height, 0x708371);
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length], span = Math.hypot(b.x - a.x, b.z - a.z);
    const wall = frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
    const main = a.x === origin.x && a.z === origin.z;
    const courtyardWing = a === wingStart;
    const westOfWing = a.x === corner.x && a.z === corner.z;
    const eastOfWing = a === outline[2] || a === outline[0];
    const panel = (l: number, r: number, low: number, high: number, v: number, color: number) =>
      mesh.quad(wall(l, low, v), wall(l, high, v), wall(r, high, v), wall(r, low, v), color);
    panel(0, span, 0, height, 0, 0x916d5f);
    panel(0, span, 0.09, 0.52, -0.024, 0x988e80);
    panel(0, span, height - 0.10, height, -0.018, 0xa9a192);
    if (westOfWing || span < 2.45) continue;
    const bays = Math.max(1, Math.round(span / 3.84));
    const anchors = Array.from({ length: bays }, (_, j) => (j + 0.5) * span / bays);
    for (const [level, y] of [1.76, 5.87, 10.05].entries()) {
      const windows = main && level === 0 ? [2.7, 6.55, 17.65, 21.45, 25.1] :
        eastOfWing ? [span * 0.47, span * 0.56] : anchors;
      for (const u of windows) {
        const half = eastOfWing ? 0.31 : Math.min(1.40, span / bays * 0.34);
        const windowHeight = eastOfWing ? 1.96 : level === 0 ? 1.67 : 2.13;
        panel(u - half, u + half, y, y + windowHeight, -0.027, 0x544d43);
        panel(u - half + 0.07, u + half - 0.07, y + 0.12, y + windowHeight - 0.09, -0.039, 0x638080);
        panel(u - 0.041, u + 0.041, y, y + windowHeight, -0.046, 0x696356);
        panel(u - half, u + half, y + windowHeight * 0.70, y + windowHeight * 0.76, -0.047, 0x59554b);
        panel(u - half - 0.13, u + half + 0.13, y + windowHeight, y + windowHeight + 0.12, -0.047, 0xc0b7a8);
        if ((main || courtyardWing) && level > 0) {
          // VR 26 and the closer 1212021096 view show a split transom.
          // On the projecting wing the low sash alternates left/right.
          for (const side of [-1, 1]) {
            const stile = u + side * half * 0.50;
            panel(stile - 0.024, stile + 0.024, y + (courtyardWing ? 1.59 : 0.08),
              y + windowHeight - 0.08, -0.053, 0x4e4b45);
          }
          if (courtyardWing) {
            const start = u < span / 4 || (u > span / 2 && u < 3 * span / 4) ? u - half : u;
            panel(start, start + half, y + 0.63, y + 0.69, -0.054, 0x4e4b45);
            panel(start + half * 0.5, start + half * 0.5 + 0.044, y + 0.09, y + 0.64, -0.054, 0x4e4b45);
          }
        }
        if ((main || courtyardWing) && level === 0) {
          for (let offset = -half + 0.2; offset < half - 0.12; offset += 0.26)
            panel(u + offset, u + offset + 0.025, y + 0.10, y + windowHeight - 0.12, -0.055, 0x9a9c8f);
          if (courtyardWing) {
            panel(u - half, u + half, 0.11, 0.79, -0.032, 0x374341);
            panel(u - half - 0.07, u + half + 0.07, 0.79, 0.91, -0.046, 0xc0b7a8);
            for (let offset = -half + 0.2; offset < half - 0.12; offset += 0.26)
              panel(u + offset, u + offset + 0.025, 0.11, 0.79, -0.052, 0x9a9c8f);
          }
        }
      }
    }
    if (main || courtyardWing) {
      // Naver Yw56DMtvupa0ZDkPDJklaQ and Kakao 1212021096. The thick
      // downpipe at the wing jogs out from the wall above the clipped trees.
      const pipes = main ? [0.76, 15.18, 20.7, 28.81] : [span / 4, span - 0.18];
      for (const u of pipes) {
        const elbow = courtyardWing && u === pipes[0];
        const low = main ? terrace : elbow ? 1.71 : 0.6;
        mesh.box(wall, u, low, -0.136, elbow ? 0.23 : 0.152, height - low, 0.157, 0x934f40);
      }
      if (courtyardWing) {
        const knee = wall(pipes[0] + 0.33, 0.75, -0.56);
        mesh.column(knee, wall(pipes[0], 1.71, -0.136), 0.115, 0.115, 0xad5641, 6, false);
        mesh.column(wall(pipes[0] + 0.33, 0.08, -0.56), knee, 0.115, 0.115, 0x934f40, 6, false);
      }
    }
  }
  // The east roof housings and the low north-end cap show in multiple LoD4 views.
  for (const [u, v, span, depth, top] of [
    [40.55, -7.9, 4.6, 4.0, 16.75], [39.15, -2.82, 4.8, 5.8, 17.8], [42.05, 16.30, 2.65, 3.0, 15.27],
  ]) {
    mesh.box(at, u, height, v, span, top - height - 0.12, depth, 0x8b8a70);
    mesh.box(at, u, top - 0.12, v, span + 0.12, 0.12, depth + 0.12, 0x67806a);
  }
}

export function drawScienceOneEntrance(mesh: WorldMesh) {
  mesh.batch("ground", origin);
  const stoneFinish = pavingAlong("slab", point(stairMiddle, lowerFront), point(stairMiddle, head));
  const brickFinish = pavingAlong("brick", point(stairMiddle, head), point(stairMiddle, 0));
  mesh.withPaving(pavingAlong("asphalt", origin), () => mesh.floor(court, paving, 0x858680));
  mesh.withPaving(pavingAlong("concrete", sidewalk[0], sidewalk[1]), () => mesh.floor(sidewalk, 0.109, 0xc8c3b7));
  for (const [index, a] of sidewalk.entries()) {
    const b = sidewalk[(index + 1) % sidewalk.length];
    mesh.quad([a.x, paving, a.z], [a.x, 0.109, a.z], [b.x, 0.109, b.z], [b.x, paving, b.z], 0xaca99f);
  }
  mesh.batch("solid", origin);
  const lip = stairLine(head);
  mesh.withPaving(brickFinish, () => {
    mesh.floor([point(0.45, head), ...lip.map(([u, v]) => point(u, v)),
      point(width, head), point(width, -0.02), point(0.45, -0.02)], terrace, brick);
  });
  for (const [u0, u1] of [[0.45, stairLeft], [stairRight, width]]) {
    front(mesh, u0, u1, paving, terrace, head, 0x937364);
  }
  for (let i = 0; i < lowerCount; i++) {
    const line = stairLine(lowerFront + i * lowerRun), y = paving + (i + 1) * lowerRise;
    for (let j = 0; j < line.length - 1; j++) {
      const [a, f] = line[j], [b, g] = line[j + 1];
      mesh.quad(at(a, y - lowerRise, f), at(a, y, f), at(b, y, g), at(b, y - lowerRise, g), stone);
      mesh.withPaving(stoneFinish, () => {
        mesh.quad(at(a, y, f), at(a, y, f + lowerRun), at(b, y, g + lowerRun), at(b, y, g), 0xd0cbbd);
      });
      mesh.quad(at(a, y + 0.001, f + 0.07), at(a, y + 0.001, f + 0.10),
        at(b, y + 0.001, g + 0.10), at(b, y + 0.001, g + 0.07), 0xb0ab9f);
    }
  }
  for (let i = 0; i < 2; i++) {
    const f = upperFront + i * upperRun, y = terrace + (i + 1) * upperRise;
    front(mesh, entryLeft, entryRight, y - upperRise, y, f, stone);
    mesh.withPaving(stoneFinish, () => mesh.floor(rect(entryLeft, entryRight, f, i ? -0.16 : f + upperRun), y, 0xccbdac));
  }
  mesh.withPaving(pavingAlong("concrete", point(returnRampFoot, -4.65)), () => {
    mesh.quad(at(returnRampFoot, terrace, -4.65), at(returnRampFoot, terrace, -1.5),
      at(returnRampHead, returnThreshold, -1.5), at(returnRampHead, returnThreshold, -4.65), 0xb0a598);
    mesh.floor(rect(returnRampHead, width, -4.65, -1.5), returnThreshold, 0xb0a598);
  });
  const parapetFront = lowerFront - 0.16;
  for (const u of [stairLeft - 0.24, stairLeft + 0.04]) {
    mesh.quad(at(u, paving + 0.06, parapetFront), at(u, terrace + 0.16, head),
      at(u, terrace + 0.33, head), at(u, paving + 0.25, parapetFront), stone);
  }
  mesh.quad(at(stairLeft - 0.24, paving + 0.25, parapetFront), at(stairLeft - 0.24, terrace + 0.33, head),
    at(stairLeft + 0.04, terrace + 0.33, head), at(stairLeft + 0.04, paving + 0.25, parapetFront), stone);
  for (const [v, y] of [[lowerFront - 0.16, paving], [head, terrace]]) {
    mesh.box(at, stairLeft - 0.10, y, v, 0.31, 0.38, 0.30, stone);
    mesh.column(at(stairLeft - 0.10, y + 0.38, v), at(stairLeft - 0.10, y + 0.54, v), 0.15, 0.01, stone, 7);
  }
  mesh.floor(westBed, 0.39, 0x889363);
  mesh.floor(eastBed, 0.64, 0x71824e);
  mesh.withFinish("greenery", () => drawScienceOneCourtyardLandscape(mesh, at, wing));
  for (const { l, r, f, b } of planters) {
    mesh.box(at, (l + r) / 2, terrace, (f + b) / 2, r - l, 0.35, b - f, 0x906f5f);
    mesh.box(at, (l + r) / 2, terrace + 0.30, (f + b) / 2, r - l - 0.34, 0.37, b - f - 0.19, 0x6c823e);
  }

  // VR 26: a globe light on the left bed and a blue framed directory
  // beside the first door. Neither projects onto the flight or terrace.
  mesh.column(at(7.04, 0.32, -9.04), at(7.04, 4.76, -9.04), 0.086, 0.062, 0x94968e, 6, false);
  mesh.column(at(7.04, 4.74, -9.04), at(7.04, 4.97, -9.04), 0.09, 0.235, 0xd3bd86, 6, false);
  mesh.column(at(7.04, 4.97, -9.04), at(7.04, 5.18, -9.04), 0.235, 0.07, 0xecdba7, 6);
  front(mesh, 7.7, 8.26, terrace + 0.83, terrace + 1.84, -0.127, 0x305672);
  for (const dy of [1.1, 1.33, 1.6]) front(mesh, 7.75, 8.21, terrace + dy, terrace + dy + 0.024, -0.136, 0xabbaba);
  front(mesh, entryLeft, entryRight, threshold, threshold + 2.54, -0.14, 0x514a42);
  for (let i = 0; i < 5; i++) {
    const u = entryLeft + 0.16 + i * 1.27;
    front(mesh, u, u + 1.15, threshold + 0.10, threshold + 2.43, -0.167, i > 2 ? 0x44625e : 0x68807b);
    front(mesh, u, u + 1.15, threshold + 0.94, threshold + 1.015, -0.180, 0xa99d89);
    front(mesh, u, u + 1.15, threshold + 2.06, threshold + 2.12, -0.18, 0x59554b);
  }
  front(mesh, doorU - 0.04, doorU + 0.04, threshold + 0.68, threshold + 1.22, -0.193, stone);
  // VR 26 and the winter view show a deep, shaded reveal. Keep the jambs
  // outside the two upper treads and the glass at its surveyed stop.
  const lintel = threshold + 2.43;
  mesh.box(at, doorU, lintel, -0.29, entryRight - entryLeft + 0.22, 0.15, 0.60, 0xddd6c5);
  for (const u of [entryLeft, entryRight])
    mesh.box(at, u, terrace, -0.28, 0.13, lintel - terrace, 0.56, 0x926957);
  mesh.quad(at(entryLeft, lintel, -0.58), at(entryRight, lintel, -0.58),
    at(entryRight, lintel, -0.17), at(entryLeft, lintel, -0.17), 0x52483d);

  const portal = width - 0.14;
  const side = (l: number, r: number, low: number, high: number, u: number, color: number) =>
    mesh.quad(at(u, low, l), at(u, high, l), at(u, high, r), at(u, low, r), color);
  const glassTop = terrace + 9.26;
  side(-5.15, -0.35, returnThreshold, glassTop, portal, 0x3e514e);
  // A second white lintel and recessed soffit cap the full-height corner
  // glazing above the low ramp canopy (Naver Yw56DMtvupa0ZDkPDJklaQ).
  mesh.box(at, width - 0.49, glassTop, -2.64, 1.02, 0.14, 5.26, 0xdad4c5);
  mesh.quad(at(width - 1, glassTop, -5.24), at(portal, glassTop, -5.24),
    at(portal, glassTop, -0.04), at(width - 1, glassTop, -0.04), 0x51483e);
  for (const y of [terrace + 4.49, terrace + 7.02])
    side(-5.15, -0.35, y - 0.42, y, portal - 0.01, 0x323f3d);
  for (const v of [-5.2, -4.02, -2.8, -1.6, -0.36])
    side(v - 0.035, v + 0.035, returnThreshold, glassTop + 0.03, portal - 0.017, 0x787b6e);
  for (const y of [returnThreshold + 0.14, returnThreshold + 2.35, terrace + 4.49, terrace + 7.02])
    side(-5.15, -0.35, y, y + 0.060, portal - 0.017, 0x787b6e);
  side(returnDoorV - 0.14, returnDoorV + 0.14, returnThreshold + 0.93, returnThreshold + 0.994, portal - 0.061, stone);
  for (const v of [returnDoorV - 0.85, returnDoorV, returnDoorV + 0.85])
    side(v - 0.035, v + 0.035, returnThreshold, returnThreshold + 2.35, portal - 0.041, 0xb4ac9c);
  side(returnDoorV - 0.85, returnDoorV + 0.85, returnThreshold + 2.05, returnThreshold + 2.13, portal - 0.041, 0xb4ac9c);
  mesh.box(at, (width + 23.45) / 2, terrace + 2.64, -2.87, width - 23.45, 0.15, 3.92, 0x8daaa3);
  for (const u of [23.68, 27.8]) {
    const low = terrace + (returnThreshold - terrace) * Math.max(0, u - returnRampFoot) / (returnRampHead - returnRampFoot);
    mesh.column(at(u, low, -4.61), at(u, terrace + 2.64, -4.61), 0.048, 0.048, 0x8d8d7b, 6);
  }
  for (const h of [0.39, 0.76]) {
    mesh.quad(at(23.0, terrace + h, -4.64), at(23.0, terrace + h + 0.04, -4.64),
      at(returnRampHead, returnThreshold + h + 0.04, -4.64), at(returnRampHead, returnThreshold + h, -4.64), 0x928f7c);
  }
}
