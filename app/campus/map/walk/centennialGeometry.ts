import type { WorldPoint } from "./campusWorld";
import { frame } from "./worldMesh";

// GIS건물통합정보 (dt_d010, 2026-11-06). The mapped perimeter includes both
// registered buildings and their outer colonnades. The canopy has its own ring.
export const centennialBuildingId = 381133968;
const ring = [
  [-214.63, 493.69], [-180.18, 506.24], [-190.70, 535.31], [-167.84, 543.91],
  [-147.10, 486.13], [-204.83, 464.79], [-206.21, 468.63], [-213.06, 465.69],
  [-239.68, 484.51], [-227.21, 502.44],
] as const;
export const centennialBuildingOutline: WorldPoint[] = ring.map(([x, z]) => ({ x, z }));
const [insideWest, insideEast, innerRear, rearEast, frontEast, frontWest, wingCorner] = centennialBuildingOutline;

// The public LoD4 roofs have nearly the same absolute height for both
// buildings. Use the flat forecourt as a common local datum. Storeys are
// independent per BLCM entries 11350-1045 and 11350-100181525.
export const centennialBuildingHeight = 15.82;
export const centennialWestWingHeight = 11.9;
export const centennialHeadhouseHeight = 19.45;
const yawOf = (left: WorldPoint, right: WorldPoint) => -Math.atan2(right.z - left.z, right.x - left.x);
const distance = (a: WorldPoint, b: WorldPoint) => Math.hypot(b.x - a.x, b.z - a.z);
export const centennialSouthAxis = {
  x: (frontWest.x + frontEast.x) / 2, z: (frontWest.z + frontEast.z) / 2, yaw: yawOf(frontWest, frontEast),
  width: distance(frontWest, frontEast), canopyWidth: 22.5, canopyFront: -5.92, glassDepth: 4.24,
};
const northBearing = yawOf(insideEast, insideWest);
const [northX, , northZ] = frame(insideEast.x, insideEast.z, northBearing)(4.9, 0, 0);
export const centennialNorthAxis = { x: northX, z: northZ, yaw: northBearing };
const eastBearing = yawOf(frontEast, rearEast);
const eastFrame = frame(frontEast.x, frontEast.z, eastBearing);
const [eastX, , eastZ] = eastFrame(38.6, 0, 1.85);
export const centennialEastAxis = {
  x: eastX, z: eastZ, yaw: eastBearing, doorStation: 38.6, eaveWidth: distance(frontEast, rearEast),
  wallInset: 1.85, linkFrom: 28.35, linkTo: 32.35, linkClearance: 8.25,
};

const eastPoint = (u: number, v: number) => {
  const [x, , z] = eastFrame(u, 0, v);
  return { x, z };
};
const front = frame(centennialSouthAxis.x, centennialSouthAxis.z, centennialSouthAxis.yaw);
const [westGlassX, , westGlassZ] = front(-centennialSouthAxis.width / 2, 0, centennialSouthAxis.glassDepth);
const [eastGlassX, , eastGlassZ] = front(centennialSouthAxis.width / 2 - centennialEastAxis.wallInset, 0, centennialSouthAxis.glassDepth);
const { eaveWidth, linkFrom, linkTo, wallInset } = centennialEastAxis;
export const centennialBodyFootprint = {
  points: [
    insideWest, insideEast, innerRear, rearEast, eastPoint(eaveWidth - 2.2, 0),
    eastPoint(eaveWidth - 2.2, wallInset), eastPoint(linkTo, wallInset),
    eastPoint(linkTo, wallInset + 2.6), eastPoint(linkFrom, wallInset + 2.6), eastPoint(linkFrom, wallInset),
    { x: eastGlassX, z: eastGlassZ }, { x: westGlassX, z: westGlassZ },
    wingCorner, ...centennialBuildingOutline.slice(7),
  ],
};

export const centennialMainRoof = [...centennialBuildingOutline.slice(0, 7)];
export const centennialWestRoof = [wingCorner, ...centennialBuildingOutline.slice(7), insideWest];
export const centennialEastColumns = [4.55, 11.6, 18.6, 25.6, 34.5, 43.7, 50.6, 57.4];
export const centennialEastPostFootprints = [0.98, ...centennialEastColumns].map(u => ({
  points: [eastPoint(u - 1.03, 0.08), eastPoint(u + 1.03, 0.08), eastPoint(u + 1.03, 1.10), eastPoint(u - 1.03, 1.10)],
}));
