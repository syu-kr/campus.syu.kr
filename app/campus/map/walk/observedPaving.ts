import { complexSunkenEntranceHeight, complexSunkenOpening } from "./complexSunkenEntrance";
import { edenEntrance } from "./edenEntrance";
import { pavingAlong } from "./pavementFinish";
import { penielRampApproach } from "./penielEntrance";
import { scienceOneBuilding, scienceOneEntranceHeight, scienceOneTerraceWalk } from "./scienceOneEntrance";
import { edenBuilding } from "./westernResidenceGeometry";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// Surface inlays only. Reuse the entrance frames and grades so the paint
// follows the existing court without introducing a second walking surface.
function scienceCourt(mesh: WorldMesh) {
  const [start, end] = scienceOneTerraceWalk;
  const origin = scienceOneBuilding.points[5];
  const at = frame(origin.x, origin.z, -Math.atan2(end.z - start.z, end.x - start.x));
  const y = scienceOneEntranceHeight(end.x, end.z)! + 0.004;
  mesh.batch("solid", origin);
  // TS13-b: narrow pale paired lines and a rectangular return on the level
  // terrace. End short of both the upper stair and the sloped door landing.
  const line = (a: number, b: number, f: number, g: number) =>
    mesh.quad(at(a, y, f), at(a, y, g), at(b, y, g), at(b, y, f), 0xe3d8c8);
  for (const v of [-6.82, -6.28, -2.56]) line(3.4, 23.6, v, v + 0.042);
  for (const u of [3.4, 13.36, 23.56]) line(u, u + 0.04, -6.24, -2.56);
}

function sunkenCourt(mesh: WorldMesh) {
  const [a, b, foot] = complexSunkenOpening;
  const anchor = { x: a.x + (b.x - a.x) * 0.445, z: a.z + (b.z - a.z) * 0.445 };
  const y = complexSunkenEntranceHeight(28.4, 429.42)! + 0.003;
  mesh.batch("complexSunken", anchor);
  // School VR 35-3. Widen warm tile runs between the two original dark
  // strips, tapering to the same axis instead of projecting onto the stair.
  mesh.withPaving(pavingAlong("slab", foot, { x: 44.16, z: 432.46 }), () => {
    const near = (d: number): Vertex => [22.05, y, 427.95 + d];
    const far = (d: number): Vertex => [40.85, y, 433.91 + d * 0.72];
    const band = (l: number, r: number, color: number) =>
      mesh.quad(near(l), near(r), far(r), far(l), color);
    for (const d of [-2.76, 2.36]) {
      band(d, d + 0.68, 0xc3a48b);
      band(d + 0.68, d + 0.78, 0xeee3cb);
      band(d + 0.78, d + 1.19, 0xcdb298);
    }
    band(0.20, 0.62, 0xcaaa86);
    band(-0.56, -0.46, 0xeee3cb);
    band(1.32, 1.42, 0xeee3cb);
  });
}

function residenceCourts(mesh: WorldMesh) {
  mesh.batch("ground");
  // February view of Peniel: the middle transverse course is pale,
  // flanked by darker brick. Keep the diagonal ramp and tactile line clear.
  const [turn, door] = penielRampApproach.slice(-2);
  const at = frame(turn.x, turn.z, Math.atan2(door.x - turn.x, door.z - turn.z));
  const grade = (v: number) => 0.37 + v * (0.37 - 0.033) / 6.3 + 0.009;
  mesh.withPaving(pavingAlong("brick", turn, door), () => {
    for (const [v, color] of [[-4.22, 0x877873], [-2.20, 0xe1ddcf], [-0.42, 0x80736f]]) {
      const end = v + 0.29;
      mesh.quad(at(-2.8, grade(v), v), at(-2.8, grade(end), end),
        at(3.07, grade(end), end), at(3.07, grade(v), v), color);
    }
  });

  // Eden VR: stepped sage diamonds with a red brick centre rather than
  // solid blocks. Preserve the yellow guidance course across the inlays.
  const [, north, south] = edenBuilding.points;
  const x = (north.x + south.x) / 2, z = (north.z + south.z) / 2;
  const yaw = -Math.atan2(north.z - south.z, north.x - south.x);
  const court = frame(x, z, yaw);
  const crossing = edenEntrance.approach[1];
  const front = (crossing.x - x) * Math.sin(yaw) + (crossing.z - z) * Math.cos(yaw) - 3.48;
  const center = (v: number) => -1.17 + 5.32 * (v + 6.1) / (front + 6.1);
  mesh.withPaving(pavingAlong("brick", { x, z }, edenEntrance.door), () => {
    for (const [v, radius] of [[-10.3, 1], [-13, 1.45], [-16.4, 1.55]]) {
      for (let row = 0; row < 9; row++) {
        const a = v - 0.34 + row * 0.2, b = a + 0.2;
        const patch = (w: number, color: number) =>
          mesh.quad(court(1.32 - w, 0.062, a), court(1.32 - w, 0.062, b),
            court(1.32 + w, 0.062, b), court(1.32 + w, 0.062, a), color);
        const depth = Math.abs(row - 4);
        patch(radius, 0xbb8b76);
        patch(radius * (5 - depth) / 5, 0x90a18b);
        if (depth <= 1) patch(radius * (2 - depth) / 5, 0xbb8b76);
      }
    }
  });
  const a = -16.8, b = -8.8;
  mesh.withPaving(pavingAlong("tactileBars", crossing, edenEntrance.approach[3]), () =>
    mesh.quad(court(center(a) - 0.18, 0.066, a), court(center(b) - 0.18, 0.066, b),
      court(center(b) + 0.18, 0.066, b), court(center(a) + 0.18, 0.066, a), 0xebbf5c));
}

export function drawObservedPaving(mesh: WorldMesh) {
  scienceCourt(mesh);
  sunkenCourt(mesh);
  residenceCourts(mesh);
}
