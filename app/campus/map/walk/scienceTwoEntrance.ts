import geometry from "./campus-geometry.json";
import { frontFace } from "./campusLandmarks";
import { roundedCrown } from "./eastPlanting";
import { drawOutdoorUnit } from "./scienceSurvey";
import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { scienceTwoRotaryAsphalt } from "./scienceTwoRotary";
import type { WorldLabel } from "./worldLabels";
import { frame, openRing, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// School VR 27 and June 2026 Kakao 1212020907, 1212020904 and 1212021081
// show the rotary-facing glazed front and the signed west porch. The wall
// offsets, paving and riser dimensions are fitted from the panorama views.
export const scienceTwoBuildingId = 1535572124;
const building = geometry.buildings.find(({ id }) => id === scienceTwoBuildingId)!;
const [corner, far, , , westCorner] = building.nodes.map(([, x, z]) => ({ x, z }));
// VWorld maps both wings and the connector as one polygon. The registered
// height is 14.45 m. LoD4 gives the relative cladding and roof heights below.
const roof = [[29.74,540.74],[26.39,539.51],[27.31,536.95],[21.39,535.02],[21.22,535.62],[15.45,533.31],
  [14.73,535.50],[12.12,534.78],[3.33,562.07],[8.81,563.82],[8.34,565.28],[6.73,565.76],[5.93,568.44],
  [7.01,570.24],[2.29,584.95],[21.57,591.95],[25.82,578.51],[28.55,579.73],[29.21,578.35],
  [31.82,579.29],[35.42,568.46],[22.20,564.28]].map(([x, z]) => ({ x, z }));
const mainRoofHeight = 16.85, eastRoofHeight = 14, glassTop = 17.65;
export const scienceTwoAnnexEave = 18.95;
export const scienceTwoBuilding = { id: scienceTwoBuildingId, height: 20.5, points: roof };
export const scienceTwoAnnexWestEnds = { north: roof[14], south: roof[13] };
const span = Math.hypot(far.x - corner.x, far.z - corner.z);
const southYaw = -Math.atan2(far.z - corner.z, far.x - corner.x);
const westYaw = Math.PI / 2 - Math.atan2(corner.x - westCorner.x, westCorner.z - corner.z);
const south = frame(corner.x, corner.z, southYaw);
const west = frame(westCorner.x, westCorner.z, westYaw);
const southOpening = { left: 3.75, right: 9.70, wall: 1.91 };
const frontU = 6.37;
const grade = 0.123, porch = 0.235, sideBase = 0.04, sideTop = 0.25;
const brick = 0x8e695e, mullion = 0x53594e, slate = 0x626963;

function point(at: Frame, u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

function rectangle(at: Frame, left: number, right: number, front: number, back: number) {
  return { points: [point(at, left, front), point(at, left, back), point(at, right, back), point(at, right, front)] };
}

function wall(a: WorldPoint, b: WorldPoint) {
  const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
  return { at: frame(a.x, a.z, yaw), yaw, width: Math.hypot(b.z - a.z, b.x - a.x) };
}

function local(origin: WorldPoint, yaw: number, { x, z }: WorldPoint) {
  const dx = x - origin.x, dz = z - origin.z;
  return [dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw)];
}

type Strip = {
  l: number; r: number; f: number; b: number;
  low: number; high: number;
};

const frontWalk: Strip = { l: -1.70, r: span + 0.82, f: -3.10, b: 0, low: grade, high: grade };
// The paving beyond the kerb joins the curved rotary and the west parking
// lane; the OSM centerline strips alone leave wedges of uncovered ground.
const rotaryApron = [
  { x: 10.88, z: 525.19 }, { x: 12.06, z: 530.03 },
  point(south, -1.54, -0.22), point(south, frontWalk.r, -2.88),
  { x: 34.43, z: 532.08 }, { x: 34.25, z: 525.08 },
  { x: 29.73, z: 525.96 }, { x: 23.84, z: 526.30 }, { x: 16.72, z: 523.78 },
];
const rotaryApronY = 0.026;
const frontRamp: Strip = { l: 5.01, r: 7.58, f: -1.83, b: -0.39, low: grade, high: porch };
const frontPorch: Strip = {
  l: southOpening.left, r: southOpening.right, f: -0.39, b: southOpening.wall, low: porch, high: porch,
};
const westPorch: Strip = { l: -4.39, r: 3.18, f: -1.36, b: -0.01, low: sideTop, high: sideTop };
const westStep: Strip = { ...westPorch, f: -1.67, b: westPorch.f, low: 0.145, high: 0.145 };
const westToe: Strip = { ...westPorch, f: -2.68, b: westStep.f, low: sideBase, high: sideBase };
const westApron: Strip = { ...westToe, l: -5.27, r: 3.82, f: -5.05 };

const frontStart = { x: 14.25, z: 527.75, yaw: 0.74, pitch: 0.05 };
const frontDoor = point(south, frontU, southOpening.wall - 0.49);
export const scienceTwoEntrance = {
  start: frontStart, door: frontDoor,
  approach: [frontStart, point(south, 3.18, -2.11), point(south, frontU, -2.11),
    point(south, frontU, -1.02), frontDoor],
};

// Face the glazed door from the apron so straight input clears both porch posts.
const westDoorU = 1.17, westDoorV = -0.53;
const westStart = { ...point(west, westDoorU, westDoorV - 4), yaw: westYaw, pitch: 0.035 };
const westDoor = point(west, westDoorU, westDoorV);
export const scienceTwoWestEntrance = {
  start: westStart, door: westDoor,
  approach: [westStart, point(west, westDoorU, -2.26), point(west, westDoorU, -1.52), westDoor],
};

// Only the ground-floor west porch is recessed. Preserve its photographed
// door coordinates and fit the returns to the surveyed cladding above it.
const westWall = wall(roof[8], roof[7]);
const [westFirst, westFirstDepth] = local(westCorner, westYaw, roof[8]);
const [westLast, westLastDepth] = local(westCorner, westYaw, roof[7]);
const westWallDepth = (u: number) => westFirstDepth + (westLastDepth - westFirstDepth) * (u - westFirst) / (westLast - westFirst);
const westMouth = [westPorch.l, westPorch.r].map(u => point(west, u, westWallDepth(u)));
const westJamb = Math.hypot(westMouth[1].x - roof[8].x, westMouth[1].z - roof[8].z);
// Two upper windows span the porch. The remaining six align with the
// barred windows beyond the jamb, clear of the downpipe at the opening.
const westBays = Array.from({ length: 8 }, (_, i) => i < 2 ? westJamb * (i + 0.5) / 2 :
  westJamb + (westWall.width - westJamb) * (i - 1.5) / 6);
const westRecess = [westMouth[0], point(west, westPorch.l, 0.045), point(west, westPorch.r, 0.045), westMouth[1]];
// Keep the surveyed rotary curb and join the porch approach clear of the new wall.
const sidewalkEnd = westWallDepth(westApron.r);
export const scienceTwoWestSidewalk = [{ x: 13.8, z: 529.9 }, point(west, westApron.r, sidewalkEnd),
  point(west, westApron.r, sidewalkEnd - 1.72), { x: 12.15, z: 529.42 }];

export const scienceTwoBuildingFootprints = new Map([
  [scienceTwoBuildingId, {
    points: openRing(roof).flatMap(p => p === roof[8] ? [p, ...westRecess] : [p]),
  }],
]);

function surfaceHeight(px: number, pz: number, origin: WorldPoint, yaw: number, strips: Strip[]) {
  const [u, v] = local(origin, yaw, { x: px, z: pz });
  for (const { l, r, f, b, low, high } of strips) {
    if (u >= l - 1e-8 && u <= r + 1e-8 && v >= f - 1e-8 && v <= b + 1e-8) {
      return low + (high - low) * (v - f) / (b - f);
    }
  }
}

const frontSurfaces = [frontPorch, frontRamp, frontWalk];
const westSurfaces = [westPorch, westStep, westApron];

export function scienceTwoEntranceHeight(x: number, z: number) {
  if (x < -0.5 || x > 34.5 || z < 523.5 || z > 563.0) return;
  return surfaceHeight(x, z, corner, southYaw, frontSurfaces) ??
    surfaceHeight(x, z, westCorner, westYaw, westSurfaces) ??
    (insideRing(x, z, rotaryApron) ? rotaryApronY : undefined);
}

const frontPosts = [4.14, 9.31], westPosts = [-4.13, -1.12, 2.85];
// June 2026: the small blue board stands in the low hedge left of the
// entrance, behind the clear sidewalk. Its lettering is indistinct.
const directory = { u: 2.64, v: 0.04, width: 0.49, depth: 0.08 };
// June 2026, 1212020907 looking NE and 0904 looking NW. The short
// reflectors are outside the curb, the taller dark bollard is on the walk.
export const scienceTwoCurbPosts = [
  ...Array.from({ length: 7 }, (_, i) => ({
    ...point(south, 2.82 + 2 * i, frontWalk.f - 0.47), radius: 0.093, bollard: false,
  })),
  { ...point(south, 1.23, frontWalk.f + 0.25), radius: 0.105, bollard: true },
];
export const scienceTwoEntranceFootprints = [
  rectangle(south, directory.u - directory.width / 2, directory.u + directory.width / 2,
    directory.v - directory.depth / 2, directory.v + directory.depth / 2),
  ...frontPosts.map(u => rectangle(south, u - 0.28, u + 0.28, -0.55, 0.01)),
  ...westPosts.map(u => rectangle(west, u - 0.28, u + 0.28, -1.22, -0.66)),
  rectangle(west, -4.42, -0.04, -0.09, 0.08),
  rectangle(south, southOpening.left, southOpening.right, southOpening.wall, southOpening.wall + 0.17),
];

const frontSign = wall(roof[3], roof[2]);
const frontSignRight: [number, number] = [Math.cos(frontSign.yaw), -Math.sin(frontSign.yaw)];
export const scienceTwoEntranceLabels: WorldLabel[] = [
  { text: "제2과학관", center: south(6.71, 3.04, -0.87), right: [Math.cos(southYaw), -Math.sin(southYaw)],
    width: 2.36, height: 0.27, color: "#d2cbbc", groundAnchor: corner },
  { text: "제2과학관", center: west(-0.62, 2.95, -1.47), right: [Math.cos(westYaw), -Math.sin(westYaw)],
    width: 2.31, height: 0.26, color: "#d2cbbc", groundAnchor: westCorner },
  { text: "27", center: frontSign.at(1.02, mainRoofHeight - 0.83, -0.195), right: frontSignRight,
    width: 0.89, height: 0.48, color: "#e2b964", groundAnchor: corner },
  { text: "제2과학관", center: frontSign.at(3.28, mainRoofHeight - 0.83, -0.195), right: frontSignRight,
    width: 3.01, height: 0.42, color: "#e8e1d3", groundAnchor: corner },
];

function drawScienceTwoRoofs(mesh: WorldMesh) {
  mesh.floor([...roof.slice(0, 10), roof[21]], mainRoofHeight, 0x657768);
  mesh.floor([...roof.slice(9, 14), roof[16], roof[21]], mainRoofHeight, 0x636d64);
  mesh.floor(roof.slice(16), eastRoofHeight, 0x7d8277);
  mesh.floor([roof[6], roof[5], roof[4], roof[3]], glassTop, 0x678a84);
  const hipSouthWest = roof[13], hipNorthWest = roof[14], hipNorthEast = roof[15], hipSouthEast = roof[16];
  const eave = (p: WorldPoint): Vertex => [p.x, scienceTwoAnnexEave, p.z];
  const near: Vertex = [12.2, scienceTwoBuilding.height, 581.11];
  const far: Vertex = [17.84, scienceTwoBuilding.height - 0.09, 583.16];
  mesh.triangle(eave(hipSouthWest), eave(hipNorthWest), near, 0x738389);
  mesh.quad(eave(hipNorthWest), eave(hipNorthEast), far, near, 0x67797d);
  mesh.triangle(eave(hipNorthEast), eave(hipSouthEast), far, 0x586b70);
  mesh.quad(eave(hipSouthEast), eave(hipSouthWest), near, far, 0x78898a);
  for (const [a, b, low, high] of [[roof[13], roof[16], mainRoofHeight, scienceTwoAnnexEave],
    [roof[16], roof[21], eastRoofHeight, mainRoofHeight]] as const) {
    const { at, width } = wall(a, b);
    frontFace(at, mesh, 0, width, low, high, 0, brick);
  }
  mesh.box(frame(17.05, 562.05, southYaw), 0, mainRoofHeight, 0, 5.2, 20.3 - mainRoofHeight, 5.1, 0x657465);
  mesh.box(frame(29.56, 571.95, southYaw), 0, eastRoofHeight, 0, 2.5, 2.48, 2.7, 0x98988b);
}

function drawWestRecess(mesh: WorldMesh) {
  const { at, width } = westWall;
  const [left, right] = westMouth.map(p => Math.hypot(p.x - roof[8].x, p.z - roof[8].z));
  frontFace(at, mesh, 0, width, 2.72, mainRoofHeight, 0, brick);
  frontFace(at, mesh, 0, left, 0, 2.72, 0, brick);
  frontFace(at, mesh, right, width, 0, 2.72, 0, brick);
  frontFace(west, mesh, westPorch.l, westPorch.r, 0, 2.72, 0.045, 0x65554b);
  for (const [a, b] of [[westRecess[0], westRecess[1]], [westRecess[2], westRecess[3]]]) {
    const edge = wall(a, b);
    frontFace(edge.at, mesh, 0, edge.width, 0, 2.72, 0, 0x6e5248);
  }
}

export function drawScienceTwoBuilding(mesh: WorldMesh) {
  mesh.batch("solid", corner);
  drawScienceTwoRoofs(mesh);
  const boundary = openRing(roof);
  for (const [i, a] of boundary.entries()) {
    const edge = roof.indexOf(a);
    const b = boundary[(i + 1) % boundary.length];
    const { at, width } = wall(a, b);
    const height = edge >= 17 ? eastRoofHeight : edge >= 14 ? scienceTwoAnnexEave : mainRoofHeight;
    const rotaryGlass = edge >= 4 && edge <= 6;
    const connector = edge >= 10 && edge <= 13;
    if (rotaryGlass || connector) {
      const top = rotaryGlass ? glassTop : height;
      frontFace(at, mesh, 0, width, 0, top, 0, rotaryGlass ? 0x4b8d91 : 0x396b70);
      for (let y = 1.8; y < top - 0.1; y += 1.53)
        frontFace(at, mesh, 0, width, y, y + 0.038, -0.020, 0x47787a);
      if (connector && width > 3.5) for (const u of [width * 0.31, width * 0.67])
        frontFace(at, mesh, u, u + 0.060, 0, top, -0.028, 0x316264);
      if (rotaryGlass && width > 3.5) {
        // 1212020907 and 1212020904 both show narrow operable leaves
        // beside the central fold and along the right edge of the glazing.
        for (const u of [0.1, 0.48, width * 0.47, width * 0.57, width - 0.62, width - 0.09])
          frontFace(at, mesh, u, u + 0.058, 0, top, -0.039, 0x2d5457);
        mesh.box(at, width * 0.57, 0, -0.085, 0.15, top, 0.21, 0x43747b);
        for (const [left, row] of [[width * 0.47, 6], [width - 0.62, 8]]) {
          const sill = 1.8 + row * 1.53, right = left + 0.48;
          frontFace(at, mesh, left, right, sill, sill + 1.53, -0.055, 0x243538);
          mesh.quad(at(left, sill + 0.15, -0.31), at(left, sill + 1.53, -0.064),
            at(right, sill + 1.53, -0.064), at(right, sill + 0.15, -0.31), 0x6c9da2);
        }
      }
      if (connector && edge === 13)
        mesh.quad(at(0, 3.1, -0.47), at(0, 7.3, -0.038), at(width, 7.3, -0.038), at(width, 3.1, -0.47), 0x55868a);
      continue;
    }
    if (edge === 8) drawWestRecess(mesh);
    else frontFace(at, mesh, 0, width, 0, height, 0, brick);
    // The rotary end and the west elevation have projecting stepped brick
    // piers. End the first two west piers above the existing recessed entry.
    if (edge === 3 || edge === 8) {
      const bays = edge === 3 ? [0.34, width - 0.34] :
        westBays.map((u, k) => k === 0 ? 0.36 : k === 2 ? westJamb + 0.23 : (westBays[k-1] + u) / 2);
      if (edge === 3) {
        for (const u of [width * 0.38, width * 0.62])
          mesh.box(at, u, 0, -0.056, 0.095, height - 1.2, 0.14, 0x805e53);
      }
      for (const u of bays) {
        const low = edge === 8 && u < westJamb ? 2.72 : 0;
        mesh.box(at, u, low, -0.041, 0.55, height - low, 0.088, 0x805e53);
        mesh.box(at, u, low, -0.11, 0.27, height - low, 0.12, 0x926f63);
      }
      if (edge === 8) {
        mesh.box(at, westJamb + 0.23, 0.06, -0.208, 0.116, height - 0.14, 0.146, 0x516162);
      }
    }
    if (edge === 15) {
      const u = width - 4.10;
      for (const y of [4.1, 7.45, 11.0, 14.45]) {
        mesh.quad(at(u-0.83,y,-0.024), at(u,y+0.55,-0.024), at(u+0.83,y,-0.024), at(u,y-0.55,-0.024), 0x75564d);
        mesh.quad(at(u-0.70,y,-0.032), at(u,y+0.46,-0.032), at(u+0.70,y,-0.032), at(u,y-0.46,-0.032), brick);
      }
    }
    if (![0, 8, 16, 19, 20, 21].includes(edge)) continue;
    const windows = edge === 8 ? westBays : Array.from({ length: Math.ceil((width - 3.29) / 3.63) }, (_, k) => 2 + k * 3.63);
    for (const [bay, u] of windows.entries()) {
      if (edge !== 8) frontFace(at, mesh, u - 1.67, u - 1.40, 0, height, -0.042, 0x7a594c);
      for (let row = 0; row < (height < 15 ? 4 : 5); row++) {
        if (edge === 8 && !row && bay < 2) continue;
        const y = 0.75 + row * 3.12;
        frontFace(at, mesh, u - 1.20, u + 1.20, y, y + 1.42, -0.032, 0xbdbbb0);
        frontFace(at, mesh, u - 1.14, u + 1.14, y + 0.07, y + 1.36, -0.041, 0x5e7981);
        frontFace(at, mesh, u - 0.039, u + 0.039, y + 0.07, y + 1.36, -0.049, 0xbdbbb0);
        if (edge === 8 && row > 0) {
          for (const offset of [-0.57, 0.57])
            frontFace(at, mesh, u + offset - 0.024, u + offset + 0.024, y + 0.07, y + 1.36, -0.059, 0xbdbbb0);
          if (row === 1 && bay === 1) {
            frontFace(at, mesh, u + 0.06, u + 1.14, y + 0.07, y + 1.36, -0.067, 0xcad3ca);
            frontFace(at, mesh, u + 0.78, u + 1.02, y + 1.03, y + 1.28, -0.075, 0x36433e);
          }
        }
        if (edge === 8 && row === 0) {
          for (let i = 1; i < 10; i++) {
            const bar = u - 1.15 + i * 0.23;
            frontFace(at, mesh, bar, bar + 0.033, y + 0.07, y + 1.36, -0.061, 0xb8bcb7);
          }
          frontFace(at, mesh, u - 1.14, u + 1.14, y + 1.04, y + 1.09, -0.066, 0xb8bcb7);
        }
      }
    }
  }
}

function paving(mesh: WorldMesh, at: Frame, { l, r, f, b, low, high }: Strip, color: number) {
  mesh.quad(at(l, low, f), at(l, high, b), at(r, high, b), at(r, low, f), color);
}

function doors(mesh: WorldMesh, at: Frame, u: number, v: number, y: number, w: number) {
  frontFace(at, mesh, u - w / 2, u + w / 2, y, y + 2.29, v, mullion);
  for (const side of [-1, 1]) {
    const center = u + side * w / 4;
    frontFace(at, mesh, center - w * 0.229, center + w * 0.229, y + 0.08, y + 1.96, v - 0.013, 0x314a46);
    frontFace(at, mesh, center - w * 0.229, center + w * 0.229, y + 2.02, y + 2.22, v - 0.016, 0x60736a);
    mesh.box(at, u + side * 0.095, y + 0.81, v - 0.02, 0.029, 0.28, 0.048, 0xbab6a3);
  }
}

function drawCurbDetails(mesh: WorldMesh) {
  // The reveal around the ramp is pale stone. Two small covers sit on
  // the flat landing to the sides, outside the inclined surface.
  for (const [l, r, u] of [[3.75, frontRamp.l, 4.64], [frontRamp.r, 9.70, 8.05]]) {
    mesh.quad(south(l, grade + 0.003, frontRamp.f), south(l, grade + 0.003, frontRamp.b),
      south(r, grade + 0.003, frontRamp.b), south(r, grade + 0.003, frontRamp.f), 0xcfc6b5);
    for (const [radius, dy, tone] of [[0.23, 0.006, 0x786555], [0.196, 0.008, 0x938272]]) {
      const ring = Array.from({ length: 14 }, (_, i) =>
        point(south, u + radius * Math.cos(i * Math.PI / 7), -1.48 + radius * Math.sin(i * Math.PI / 7)));
      mesh.floor(ring, grade + dy, tone);
    }
  }
  mesh.quad(south(0.25, 0.041, -3.50), south(0.25, 0.041, frontWalk.f),
    south(16, 0.041, frontWalk.f), south(16, 0.041, -3.50), 0xb7b4a8);
  for (let u = 0.25; u < 16; u += 1) {
    mesh.quad(south(u, 0.043, frontWalk.f - 0.01), south(u, grade, frontWalk.f - 0.01),
      south(u + 0.018, grade, frontWalk.f - 0.01), south(u + 0.018, 0.043, frontWalk.f - 0.01), 0x747875);
  }
  // Each reflector is anchored to the terrain at its own footprint.
  for (const post of scienceTwoCurbPosts) {
    mesh.batch("solid", post);
    const at = (y: number): Vertex => [post.x, y, post.z];
    if (post.bollard) {
      mesh.column(at(grade), at(0.83), post.radius, 0.095, 0x474c4e, 8);
      mesh.column(at(0.69), at(0.75), 0.098, 0.098, 0xc4c5b8, 8, false);
    } else {
      mesh.column(at(0.036), at(0.088), post.radius, 0.081, 0xb27243);
      mesh.column(at(0.088), at(0.515), 0.055, 0.047, 0xa65f38);
      for (const y of [0.31, 0.404]) mesh.column(at(y), at(y + 0.047), 0.053, 0.052, 0xc1bbaa, 6, false);
    }
  }
}

export function drawScienceTwoEntrance(mesh: WorldMesh) {
  mesh.batch("ground", corner);
  mesh.withPaving(scienceTwoRotaryAsphalt.paving, () =>
    mesh.floor(rotaryApron, rotaryApronY, scienceTwoRotaryAsphalt.color));
  mesh.withPaving(pavingAlong("brick", corner, far), () => paving(mesh, south, frontWalk, 0xbfbdb6));
  mesh.withPaving(pavingAlong("concrete", corner, far), () => paving(mesh, south, frontRamp, 0xd0c7b1));
  paving(mesh, south, frontPorch, 0xbeb7a5);
  mesh.quad(south(frontWalk.l, 0.025, frontWalk.f), south(frontWalk.l, grade, frontWalk.f),
    south(frontWalk.r, grade, frontWalk.f), south(frontWalk.r, 0.025, frontWalk.f), 0x95968a);
  mesh.quad(south(frontPorch.l, grade, frontPorch.f), south(frontPorch.l, porch, frontPorch.f),
    south(frontRamp.l, porch, frontPorch.f), south(frontRamp.l, grade, frontPorch.f), 0x9f9986);
  mesh.quad(south(frontRamp.r, grade, frontPorch.f), south(frontRamp.r, porch, frontPorch.f),
    south(frontPorch.r, porch, frontPorch.f), south(frontPorch.r, grade, frontPorch.f), 0x9f9986);

  drawCurbDetails(mesh);
  mesh.batch("solid", corner);
  // Low west planting below the brick pier, then the taller clipped
  // evergreen row behind the existing cycle shelter, clear of its racks.
  mesh.withFinish("greenery", () => {
    roundedCrown(mesh, south, [0.08, 0.65, 0.44], 0.96, 0.66, 0.81, 0.37, true);
    for (const u of [0.42, 1.29, 2.13, 2.96]) {
      roundedCrown(mesh, south, [u, 0.23, 0.04], 0.64, 0.24, 0.36, u, true);
    }
    for (const [u, height] of [[10.9, 2.7], [12.52, 3.32], [14.4, 3.61], [16.28, 3.05]]) {
      roundedCrown(mesh, south, [u, height * 0.52, 0.85], 1.01, height * 0.5, 0.87, u, true);
      roundedCrown(mesh, south, [u, 0.52, 0.12], 1.21, 0.58, 0.59, u, true);
    }
  });
  const { u: board, v, width, depth } = directory;
  mesh.box(south, board, 0, v, 0.053, 0.49, 0.05, 0x656c68);
  mesh.box(south, board, 0.47, v, width, 0.98, depth, 0x45628a);
  for (const y of [0.67, 0.81, 0.95, 1.09, 1.28])
    frontFace(south, mesh, board - 0.18, board + 0.18, y, y + 0.025, v - depth / 2 - 0.008, 0xadc3c9);
  const d = southOpening.wall;
  mesh.box(south, (southOpening.left + southOpening.right) / 2, 0, d + 1.30,
    southOpening.right - southOpening.left, 2.72, 2.54, 0x514e48);
  mesh.box(south, 6.72, 2.63, (d - 0.84) / 2, 6.02, 0.68, d + 0.84, slate);
  frontFace(south, mesh, 3.71, 9.73, 3.24, 3.31, -0.855, 0x777f7b);
  // 1212020907 and 1212021081: both fascias have horizontal seams
  // bracketing the name. Keep the vertical joints outside the letters.
  for (const y of [2.8, 3.2])
    frontFace(south, mesh, 3.71, 9.73, y, y + 0.016, -0.854, 0x464c4d);
  for (const u of [5.44, 8.0])
    frontFace(south, mesh, u, u + 0.018, 2.64, 3.3, -0.858, 0x464c4d);
  for (const u of [5.24, 6.72, 8.20]) {
    mesh.quad(south(u - 0.09, 2.613, 0.08), south(u - 0.09, 2.613, 0.26),
      south(u + 0.09, 2.613, 0.26), south(u + 0.09, 2.613, 0.08), 0xe6e2d1);
  }
  for (const u of frontPosts) mesh.column(south(u, porch, -0.27), south(u, 2.64, -0.27), 0.28, 0.28, 0x55564e, 9, false);
  doors(mesh, south, frontU, d - 0.041, porch, 3.19);
  // Fixed glazing on both sides of the doors has a continuous pale rail
  // and silver stiles. The left pane is narrower at the ramp offset.
  for (const [l, r] of [[4.18, 4.775], [7.965, 9.26]]) {
    frontFace(south, mesh, l, r, porch + 0.04, 2.50, d - 0.05, 0x314a46);
    for (const u of [l, r])
      frontFace(south, mesh, u - 0.022, u + 0.022, porch, 2.52, d - 0.073, 0xa1a99f);
  }
  frontFace(south, mesh, 4.18, 9.26, porch + 1.96, porch + 2.05, d - 0.079, 0xbbbdb1);
  frontFace(south, mesh, 4.18, 9.26, 2.47, 2.53, d - 0.079, 0xc3c5b9);

  mesh.batch("ground", westCorner);
  paving(mesh, west, westApron, 0x707574);
  mesh.batch("solid", westCorner);
  mesh.box(west, -0.605, sideBase, (westStep.f + westPorch.b) / 2, 7.57, westStep.low - sideBase,
    westPorch.b - westStep.f, 0xa5a394);
  mesh.box(west, -0.605, westStep.low, (westPorch.f + westPorch.b) / 2, 7.57, sideTop - westStep.low,
    westPorch.b - westPorch.f, 0xb2ad9c);
  mesh.box(west, -0.61, 2.59, -0.66, 7.58, 0.70, 1.56, slate);
  drawOutdoorUnit(mesh, west, 2.23, 3.29, -0.58);
  for (const y of [2.74, 3.13])
    frontFace(west, mesh, -4.4, 3.18, y, y + 0.016, -1.455, 0x464c4d);
  for (const u of [-3.86, -1.96, 0.72, 2.55])
    frontFace(west, mesh, u, u + 0.023, 2.59, 3.29, -1.46, 0x464c4d);
  for (const u of westPosts) mesh.box(west, u, sideTop, -0.94, 0.56, 2.35, 0.56, brick);
  frontFace(west, mesh, -4.39, -0.02, sideTop, 2.60, 0.018, 0x665d50);
  doors(mesh, west, westDoorU, -0.041, sideTop, 2.60);
  doors(mesh, west, -2.99, -0.041, sideTop, 2.28);
}
