import geometry from "./campus-geometry.json";
import type { WorldPoint } from "./campusWorld";
import { artDesignBodyHeight, artDesignEastWall, artDesignSouthWall, artDesignSouthwestWall } from "./artDesignGeometry";
import { frontFace } from "./campusLandmarks";
import { greenhouseMain } from "./greenhouseGeometry";
import { pavingAlong, type Paving } from "./pavementFinish";
import { terrainHeight } from "./terrain";
import type { WorldLabel } from "./worldLabels";
import { roundedCrown } from "./eastPlanting";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// Official campus photographs 22 and 38 identify the buildings. The June 2026
// Kakao panoramas 1212021145/1212021272 and 1212020756 locate the doors on the
// mapped façades. The 2025 close view 1198345641, pan 208, shows the low ramp
// mouth beside the gym stairs. Dimensions and risers are photographic fits.
const gymWay = geometry.buildings.find(b => b.id === 1535572116)!.nodes;
const [, eastX, eastZ] = gymWay[1], [, westX, westZ] = gymWay[2];
const [houseWest, houseEast] = greenhouseMain.points;

function facade(x: number, z: number, dx: number, dz: number, offset = 0) {
  const yaw = -Math.atan2(dz, dx), c = Math.cos(yaw), s = Math.sin(yaw);
  const [ox, , oz] = frame(x, z, yaw)(offset, 0, 0);
  const at = frame(ox, oz, yaw);
  return {
    at, yaw,
    point(u: number, v: number) {
      const [px, , pz] = at(u, 0, v);
      return { x: px, z: pz };
    },
    local(px: number, pz: number) {
      return [(px - ox) * c - (pz - oz) * s, (px - ox) * s + (pz - oz) * c];
    },
  };
}

const sports = facade((eastX + westX) / 2, (eastZ + westZ) / 2, westX - eastX, westZ - eastZ);
// The photographed entrance occupies the right side of the brick elevation.
const greenhouse = facade(houseWest.x, houseWest.z, houseEast.x - houseWest.x, houseEast.z - houseWest.z, 10.7);
const [artSouthWest, artSouthEast] = artDesignSouthWall;
const [artGableSouth, artGableNorth] = artDesignEastWall;
const [artAnnexWest, artAnnexEast] = artDesignSouthwestWall;
const artFrontHalfWidth = Math.hypot(artSouthEast.x - artSouthWest.x, artSouthEast.z - artSouthWest.z) / 2;
const artEntranceOffset = artFrontHalfWidth + 0.55;
const artVestibuleHalfWidth = 2.65;
// IF-101 places the vestibule in the center and the side doors near the ends
// of their stair and annex walls. The three walls come from the VWorld ring.
const art = facade(artSouthWest.x, artSouthWest.z,
  artSouthEast.x - artSouthWest.x, artSouthEast.z - artSouthWest.z, artEntranceOffset);
const artEast = facade(artGableSouth.x, artGableSouth.z,
  artGableNorth.x - artGableSouth.x, artGableNorth.z - artGableSouth.z, 1.82);
const artWest = facade(artAnnexWest.x, artAnnexWest.z,
  artAnnexEast.x - artAnnexWest.x, artAnnexEast.z - artAnnexWest.z, 3.6);
// The public GIS rectangle bounds the hall and projects through the four corner
// towers. LoD4 and the school aerial distinguish the notches between the towers
// and a lower flat section at both ends of the red vault.
const gymEast = -22.37, gymWest = 15.25, gymDepth = 58.64, towerWidth = 6.05;
const towerFront = -2.25, towerBack = gymDepth + 1.54, towerDepth = 5.35;
const gymEave = 10.55, gymRidge = 13.15, vaultFront = 10.4, vaultBack = 47.2;
export const sportsBuilding = {
  id: 1535572116, height: gymRidge,
  points: [
    [gymEast, towerFront], [gymEast + towerWidth, towerFront], [gymEast + towerWidth, 0],
    [gymWest - towerWidth, 0], [gymWest - towerWidth, towerFront], [gymWest, towerFront],
    [gymWest, towerBack], [gymWest - towerWidth, towerBack], [gymWest - towerWidth, gymDepth],
    [gymEast + towerWidth, gymDepth], [gymEast + towerWidth, towerBack], [gymEast, towerBack],
  ].map(([u, v]) => sports.point(u, v)),
};
const lower = 0.043;
type Flight = { left: number; right: number; bottom: number; top: number; count: number; rise: number };
const gymSteps: Flight = { left: -19.75, right: 5.9, bottom: -6.6, top: -3.05, count: 8, rise: 0.145 };
const houseSteps: Flight = { left: -2.35, right: 2.25, bottom: -3.05, top: -0.95, count: 6, rise: 0.142 };
const artSteps: Flight = { left: -3.55, right: 3.55, bottom: -3.75, top: -2.70, count: 3, rise: 0.14 };
const artEastSteps: Flight = { left: -0.84, right: 0.84, bottom: -1.56, top: -0.67, count: 3, rise: 0.13 };
const artWestSteps: Flight = { left: -0.73, right: 0.68, bottom: -1.20, top: -0.55, count: 2, rise: 0.13 };
// VR 23 and Kakao 1212021169. The stripe behind the blue bay leads
// between two beds to the white door in the stepped-back west wall.
const westApron = { left: -3.64, right: artWestSteps.right, front: -6.35, back: -2.62 };
const artBed = { left: -15.05, right: -5.38, front: -2.60, back: -0.04 };
const sideBed = { left: westApron.left, right: -0.92, front: westApron.back, back: -0.03 };
const signU = -12.94, signV = -1.72;
const gymDeck = lower + gymSteps.count * gymSteps.rise;
const houseDeck = lower + houseSteps.count * houseSteps.rise;
const artDeck = lower + artSteps.count * artSteps.rise;
const ramp = { low: 7.5, high: 18.0, front: -6.4, back: -3.8, end: 20.3 };
const houseRamp = { low: -9.57, high: -3.2, right: houseSteps.left, front: -2.56, back: -0.1, deck: houseDeck };
const artRamp = { low: -8.9, high: -5.12, right: artSteps.left, front: -4.63, back: -2.96, deck: artDeck };
const sportsDoor = sports.point(0, -0.53), greenhouseDoor = greenhouse.point(0, -0.53);
const artDoor = art.point(0, -1.27);
const gymDatum = terrainHeight(sportsDoor.x, sportsDoor.z);

function entrance(f: typeof sports, route: WorldPoint[], ahead = route[1]) {
  const start = route[0], door = route[route.length - 1];
  return { start: { ...start, yaw: Math.atan2(ahead.x - start.x, ahead.z - start.z), pitch: -0.02 },
    door, doorYaw: f.yaw, approach: route };
}
export const sportsEntrance = entrance(sports, [
  sports.point(0, -13), sports.point(0, -7.1), sports.point(0, -1.6), sportsDoor,
]);
export const greenhouseStairApproach = [
  greenhouse.point(-12.2, -3.9), greenhouse.point(-3.5, -3.7),
  greenhouse.point(0, -3.55), greenhouse.point(0, -1.34), greenhouseDoor,
];
// The south-facing annex ramp is visible below the window band in Kakao 1212021272.
const greenhouseRampToe = greenhouse.point(houseRamp.low, -1.6);
export const greenhouseEntrance = entrance(greenhouse, [
  greenhouseStairApproach[0], greenhouse.point(-11.5, -2.12), greenhouseRampToe,
  greenhouse.point(-3.0, -1.6), greenhouse.point(-2.75, -0.63), greenhouseDoor,
], greenhouseRampToe);
// Kakao 1212021165 and 1212021169 (June 2026) show the door below the
// tall central glazing. VR 23 also shows the rail and left-hand ramp mouth.
export const artDesignStairApproach = [
  art.point(0, -9.6), art.point(0, -4.25), art.point(0, -2.0), artDoor,
];
// S12 is part of the asphalt forecourt, not a strip through the handrail.
const artForecourt = { left: -10.9, right: artSteps.right, front: -9.8, back: artSteps.bottom - 0.8 };
export const artDesignFrontWalk = [
  art.point(-9.65, -9.6), art.point(-9.65, -6.25), art.point(0, -6.25), artDesignStairApproach[1],
];
// Look along the clear strip in front of the ramp. Facing the short
// first leg hides the vestibule, and aiming straight at it hits the rail.
export const artDesignEntrance = entrance(art, [
  art.point(-9.65, -5.62), art.point(-9.35, -3.75), art.point(-4.35, -3.75),
  art.point(-4.35, -1.86), art.point(0, -1.86), artDoor,
], art.point(0, -5.62));
// The short stair at the east gable appears in Kakao 1212021268 and the
// IF-101 plan; the west white door appears in VR 23 and Kakao 1212021169.
export const artDesignEastEntrance = entrance(artEast, [
  artEast.point(-1.10, -6.10), artEast.point(0, -2.4), artEast.point(0, -0.48),
]);
export const artDesignWestEntrance = entrance(artWest, [
  artWest.point(0, -6), artWest.point(0, -2.5), artWest.point(0, -0.43),
]);
export const sportsRampApproach = [sportsEntrance.start, sports.point(6.7, -8.5),
  sports.point(6.7, -6.95), sports.point(6.7, -5.11), sports.point(18.9, -5.11),
  sports.point(18.9, -3.10), sports.point(6.8, -3.10), sports.point(6.8, -1.85), sports.point(0, -1.85), sportsDoor];

function stairHeight(f: Flight, v: number) {
  const i = Math.floor((v - f.bottom) * f.count / (f.top - f.bottom));
  return lower + Math.max(0, Math.min(f.count, i + 1)) * f.rise;
}
function rampHeight(u: number) {
  const progress = Math.min(1, Math.max(0, (u - ramp.low) / (ramp.high - ramp.low)));
  return lower + (gymDeck - lower) * progress;
}
function sideRampHeight(r: typeof houseRamp, u: number) {
  return lower + (r.deck - lower) * Math.max(0, Math.min(1, (u - r.low) / (r.high - r.low)));
}
function withinSideRamp(r: typeof houseRamp, u: number, v: number, back: number) {
  return u >= r.low && u < r.right && v >= r.front && v <= (u >= r.high ? back : r.back);
}
function nominalGymHeight(u: number, v: number) {
  if (u < gymSteps.left || u > ramp.end || v < gymSteps.bottom - 1 || v > 0.08) return undefined;
  if (v >= gymSteps.top || (u >= ramp.high && v >= ramp.front)) return gymDeck;
  if (u >= gymSteps.right && v >= ramp.front && v <= ramp.back) return rampHeight(u);
  if (u >= gymSteps.right && v > ramp.back) return gymDeck;
  if (u < gymSteps.right && v >= gymSteps.bottom) return stairHeight(gymSteps, v);
  return lower;
}
function deckFraction(height: number) {
  return Math.max(0, Math.min(1, (height - lower) / (gymDeck - lower)));
}
export function sportsEntranceHeight(x: number, z: number) {
  const [u, v] = sports.local(x, z);
  const height = nominalGymHeight(u, v);
  if (height !== undefined)
    return height + (gymDatum - terrainHeight(x, z)) * deckFraction(height);
}
export function greenhouseEntranceHeight(x: number, z: number) {
  const [u, v] = greenhouse.local(x, z);
  if (withinSideRamp(houseRamp, u, v, -0.1)) return sideRampHeight(houseRamp, u);
  if (u >= houseSteps.left && u <= houseSteps.right && v >= houseSteps.bottom && v < 0.08)
    return stairHeight(houseSteps, v);
  if (u >= -13 && u <= houseRamp.low && v >= houseSteps.bottom && v <= -0.1) return lower;
  if (u >= -13 && u <= houseSteps.right && v >= -4.95 && v <= houseSteps.bottom) return lower;
}
export function artDesignEntranceHeight(x: number, z: number) {
  const [u, v] = art.local(x, z);
  if (withinSideRamp(artRamp, u, v, -0.79)) return sideRampHeight(artRamp, u);
  if (u >= artForecourt.left && u <= artForecourt.right && v >= artForecourt.front && v <= artForecourt.back) return lower;
  if (u >= -10.9 && u <= artRamp.low && v >= -5.95 && v <= artRamp.back) return lower;
  if (u >= artSteps.left && u <= artSteps.right && v >= artSteps.bottom - 0.8 && v <= -0.72)
    return stairHeight(artSteps, v);
  for (const [side, steps] of [[artEast, artEastSteps], [artWest, artWestSteps]] as const) {
    const [along, out] = side.local(x, z);
    if (along >= steps.left && along <= steps.right && out >= -2.62 && out <= 0)
      return stairHeight(steps, out);
    if (side === artWest && along >= westApron.left && along <= westApron.right &&
      out >= westApron.front && out <= westApron.back) return lower;
  }
}

function rectangle(f: typeof sports, a: number, b: number, near: number, far: number) {
  return { points: [f.point(a, near), f.point(b, near), f.point(b, far), f.point(a, far)] };
}
// The three clipped shrubs flank the paved approach in 1212021145/1212021272.
const houseShrubs = [
  { u: -10.6, v: -5.2, radius: 0.81, height: 1.63 },
  { u: -3.95, v: -5.8, radius: 1.08, height: 2.15 },
  { u: 3.7, v: -4.72, radius: 1.04, height: 2.22 },
];
export const surveyedEntranceFootprints = [
  rectangle(sports, ramp.low, ramp.end, ramp.front - 0.16, ramp.front),
  rectangle(sports, ramp.low, ramp.high - 0.1, ramp.back, ramp.back + 0.19),
  ...[-5.42, 5.42].map(u => rectangle(sports, u - 0.19, u + 0.19, -2.95, -2.55)),
  rectangle(greenhouse, houseRamp.low + 0.24, houseRamp.high, houseRamp.front - 0.055, houseRamp.front + 0.055),
  rectangle(art, artRamp.low + 0.20, artRamp.right, artRamp.front - 0.055, artRamp.front + 0.055),
  rectangle(art, -artVestibuleHalfWidth, artVestibuleHalfWidth, -0.81, -0.01),
  rectangle(art, artBed.left, artBed.right, artBed.front, artBed.back),
  rectangle(artWest, sideBed.left, sideBed.right, sideBed.front, sideBed.back),
  ...houseShrubs.map(({ u, v, radius }) => {
    const r = radius * 0.66;
    return rectangle(greenhouse, u - r, u + r, v - r, v + r);
  }),
];

function label(f: typeof art, text: string, u: number, y: number, v: number, width: number, height: number, color: string): WorldLabel {
  return { text, center: f.at(u, y, v), right: [Math.cos(f.yaw), -Math.sin(f.yaw)],
    groundAnchor: f.point(0, 0), width, height, color, font: "sans-serif" };
}
export const surveyedEntranceLabels: WorldLabel[] = [
  ...["체","육","관"].map((text,i) => label(sports,text,-5.42,4.56-i*0.47,-2.98,0.27,0.28,"#333a37")),
  label(art,"23",-13.67,10.78,-0.15,0.74,0.55,"#efc737"),
  label(art,"아트&디자인관",-11.01,10.90,-0.15,4.15,0.37,"#e8e4d7"),
  label(art,"Art & Design Hall",-11.01,10.54,-0.15,4.10,0.22,"#deddd2"),
  label(art,"P",signU,2.02,signV-0.084,0.49,0.36,"#fafdf6"),
  label(art,"Art is Life",-0.86,2.16,-0.96,0.72,0.19,"#e7e6db"),
];

function platform(mesh: WorldMesh, at: Frame, a: number, b: number, near: number, far: number, height: number, color: number) {
  mesh.quad(at(a, height, near), at(a, height, far), at(b, height, far), at(b, height, near), color);
}
function flight(mesh: WorldMesh, at: Frame, steps: Flight) {
  const run = (steps.top - steps.bottom) / steps.count;
  for (let i = 0; i < steps.count; i++) {
    const near = steps.bottom + i * run, y = lower + (i + 1) * steps.rise;
    frontFace(at, mesh, steps.left, steps.right, y - steps.rise, y, near, 0xa5a098);
    platform(mesh, at, steps.left, steps.right, near, near + run, y, 0xd0c9bb);
  }
  for (const u of [steps.left, steps.right]) {
    for (let i = 0; i < steps.count; i++) {
      const near = steps.bottom + i * run, y = lower + (i + 1) * steps.rise;
      mesh.quad(at(u, lower, near), at(u, y, near), at(u, y, near + run), at(u, lower, near + run), 0xb5b0a7);
    }
  }
}
function sideRamp(mesh: WorldMesh, at: Frame, r: typeof houseRamp, upperBack: number, paving: Paving) {
  const { low, high, right, front, back, deck } = r;
  mesh.withPaving(paving, () => {
    mesh.quad(at(low,lower,front),at(low,lower,back),at(high,deck,back),at(high,deck,front),0xc6c1b4);
    platform(mesh,at,high,right,front,upperBack,deck,0xcfb9a4);
  });
  mesh.triangle(at(low,lower,front),at(high,deck,front),at(high,lower,front),0xb3ada2);
  mesh.quad(at(high,lower,front),at(high,deck,front),at(right,deck,front),at(right,lower,front),0xb3ada2);
  const mouth = low + 0.25, edge = front - 0.025;
  for (const [a, b] of [[mouth, high], [high, right]]) {
    mesh.quad(at(a,sideRampHeight(r,a)+0.88,edge),at(a,sideRampHeight(r,a)+0.92,edge),
      at(b,deck+0.92,edge),at(b,deck+0.88,edge),0xcdcfc8);
  }
  for (let u = mouth; u < right; u += 0.76) {
    const y = sideRampHeight(r, u);
    frontFace(at, mesh, u, u + 0.046, y, y + 0.92, edge, 0xc4c8c0);
  }
}
function doubleDoor(mesh: WorldMesh, at: Frame, half: number, sill: number, top: number) {
  const metal = 0xb2b9b4;
  frontFace(at, mesh, -half - 0.09, half + 0.09, sill, top, -0.086, metal);
  frontFace(at, mesh, -half, half, sill, top - 0.09, -0.105, 0x324d50);
  frontFace(at, mesh, -half, half, top - 0.62, top - 0.56, -0.119, metal);
  frontFace(at, mesh, -0.032, 0.032, sill, top - 0.62, -0.122, metal);
  for (const u of [-0.12, 0.12]) frontFace(at, mesh, u - 0.017, u + 0.017, sill + 0.78, sill + 1.27, -0.15, metal);
}

export function drawSportsBuilding(mesh: WorldMesh) {
  const { at } = sports, width = gymWest - gymEast;
  mesh.batch("solid", sports.point(0, 0));
  mesh.box(at, (gymEast + gymWest) / 2, 0, gymDepth / 2, width, gymEave, gymDepth, 0xd9dbd5);
  platform(mesh, at, gymEast, gymWest, 0, vaultFront, gymEave + 0.014, 0x94b7aa);
  platform(mesh, at, gymEast, gymWest, vaultBack, gymDepth, gymEave + 0.014, 0x94b7aa);
  // Blue-green glazing on the hall's long walls under the shallow red vault.
  for (const u of [gymEast - 0.02, gymWest + 0.02]) {
    for (let v = 6; v < gymDepth - 1; v += 6.5) {
      const end = Math.min(gymDepth - 0.5, v + 6.2);
      for (const [h, top] of [[3.25, 6.43], [6.59, gymEave - 0.36]]) {
        mesh.quad(at(u, h, v), at(u, top, v), at(u, top, end), at(u, h, end), 0x638e8d);
      }
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = gymEast + width * i / 12, b = a + width / 12;
    const y = gymEave + Math.sin(i * Math.PI / 12) * (gymRidge - gymEave);
    const next = gymEave + Math.sin((i + 1) * Math.PI / 12) * (gymRidge - gymEave);
    mesh.quad(at(a,y,vaultFront), at(a,y,vaultBack), at(b,next,vaultBack), at(b,next,vaultFront), 0xba7569);
    for (const v of [vaultFront, vaultBack]) {
      mesh.quad(at(a,gymEave,v), at(a,y,v), at(b,next,v), at(b,gymEave,v), 0xb5b6b0);
    }
  }
  drawSportsTowers(mesh);
  const eastGlass = gymEast + towerWidth, westGlass = gymWest - towerWidth;
  frontFace(at, mesh, eastGlass, westGlass, 6.35, gymEave - 0.25, -0.04, 0x507d8c);
  frontFace(at, mesh, eastGlass, westGlass, gymEave - 0.25, gymEave, -0.046, 0x8eaca1);
  for (let u = eastGlass + 1.7; u < westGlass; u += 2.7)
    frontFace(at, mesh, u, u + 0.075, 6.35, gymEave - 0.25, -0.052, 0x869d9e);
  frontFace(at, mesh, eastGlass, westGlass, 8.25, 8.31, -0.054, 0x8c9e9c);
  for (const [a,b] of [[eastGlass + 0.5,-6.2],[6.2,westGlass - 0.5]]) {
    frontFace(at, mesh, a, b, 2.05, 5.65, -0.051, 0x6c8787);
  }
  frontFace(at, mesh, -5.18, 5.18, gymDeck, 5.51, -0.06, 0x526b6c);
  // 1198345641 at 165°. A glazed sidelight and a transom continue on
  // both sides of the set of doors below the metal canopy.
  for (const side of [-1, 1]) {
    const inner = side < 0 ? -5.18 : 2.45;
    const outer = side < 0 ? -2.45 : 5.18;
    for (const y of [gymDeck + 0.19, 3.98, 4.54])
      frontFace(at, mesh, inner, outer, y, y + 0.058, -0.082, 0xb5c0bd);
    const u = 3.92 * side;
    frontFace(at, mesh, u - 0.036, u + 0.036, gymDeck, 5.46, -0.084, 0xb5c0bd);
  }
  doubleDoor(mesh, at, 2.39, gymDeck, 4.58);
  for (const u of [-5.42, 5.42]) mesh.box(at, u, gymDeck, -2.75, 0.38, 4.07, 0.40, 0xcacbc5);
  mesh.box(at, 0, gymDeck + 4.06, -2.98, 13.55, 0.31, 6.02, 0xbcc2c0);
  // The gym soffit is dark panelled metal with recess lights, visible
  // from the parking bays. Keep it above the existing stair and ramp.
  const ceiling = gymDeck + 4.044;
  platform(mesh, at, -6.72, 6.72, -5.94, -0.05, ceiling, 0x696f70);
  for (let u = -6; u <= 6; u += 1.5)
    platform(mesh, at, u - 0.014, u + 0.014, -5.94, -0.05, ceiling - 0.009, 0x9fa5a3);
  for (const v of [-1.5, -3, -4.5]) {
    platform(mesh, at, -6.72, 6.72, v - 0.013, v + 0.013, ceiling - 0.009, 0x9fa5a3);
    for (const u of [-4.5, -1.5, 1.5, 4.5])
      platform(mesh, at, u - 0.073, u + 0.073, v - 0.073, v + 0.073, ceiling - 0.021, 0xede9d6);
  }
  for (const u of [-1.22, 1.22])
    frontFace(at, mesh, u - 0.033, u + 0.033, gymDeck, 4.02, -0.128, 0x98a7a5);
  sportsForecourt(mesh);
}

function drawSportsTowers(mesh: WorldMesh) {
  const { at } = sports;
  for (const [left, side] of [[gymEast, gymEast - 0.015], [gymWest - towerWidth, gymWest + 0.015]]) {
    for (const front of [towerFront, towerBack - towerDepth]) {
      const center = front + towerDepth / 2;
      mesh.box(at, left + towerWidth / 2, 0, center, towerWidth, gymRidge - 0.14, towerDepth, 0xdfe0dc);
      mesh.box(at, left + towerWidth / 2, gymRidge - 0.14, center, towerWidth + 0.12, 0.14, towerDepth + 0.12, 0xf0efe3);
      mesh.quad(at(side, 1.03, front + 0.18), at(side, gymRidge - 1.85, front + 0.18),
        at(side, gymRidge - 1.85, front + 1.75), at(side, 1.03, front + 1.75), 0x517c8c);
      for (let y = 1.23; y < gymRidge - 1; y += 0.90) {
        frontFace(at, mesh, left + 0.02, left + towerWidth - 0.02, y, y + 0.015, front - 0.003, 0xb7bab4);
      }
    }
  }
}

function sportsForecourt(mesh: WorldMesh) {
  // The asphalt is on the sloping DEM. Drape the paint and use that same datum
  // for the stair/ramp vertices as walkingGroundHeight uses for the camera.
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", sports.point(0, -26)), () =>
    platform(mesh, sports.at, -21, 20.6, -26, -5.9, 0.031, 0x777b78));
  for (const v of [-7.76, -6.72]) platform(mesh, sports.at, -6.45, 7.4, v, v + 0.11, 0.045, 0xe4e2d8);
  for (let u = -6.4; u <= 7.4; u += 0.88)
    platform(mesh, sports.at, u, u + 0.1, -7.76, -6.61, 0.046, 0xe4e2d8);
  for (let u = -6.1; u < 7.3; u += 1.43) {
    mesh.quad(sports.at(u, 0.046, -9.23), sports.at(u+0.71, 0.046, -8.05),
      sports.at(u+1.08, 0.046, -8.05), sports.at(u+0.37, 0.046, -9.23), 0xe8bc42);
  }
  const anchor = sports.point(0, 0), base = terrainHeight(anchor.x, anchor.z);
  mesh.batch("solid", anchor);
  const at: Frame = (u, y, v) => {
    const [x, , z] = sports.at(u, 0, v);
    const ground = terrainHeight(x, z);
    return [x, y + ground + (gymDatum - ground) * deckFraction(y) - base, z];
  };
  const slabs = pavingAlong("slab", sports.point(0, gymSteps.bottom), sports.point(0, gymSteps.top));
  mesh.withPaving(slabs, () => {
    flight(mesh, at, gymSteps);
    platform(mesh, at, gymSteps.left, ramp.end, gymSteps.top, 0, gymDeck, 0xc5c0b7);
    platform(mesh, at, gymSteps.right, ramp.end, ramp.back, gymSteps.top, gymDeck, 0xc5c0b7);
    platform(mesh, at, ramp.high, ramp.end, ramp.front, ramp.back, gymDeck, 0xc5c0b7);
  });
  mesh.withPaving(pavingAlong("tactileDots", sports.point(0, -3), sports.point(0, -2)), () =>
    platform(mesh, at, -2.54, 2.54, gymSteps.top + 0.16, gymSteps.top + 0.45, gymDeck + 0.008, 0xe1b74e));
  const rampFinish = pavingAlong("concrete", sports.point(ramp.low, ramp.front), sports.point(ramp.high, ramp.front));
  mesh.withPaving(rampFinish, () => {
    mesh.quad(at(ramp.low,lower,ramp.front), at(ramp.low,lower,ramp.back),
      at(ramp.high,gymDeck,ramp.back), at(ramp.high,gymDeck,ramp.front), 0xd1ccc0);
    platform(mesh, at, gymSteps.right, ramp.low, ramp.front, ramp.back, lower, 0xd1ccc0);
  });
  for (const [v, thickness, end, y0, y1] of [
    [ramp.front, -0.16, ramp.end, lower + 0.58, gymDeck + 0.35],
    [ramp.back, 0.19, ramp.high - 0.1, gymDeck + 0.42, gymDeck + 0.42],
  ]) {
    mesh.quad(at(ramp.low,lower,v), at(ramp.low,y0,v), at(end,y1,v), at(end,lower,v), 0xb7b5ac);
    mesh.quad(at(ramp.low,lower,v+thickness), at(ramp.low,y0,v+thickness), at(end,y1,v+thickness), at(end,lower,v+thickness), 0xc7c4ba);
    mesh.quad(at(ramp.low,y0,v), at(ramp.low,y0,v+thickness), at(end,y1,v+thickness), at(end,y1,v), 0xd9d6cb);
    mesh.quad(at(ramp.low,lower,v), at(ramp.low,lower,v+thickness), at(ramp.low,y0,v+thickness), at(ramp.low,y0,v), 0xc7c4ba);
  }
  for (let i=0; i<=3; i++) {
    const v = gymSteps.bottom + (gymSteps.top-gymSteps.bottom)*i/3, base = stairHeight(gymSteps,v);
    mesh.box(at,-2.6,base,v,0.052,0.86,0.052,0xacb5b4);
  }
  mesh.quad(at(-2.6,lower+1.0,gymSteps.bottom), at(-2.6,lower+1.06,gymSteps.bottom),
    at(-2.6,gymDeck+0.90,gymSteps.top), at(-2.6,gymDeck+0.84,gymSteps.top),0xb7bfbe);
}

export function drawGreenhouseEntrance(mesh: WorldMesh, wallHeight: number) {
  const { at } = greenhouse;
  // The west lane reaches a narrow apron across the front of the steps. The
  // planted lawn in front of the glazed growing range does not carry a path.
  mesh.withPaving(pavingAlong("concrete", greenhouse.point(-13, -4.95)), () => {
    platform(mesh, at, -13, houseSteps.right, -4.95, houseSteps.bottom, lower, 0xa9a298);
    platform(mesh, at, -13, houseRamp.low, houseSteps.bottom, houseRamp.back, lower, 0xa9a298);
  });
  const stone = pavingAlong("slab", greenhouse.point(0, 0), greenhouse.point(0, 1));
  sideRamp(mesh, at, houseRamp, -0.1, stone);
  mesh.withPaving(stone, () => {
    flight(mesh, at, houseSteps);
    platform(mesh, at, houseSteps.left, houseSteps.right, houseSteps.top, 0, houseDeck, 0xccc7bc);
  });
  for (const u of [houseSteps.left, houseSteps.right])
    mesh.quad(at(u, 0, houseSteps.top), at(u, houseDeck, houseSteps.top), at(u, houseDeck, 0), at(u, 0, 0), 0xb8b2a8);
  const aboveCanopy = (y: number) => 3.48 + (y - 3.48) * (wallHeight - 3.48) / (10 - 3.48);
  for (const [a,b] of [[-9.8,-7.92],[-6.12,-4.24]]) {
    for (const y of [4.46, 7.42]) {
      frontFace(at, mesh, a-0.10, b+0.10, aboveCanopy(y-0.1), aboveCanopy(y+1.55), -0.05, 0xd7d8cd);
      frontFace(at, mesh, a, b, aboveCanopy(y), aboveCanopy(y+1.43), -0.07, 0x71949f);
      frontFace(at, mesh, a, b, aboveCanopy(y+0.73), aboveCanopy(y+0.78), -0.08, 0xc2c7c0);
      frontFace(at, mesh, (a+b)/2-0.035, (a+b)/2+0.035, aboveCanopy(y), aboveCanopy(y+1.43), -0.085, 0xc2c7c0);
      mesh.box(at, (a + b) / 2, aboveCanopy(y + 1.48), -0.107, b - a + 0.38, 0.15, 0.21, 0xe7e8de);
    }
  }
  frontFace(at, mesh,-9.9,-4.1,1.41,3.18,-0.05,0xe0e1d5);
  for (let i=0;i<6;i++)
    frontFace(at, mesh,-9.78+i*0.94,-8.92+i*0.94,1.51,3.04,-0.07,0x779ba2);
  // 1212021272 shows a centre rail across six lower lights, projecting
  // lintels and a pale return rising from the hood to the roof.
  mesh.box(at, -7, 3.14, -0.11, 6.06, 0.19, 0.22, 0xe7e8de);
  frontFace(at, mesh, -9.9, -4.1, 2.23, 2.32, -0.085, 0xe0e1d5);
  const glazingTop = aboveCanopy(9.67);
  for (const u of [-3.44, -2.86, -2.28, -1.70]) {
    frontFace(at, mesh, u, u + 0.155, 3.55, glazingTop, -0.066, 0x715348);
    frontFace(at, mesh, u + 0.155, u + 0.193, 3.55, glazingTop, -0.069, 0xc6987d);
  }
  frontFace(at, mesh,-1.25,1.9,3.55,glazingTop,-0.06,0x729b93);
  mesh.box(at, 3.32, 3.55, -0.41, 0.22, wallHeight - 3.55, 0.82, 0xd9dcd4);
  for (let y=4;y<glazingTop;y+=0.86) frontFace(at, mesh,-1.25,1.9,y,y+0.051,-0.074,0xb4c5b9);
  for (const u of [-0.55,0.25,1.05]) frontFace(at, mesh,u,u+0.053,3.55,glazingTop,-0.078,0xb4c5b9);
  doubleDoor(mesh, at, 0.87, houseDeck, 3.48);
  // Campus tour 22: the dark front glass extends either side of the doors.
  for (const [left, right] of [[-2.12, -0.96], [0.96, 1.91]]) {
    frontFace(at, mesh, left, right, houseDeck, 3.48, -0.06, 0x708889);
    frontFace(at, mesh, left + 0.07, right - 0.07, houseDeck + 0.1, 2.91, -0.081, 0x3e5c5c);
    frontFace(at, mesh, left + 0.07, right - 0.07, 2.98, 3.40, -0.081, 0x57777b);
  }
  // Kakao 1212021272, oblique west view: the pale metal hood projects
  // over the landing with an inclined fascia and a short solid return
  // between the entry glass and the lower greenhouse glazing.
  const left = -2.56, right = 2.36;
  for (const u of [left, right]) {
    mesh.quad(at(u,3.51,0),at(u,3.51,-1.93),at(u,4.25,-2.43),at(u,4.25,0),0xa0aaa9);
  }
  mesh.quad(at(left,3.51,0),at(right,3.51,0),at(right,3.51,-1.93),at(left,3.51,-1.93),0x909796);
  mesh.quad(at(left,4.25,0),at(right,4.25,0),at(right,4.25,-2.43),at(left,4.25,-2.43),0xd6dbd6);
  mesh.quad(at(left,3.51,-1.93),at(right,3.51,-1.93),at(right,4.25,-2.43),at(left,4.25,-2.43),0xc7d0ce);
  for (const u of [-1.33, -0.1, 1.13]) {
    mesh.quad(at(u,3.51,-1.94),at(u+0.024,3.51,-1.94),at(u+0.024,4.25,-2.44),at(u,4.25,-2.44),0x888b88);
  }
  frontFace(at, mesh, 1.92, 3.42, 0.12, 3.55, -0.10, 0xd7dcd7);
  for (const u of [2.02, 2.47, 2.92]) frontFace(at, mesh, u, u + 0.41, 2.48, 2.78, -0.115, 0x283534);
  frontFace(at, mesh, 2.87, 3.36, 1.32, 1.62, -0.115, 0x283534);
  for (const {u, v, radius, height} of houseShrubs) {
    mesh.withFinish("greenery", () => {
      roundedCrown(mesh, at, [u, height * 0.35, v], radius, height * 0.42, radius, u);
      roundedCrown(mesh, at, [u, height * 0.69, v], radius * 0.68, height * 0.36, radius * 0.7, v);
    });
  }
}

export function drawArtDesignEntrance(mesh: WorldMesh) {
  const { at } = art;
  // The upper glazing sits directly over the southern parking-court vestibule.
  frontFace(at, mesh, -artEntranceOffset, 2 * artFrontHalfWidth - artEntranceOffset, 0, artDesignBodyHeight, -0.018, 0x987b6b);
  // Four upper bays on each side of the three-panel central glazing.
  // The vestibule is offset east of the midpoint of the surveyed wall.
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    const u = i * (i > 0 ? 3.16 : 3.24);
    for (const y of [1.15, 5.15, 8.67]) {
      if (y === 1.15 && Math.abs(i) <= 1) continue;
      frontFace(at,mesh,u-1.23,u+1.23,y+1.47,y+1.62,-0.055,0xdad9cb);
      frontFace(at,mesh,u-1.20,u+1.20,y,y+1.47,-0.061,0x484f4e);
      frontFace(at,mesh,u-1.14,u+1.14,y+0.068,y+1.405,-0.071,0x739199);
      for (const divider of (y === 1.15 ? [0] : [-0.59, 0, 0.59]))
        frontFace(at,mesh,u+divider-0.029,u+divider+0.029,y,y+1.47,-0.077,0x484f4e);
      if (y === 1.15) frontFace(at, mesh, u-1.18, u+1.18, y+1.13, y+1.20, -0.081, 0x484f4e);
    }
  }
  frontFace(at,mesh,-1.45,1.45,4.35,10.23,-0.056,0x6a929f);
  for (const y of [4.85,6.32,7.8,9.27]) frontFace(at,mesh,-1.45,1.45,y,y+0.06,-0.069,0x43585d);
  for (const u of [-0.5,0.5]) frontFace(at,mesh,u,u+0.056,4.35,10.23,-0.071,0x43585d);
  // Two sets of projecting vents span the full glass bay, below the lintel.
  frontFace(at, mesh, -1.55, 1.55, 10.23, 10.39, -0.089, 0xdad9cb);
  for (const y of [4.85, 9.27]) {
    frontFace(at, mesh, -1.45, 1.45, y - 0.46, y, -0.084, 0x233431);
    for (const u of [-1.44, -0.48, 0.48]) {
      mesh.quad(at(u, y-0.30, -0.31), at(u, y, -0.093),
        at(u+0.93, y, -0.093), at(u+0.93, y-0.30, -0.31), 0x9fb4b2);
    }
  }
  const doorHead = 2.9;
  mesh.box(at,0,artDeck,-0.41,2 * artVestibuleHalfWidth,doorHead - artDeck,0.82,0x597272);
  const doorAt: Frame = (u,y,v) => at(u,y,v-0.82);
  doubleDoor(mesh,doorAt,1.87,artDeck,doorHead);
  // 1212021165 / 1212021169: the dark glazing continues round the
  // vestibule corners and along the recessed wall below a pale transom.
  const railLow = doorHead - 0.52, railHigh = doorHead - 0.43;
  for (const side of [-1, 1]) {
    const corner = side * (artVestibuleHalfWidth + 0.012);
    const l = side < 0 ? -4.45 : corner, r = side < 0 ? corner : 4.45;
    frontFace(at, mesh, l, r, artDeck, doorHead, -0.07, 0x343f43);
    frontFace(at, mesh, l, r, railLow, railHigh, -0.092, 0xc5c6bb);
    frontFace(at, mesh, l, r, doorHead, doorHead + 0.1, -0.12, 0xd2cfc1);
    frontFace(at, mesh, side * 3.56 - 0.023, side * 3.56 + 0.023, artDeck, doorHead, -0.11, 0x777a72);
    mesh.quad(at(corner, artDeck, -0.948), at(corner, doorHead, -0.948),
      at(corner, doorHead, -0.07), at(corner, artDeck, -0.07), 0x36484a);
    const edge = corner + side * 0.012;
    mesh.quad(at(edge, railLow, -0.948), at(edge, railHigh, -0.948),
      at(edge, railHigh, -0.07), at(edge, railLow, -0.07), 0xc5c6bb);
  }
  for (const u of [-artVestibuleHalfWidth + 0.035, -1.82, -0.94, 0.94, 1.82, artVestibuleHalfWidth - 0.035])
    frontFace(doorAt, mesh, u - 0.032, u + 0.032, artDeck, doorHead, -0.129, 0x403f38);
  frontFace(doorAt, mesh, -artVestibuleHalfWidth, artVestibuleHalfWidth, railLow, railHigh, -0.134, 0xc5c6bb);
  mesh.box(at,0,2.96,-0.78,7.26,0.51,1.59,0x815d52);
  mesh.box(at,0,3.47,-0.82,7.33,0.08,1.67,0xc9c8ba);
  mesh.box(at,0,2.88,-0.85,7.38,0.08,1.72,0xd4cfc0);
  // June 2026 shows the post in the bed opposite the accessible bay,
  // in front of the first window rather than attached to the second.
  mesh.box(at, signU, 0.46, signV, 0.065, 1.3, 0.065, 0x989d94);
  mesh.box(at, signU, 1.29, signV, 0.87, 1.03, 0.085, 0x28688d);
  frontFace(at, mesh, signU - 0.43, signU + 0.43, 1.77, 1.82, signV - 0.05, 0xd2e0d9);
  mesh.withPaving(pavingAlong("asphalt", artDesignWestEntrance.start), () =>
    platform(mesh, artWest.at, westApron.left, westApron.right, westApron.front, westApron.back, lower, 0x777b78));
  for (const [face, bed] of [[art, artBed], [artWest, sideBed]] as const) {
    const { left, right, front, back } = bed;
    mesh.box(face.at, (left + right) / 2, 0, (front + back) / 2, right - left, 0.39, back - front, 0x845a49);
    mesh.withFinish("greenery", () => {
      platform(mesh, face.at, left, right, front, back, 0.397, 0x859647);
      const count = Math.ceil((right - left) / 1.85), stride = (right - left) / count;
      for (let i = 0; i < count; i++) {
        roundedCrown(mesh, face.at, [left + (i + 0.5) * stride, 0.46, (front + back) / 2],
          stride * 0.61, face === artWest ? 0.55 : 0.23, 1.13, i, true);
      }
    });
  }
  for (const x of [-12.96, -9.72, -6.48]) {
    for (const y of [1.36, 1.56, 2.47]) frontFace(at, mesh, x - 1.2, x + 1.2, y, y + 0.024, -0.093, 0xbec2b4);
  }
  const stone = pavingAlong("slab", art.point(0, 0), art.point(0, 1));
  mesh.withPaving(stone, () => {
    flight(mesh, at, artSteps);
    platform(mesh,at,artSteps.left,artSteps.right,artSteps.top,-0.79,artDeck,0xcfb9a4);
  });
  mesh.withPaving(pavingAlong("asphalt", art.point(-10.9, -5.95)), () => {
    const { left, right, front, back } = artForecourt;
    platform(mesh,at,left,right,front,back,lower,0x777b78);
    platform(mesh,at,left,artRamp.low,back,artRamp.back,lower,0x777b78);
    platform(mesh,at,artSteps.left,artSteps.right,artSteps.bottom-0.8,artSteps.bottom,lower,0x777b78);
  });
  sideRamp(mesh, at, artRamp, -0.79, stone);
  mesh.withPaving(pavingAlong("tactileDots", art.point(0, 0), art.point(0, 1)), () => {
    platform(mesh,at,-1.62,1.62,artSteps.top+0.1,artSteps.top+0.39,artDeck+0.006,0xe3ba51);
    platform(mesh,at,-1.62,1.62,artSteps.bottom-0.54,artSteps.bottom-0.25,lower+0.006,0xe3ba51);
  });
  drawArtSideDoor(mesh, artEast, artEastSteps, 0x667778);
  drawArtSideDoor(mesh, artWest, artWestSteps, 0xc9c9bd);
}

export function drawArtDesignEastGlazing(mesh: WorldMesh) {
  // The June street view shows two narrow stacked window bands on the stair tower.
  const { at } = artEast;
  const bottom = 4.36, top = artDesignBodyHeight - 1.72;
  for (const u of [0, 3.78]) {
    frontFace(at, mesh, u - 0.42, u + 0.42, bottom, top, -0.041, 0x535b58);
    frontFace(at, mesh, u - 0.36, u + 0.36, bottom + 0.08, top - 0.06, -0.051, 0x6d8a93);
    for (let y = bottom + 0.91; y < top - 0.12; y += 0.91)
      frontFace(at, mesh, u - 0.40, u + 0.40, y, y + 0.065, -0.060, 0x4b5958);
    frontFace(at, mesh, u - 0.48, u + 0.48, top, top + 0.16, -0.076, 0xd1d1c3);
    for (const y of [bottom + 1.6, bottom + 3.48]) {
      frontFace(at, mesh, u - 0.36, u + 0.36, y, y + 0.2, -0.071, 0x283b3f);
    }
  }
}

function drawArtSideDoor(mesh: WorldMesh, f: typeof art, steps: Flight, glass: number) {
  const { at } = f;
  const deck = lower + steps.count * steps.rise, sill = 2.53;
  flight(mesh, at, steps);
  platform(mesh, at, steps.left, steps.right, steps.top, -0.008, deck, 0xcfc6b0);
  platform(mesh, at, steps.left, steps.right, -2.62, steps.bottom, lower, 0xa7a29a);
  frontFace(at, mesh, -0.60, 0.59, deck, sill, -0.043, 0xb7bcb0);
  frontFace(at, mesh, -0.516, 0.509, deck + 0.035, sill - 0.08, -0.058, glass);
  frontFace(at, mesh, 0.33, 0.364, deck + 0.77, deck + 1.06, -0.067, 0x9f9b8e);
  if (f === artEast) {
    mesh.box(at, 0, sill, -0.38, 1.73, 0.13, 0.76, 0xaebfbb);
    frontFace(at, mesh, -0.55, 0.55, sill - 0.36, sill - 0.32, -0.075, 0xa8b0a9);
  } else {
    mesh.box(at, 0, sill, -0.19, 1.52, 0.11, 0.38, 0xd0c9b6);
    // The west door has an opaque leaf against a narrow brick return.
    frontFace(at, mesh, -0.76, -0.61, deck, sill, -0.059, 0x774e42);
    frontFace(at, mesh, 0.60, 0.75, deck, sill, -0.059, 0x774e42);
    frontFace(at, mesh, -0.51, 0.5, deck, deck + 0.14, -0.078, 0xa4a69e);
  }
}
