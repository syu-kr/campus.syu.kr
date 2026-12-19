import type { WorldPoint } from "./campusWorld";
import { childcareLaneStart } from "./childcareLane";
import { drawOutdoorUnit } from "./scienceSurvey";
import { frame, type WorldMesh } from "./worldMesh";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";

// VWorld A/C-house perimeters with the door recesses from the school's 282930
// panorama and the 2025–26 Kakao views. VWorld leaves both heights at zero.
function frontage(corners: readonly WorldPoint[], height: number, open: readonly [number, number], recess: number) {
  const [a, b, ...returns] = corners;
  const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
  const width = Math.hypot(b.x - a.x, b.z - a.z);
  const at = frame(a.x, a.z, yaw);
  const point = (u: number, v: number) => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  };
  const local = (x: number, z: number) => {
    const dx = x - a.x, dz = z - a.z;
    return [dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw)];
  };
  const [left, right] = open;
  const footprint = { points: [a, point(left, 0), point(left, -recess), point(right, -recess),
    point(right, 0), b, ...returns] };
  return { at, point, local, corners, width, height, left, right, recess, footprint, yaw };
}

// June 2025, 1198345666 at 304° and 1198345671 at 286°. Intersect
// the two sight lines to each jamb along the mapped NW-to-SE facade.
// Keep the surveyed building ring fixed and fit only the portico.
const arum = frontage([{ x: 58.22, z: 579.23 }, { x: 71.47, z: 560.79 },
  { x: 63.37, z: 554.8 }, { x: 50.3, z: 573.46 }], 4.5, [12.30, 18.0], 1.36);
const daeum = frontage([{ x: 84.0, z: 570.1 }, { x: 76.9, z: 578.6 },
  { x: 76.89, z: 579.45 }, { x: 83.68, z: 584.59 }, { x: 84.48, z: 583.62 },
  { x: 85.54, z: 584.56 }, { x: 91.6, z: 576.3 }], 7.05, [0.61, 4.92], 1.51);

export const childcareBuildingFootprints = new Map([
  [8000000001, arum.footprint], [8000000003, daeum.footprint],
]);
export const childcareBuildingRoofs = [
  { id: 8000000001, points: [...arum.corners], height: arum.height },
  { id: 8000000003, points: [...daeum.corners], height: daeum.height },
];
const base = 0.045, arumCount = 5, arumRiser = 0.145;
const arumDoorU = 13.47, arumHalf = 0.88, arumToe = 2.60, arumHead = 0.50;
const arumLanding = base + arumRiser * arumCount;
const daeumDoorU = 2.46, rampEnd = 10.55, rampHead = 4.48;
const rampMinV = 0.14, rampMaxV = 1.90, daeumLanding = 0.74;
const slope = (u: number) => base + (daeumLanding - base) * (rampEnd - u) / (rampEnd - rampHead);

const arumDoor = arum.point(arumDoorU, -0.88);
const daeumDoor = daeum.point(daeumDoorU, -1.02);
export const childcareArumEntrance = {
  start: childcareLaneStart, door: arumDoor,
  approach: [childcareLaneStart, { x: 74.4, z: 562.8 }, { x: 71.55, z: 569.15 }, arum.point(arumDoorU, 3.10), arumDoor],
};
export const childcareDaeumEntrance = {
  start: { ...childcareLaneStart, yaw: -0.27 }, door: daeumDoor,
  approach: [childcareLaneStart, { x: 75.6, z: 563.7 }, { x: 74.2, z: 572.2 },
    daeum.point(rampEnd + 1.2, 2.65), daeum.point(rampEnd + 1.2, 1.04), daeum.point(rampHead - 0.32, 1.04),
    daeum.point(daeumDoorU, 0.82), daeumDoor],
};

export function childcareEntranceHeight(x: number, z: number) {
  if (x < 57 || x > 86 || z < 561 || z > 582) return;
  const [u, v] = arum.local(x, z);
  if (Math.abs(u - arumDoorU) <= arumHalf && v >= -arum.recess && v <= arumToe) {
    if (v <= arumHead) return arumLanding;
    const count = Math.min(arumCount, 1 + Math.floor((arumToe - v) * arumCount / (arumToe - arumHead)));
    return base + arumRiser * count;
  }
  if (u >= arum.left && u <= arum.right && v >= -arum.recess && v <= arumToe) return base;
  const [w, d] = daeum.local(x, z);
  if (w >= daeum.left && w <= rampHead && d >= -daeum.recess && d <= rampMaxV) return daeumLanding;
  if (w >= rampHead && w <= rampEnd && d >= rampMinV && d <= rampMaxV) return slope(w);
}

function rectangle(p: (u: number, v: number) => WorldPoint, a: number, b: number, c: number, d: number) {
  return { points: [p(a, c), p(a, d), p(b, d), p(b, c)] };
}

export const childcareEntranceFootprints = [
  rectangle(arum.point, arumDoorU - arumHalf - 0.05, arumDoorU - arumHalf + 0.04, 0.34, arumToe - 0.13),
  rectangle(daeum.point, daeum.left, rampEnd - 0.12, rampMaxV - 0.09, rampMaxV + 0.075),
];

const brick = 0xa57563, stone = 0xc9c5b8, mullion = 0xcfd2c9, glass = 0x4f6e71, metal = 0xb9bcb5;
function panel(mesh: WorldMesh, at: ReturnType<typeof frame>, left: number, right: number, low: number, high: number, depth: number, color: number) {
  mesh.quad(at(left, low, depth), at(left, high, depth), at(right, high, depth), at(right, low, depth), color);
}

function window(mesh: WorldMesh, at: ReturnType<typeof frame>, u: number, y: number, width: number, height: number) {
  panel(mesh, at, u - width / 2, u + width / 2, y, y + height, 0.037, mullion);
  panel(mesh, at, u - width / 2 + 0.075, u + width / 2 - 0.075, y + 0.071, y + height - 0.071, 0.044, glass);
  panel(mesh, at, u - 0.024, u + 0.024, y, y + height, 0.049, mullion);
}

export function drawChildcareBuilding(mesh: WorldMesh, id: number) {
  const model = id === 8000000001 ? arum : daeum;
  const { at, corners, width, height, left, right, recess } = model;
  const head = model === arum ? 3.6 : 3.93;
  const doorU = model === arum ? arumDoorU : daeumDoorU;
  const landing = model === arum ? arumLanding : daeumLanding;
  mesh.floor(corners, height, 0xbcb7aa);
  panel(mesh, at, 0, width, head, height, 0, brick);
  panel(mesh, at, 0, left, 0, head, 0, brick);
  panel(mesh, at, right, width, 0, head, 0, brick);
  panel(mesh, at, left, right, 0, head, -recess, brick);
  for (const x of [left, right]) {
    mesh.quad(at(x, 0, 0), at(x, head, 0), at(x, head, -recess), at(x, 0, -recess), brick);
  }
  mesh.quad(at(left, head, -recess), at(right, head, -recess), at(right, head, 0), at(left, head, 0), stone);
  panel(mesh, at, doorU - 0.63, doorU + 0.63, landing, landing + 2.22, -recess + 0.033, mullion);
  panel(mesh, at, doorU - 0.56, doorU + 0.56, landing + 0.07, landing + 2.15, -recess + 0.047,
    model === arum ? 0x634862 : 0x304749);
  if (model === arum) {
    // Alley 1198345671. White lintel inside the recess and a vertical
    // handle on the violet door. The small outer window has three panes.
    panel(mesh, at, left, right, head - 0.14, head, 0.013, 0xdde0da);
    panel(mesh, at, doorU + 0.33, doorU + 0.37, landing + 0.82, landing + 1.29, -recess + 0.068, 0xbfc3ba);
    const transom = -recess + 0.068;
    panel(mesh, at, doorU + 0.62, doorU + 2.52, landing + 0.06, landing + 2.15, transom, mullion);
    for (const offset of [0.69, 1.61])
      panel(mesh, at, doorU + offset, doorU + offset + 0.84, landing + 0.13, landing + 2.07, transom + 0.015, 0x344849);
    // Seen beyond the recessed Arum door from the counselling centre forecourt.
    drawOutdoorUnit(mesh, at, 8.75, 1.21, 0.22, 1);
    for (const x of [5.34, 7.77, 10.46, 20.43]) {
      window(mesh, at, x, 1.73, 1.08, 0.73);
      panel(mesh, at, x - 0.28, x - 0.23, 1.73, 2.46, 0.058, mullion);
    }
  } else {
    // The dark downpipe follows the corner, outside the ramp landing.
    panel(mesh, at, 0.24, 0.35, 0.31, height - 0.24, 0.05, 0x4d403e);
    panel(mesh, at, 0.14, 0.45, height - 0.42, height - 0.22, 0.058, 0x473f40);
    window(mesh, at, 7.63, 1.66, 1.38, 0.99);
    window(mesh, at, 7.88, 4.76, 1.25, 1.24);
  }
  for (let i = 1; i < corners.length; i++) {
    const a = corners[i], b = corners[(i + 1) % corners.length];
    const face = frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x)), w = Math.hypot(b.x - a.x, b.z - a.z);
    panel(mesh, face, 0, w, 0, height, 0, brick);
    if (w < 3) continue;
    for (const x of [w * 0.20, w * 0.50, w * 0.81]) {
      if (model === daeum) window(mesh, face, x, 4.78, 1.58, 1.06);
      if (i !== corners.length - 1 || x > w * 0.3) window(mesh, face, x, 1.26, model === arum ? 1.03 : 1.53, 0.91);
    }
  }
}

const front = frame(91.6, 576.3, -Math.atan2(570.1 - 576.3, 84.0 - 91.6));
export const childcareEntranceLabels: WorldLabel[] = [{
  text: "삼육대학교 어린이집", center: front(7.45, 4.05, 0.053),
  right: [0.775, 0.632], width: 3.35, height: 0.37, color: "#e1dbaf",
}];

export function drawChildcareEntrances(mesh: WorldMesh) {
  mesh.batch("solid", childcareLaneStart);
  // VR 282930 and 1198345671: asphalt continues into the recess beside
  // the stair. The lane polygon alone left grass beneath the window.
  mesh.withPaving(pavingAlong("asphalt", arumDoor), () => {
    const { at, left, right, recess } = arum;
    mesh.quad(at(left, base + 0.002, -recess), at(left, base + 0.002, arumToe),
      at(right, base + 0.002, arumToe), at(right, base + 0.002, -recess), 0x858683);
  });
  const run = (arumToe - arumHead) / arumCount;
  mesh.withPaving(pavingAlong("slab", arumDoor, arum.point(arumDoorU, arumToe)), () => {
    for (let n = 0; n < arumCount; n++) {
      mesh.box(arum.at, arumDoorU, base, arumToe - (n + 0.5) * run, arumHalf * 2,
        (n + 1) * arumRiser, run, 0xb2b7b6);
    }
    mesh.box(arum.at, arumDoorU, base, (arumHead - arum.recess) / 2, arumHalf * 2,
      arumLanding - base, arumHead + arum.recess, 0xb9bebe);
  });
  const av = arumDoorU - arumHalf;
  for (const v of [0.40, 1.15, 1.78, 2.43]) {
    const [x, , z] = arum.at(av, 0, v), y = arumLanding - (v - arumHead) * arumCount * arumRiser / (arumToe - arumHead);
    mesh.column([x, y - 0.1, z], [x, y + 0.81, z], 0.033, 0.026, metal, 4);
  }
  mesh.quad(arum.at(av, 1.54, 0.4), arum.at(av, 1.61, 0.4), arum.at(av, 0.94, 2.43), arum.at(av, 0.87, 2.43), metal);

  const at = daeum.at;
  mesh.withPaving(pavingAlong("slab", daeumDoor, daeum.point(daeumDoorU, 1)), () =>
    mesh.box(at, (daeum.left + rampHead) / 2, base, (rampMaxV - daeum.recess) / 2, rampHead - daeum.left,
      daeumLanding - base, rampMaxV + daeum.recess, 0xb5b9b7));
  mesh.withPaving(pavingAlong("concrete", daeum.point(rampEnd, rampMinV), daeum.point(rampHead, rampMinV)), () =>
    mesh.quad(at(rampHead, daeumLanding, rampMinV), at(rampEnd, base, rampMinV),
      at(rampEnd, base, rampMaxV), at(rampHead, daeumLanding, rampMaxV), 0xb3b7b3));
  const edge = rampMaxV + 0.048;
  mesh.quad(at(daeum.left, base, edge), at(daeum.left, daeumLanding, edge), at(rampHead, daeumLanding, edge),
    at(rampHead, base, edge), brick);
  mesh.quad(at(rampHead, base, edge), at(rampHead, daeumLanding, edge), at(rampEnd, base, edge), at(rampEnd, base - 0.05, edge), brick);
  for (const [a, b, ya, yb] of [[daeum.left, rampHead, daeumLanding, daeumLanding], [rampHead, rampEnd, daeumLanding, base]]) {
    mesh.quad(at(a, ya + 0.79, edge), at(b, yb + 0.79, edge), at(b, yb + 0.84, edge), at(a, ya + 0.84, edge), metal);
  }
  for (let u = daeum.left; u < rampEnd; u += 0.62) {
    const y = u <= rampHead ? daeumLanding : slope(u);
    const [x, , z] = at(u, 0, edge);
    mesh.column([x, y, z], [x, y + 0.82, z], 0.026, 0.023, metal, 4);
  }
}
