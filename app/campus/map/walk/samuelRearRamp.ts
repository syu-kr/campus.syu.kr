import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { pavedWalk } from "./pavedWalk";
import { pavingAlong } from "./pavementFinish";
import { hallForestEdge } from "./westComplexEntrances";
import { frame, type WorldMesh } from "./worldMesh";
import { samuelRearWall } from "./westAcademicGeometry";

// The February and June 2026 roadviews show the northwest pavement and the
// silver-railed ramp beside the middle bays. The trees hide the door at its top.
const [{ x: ax, z: az }, { x: bx, z: bz }] = samuelRearWall;
const origin = { x: (ax + bx) / 2, z: (az + bz) / 2 };
const yaw = -Math.atan2(bz - az, bx - ax);
const at = frame(origin.x, origin.z, yaw);
const sin = Math.sin(yaw), cos = Math.cos(yaw);
function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}

const toe = -12.1, head = -2.25, landingEnd = 0.1;
const outer = -7.1, inner = -5.1, center = (outer + inner) / 2;
const apronHeight = 0.047, landingHeight = 0.92;
const lowerLanding = { start: toe - 2.5, outer: outer - 0.37, inner: inner + 0.37 };
const rearPath = [
  { x: -379.0, z: 546.5 }, { x: -363.5, z: 540.6 },
  { x: -345.1, z: 534.2 }, point(toe - 2.1, outer - 1.35), point(toe - 2.1, center), point(toe, center),
];
const start = rearPath[0];
// 1212020525 / 0529. The pale apron is opposite the paired crossing at
// the hall steps. End where the guide disappears under the trees.
const forestPath = [hallForestEdge, { x: -370.48, z: 559.35 },
  { x: -368.98, z: 557.64 }, { x: -366.8, z: 554.51 }];
// The zebra is skew to the lane edge. Lap the pale apron onto its end
// to close the wedge at the northern corner.
const lip = { x: hallForestEdge.x - 0.33, z: hallForestEdge.z + 0.24 };
const mouth = pavedWalk([lip, forestPath[1]], 3.7, 0.052);
const woodland = pavedWalk(forestPath.slice(1), 2.84, apronHeight);
const guide = pavedWalk(forestPath, 0.32, 0.061);
const lamp = { x: -372.68, z: 558.43 };
export const samuelRearRamp = {
  start: {
    ...start, yaw: Math.atan2(rearPath[1].x - start.x, rearPath[1].z - start.z), pitch: -0.03,
  },
  landing: point(landingEnd - 0.74, center),
  approach: [...rearPath, point(head + 0.35, center), point(landingEnd - 0.74, center)],
};

function pavementEdges(path: readonly WorldPoint[], width: number) {
  return path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(i + 1, path.length - 1)];
    const n = Math.hypot(b.x - a.x, b.z - a.z);
    return [-width, width].map(offset => ({ x: p.x + offset * (b.z - a.z) / n, z: p.z - offset * (b.x - a.x) / n }));
  });
}
const edges = pavementEdges([...rearPath.slice(0, -1), point(toe + 0.12, center)], 1.65);
const approachRing = [...edges.map(pair => pair[0]), ...edges.map(pair => pair[1]).reverse()];

function rampHeight(u: number) {
  return apronHeight + (landingHeight - apronHeight) * Math.max(0, Math.min(1, (u - toe) / (head - toe)));
}

export function samuelRearRampHeight(x: number, z: number) {
  if (mouth.contains(x, z)) return mouth.height;
  if (woodland.contains(x, z)) return woodland.height;
  if (x < -380.5 || x > -317 || z < 523 || z > 549) return undefined;
  const dx = x - origin.x, dz = z - origin.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  if (u >= toe && u <= landingEnd && v >= outer && v <= inner) return rampHeight(u);
  if (u >= lowerLanding.start && u <= toe + 0.01 && v >= lowerLanding.outer && v <= lowerLanding.inner)
    return apronHeight;
  if (insideRing(x, z, approachRing)) return apronHeight;
}

const rails = [outer, inner].map(v => ({
  points: [point(toe, v - 0.035), point(head, v - 0.035),
    point(head, v + 0.035), point(toe, v + 0.035)],
}));
export const samuelRearRampFootprints = [...rails, { points: [
  { x: lamp.x - 0.07, z: lamp.z - 0.07 }, { x: lamp.x - 0.07, z: lamp.z + 0.07 },
  { x: lamp.x + 0.07, z: lamp.z + 0.07 }, { x: lamp.x + 0.07, z: lamp.z - 0.07 },
] }];

function drawForestMouth(mesh: WorldMesh) {
  mouth.draw(mesh, "slab", 0xd3cebc);
  woodland.draw(mesh, "brick", 0x967869, 0.10);
  guide.draw(mesh, "tactileBars", 0xe2b74d);
  const pole = frame(lamp.x, lamp.z, 0.64);
  mesh.batch("solid", lamp);
  let last = pole(0, 0, 0);
  for (const [u, y] of [[0, 3.93], [0.05, 4.22], [0.20, 4.41], [0.45, 4.53], [0.75, 4.48], [0.87, 4.29]]) {
    const next = pole(u, y, 0);
    mesh.column(last, next, 0.058, 0.058, 0xa1aca7, 5, false);
    last = next;
  }
  mesh.column(pole(0.87, 4.09, 0), last, 0.25, 0.075, 0x646e68, 8);
  mesh.column(pole(0.87, 3.87, 0), pole(0.87, 4.09, 0), 0.075, 0.16, 0xffeac6, 8);
}

export function drawSamuelRearRamp(mesh: WorldMesh) {
  drawForestMouth(mesh);
  mesh.batch("ground");
  // Winter Naver imagery shows subdued red blocks on both sides of the guide strip.
  mesh.withPaving(pavingAlong("brick", start, rearPath[2]), () => {
    mesh.floor(approachRing, apronHeight, 0x9d8074);
    mesh.quad(at(lowerLanding.start, apronHeight, lowerLanding.outer), at(lowerLanding.start, apronHeight, lowerLanding.inner),
      at(toe, apronHeight, lowerLanding.inner), at(toe, apronHeight, lowerLanding.outer), 0x9d8074);
  });
  // Yellow guide strip is visible between the roadside kerb and the tree line.
  const tactile = pavementEdges(rearPath.slice(0, 3), 0.13);
  for (let i = 1; i < tactile.length; i++) {
    const [a, d] = tactile[i - 1], [b, c] = tactile[i];
    const y = apronHeight + 0.006;
    mesh.quad([a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], [d.x, y, d.z], 0xcbab58);
  }

  mesh.batch("solid", origin);
  mesh.quad(at(toe, apronHeight, outer), at(toe, apronHeight, inner),
    at(head, landingHeight, inner), at(head, landingHeight, outer), 0x8f999b);
  mesh.quad(at(head, landingHeight, outer), at(head, landingHeight, inner),
    at(landingEnd, landingHeight, inner), at(landingEnd, landingHeight, outer), 0xabb3b1);
  for (const v of [outer, inner]) {
    mesh.quad(at(toe, 0, v), at(toe, apronHeight, v), at(head, landingHeight, v), at(head, 0, v), 0x7f8b8e);
    mesh.quad(at(head, 0, v), at(head, landingHeight, v), at(landingEnd, landingHeight, v), at(landingEnd, 0, v), 0x828e91);
    for (const offset of [0.64, 0.91])
      mesh.quad(at(toe, apronHeight + offset, v), at(toe, apronHeight + offset + 0.043, v),
        at(head, landingHeight + offset + 0.043, v), at(head, landingHeight + offset, v), 0xd5d9d7);
    for (let i = 0; i <= 5; i++) {
      const u = toe + (head - toe) * i / 5, y = rampHeight(u);
      mesh.quad(at(u - 0.024, y, v), at(u - 0.024, y + 0.95, v),
        at(u + 0.024, y + 0.95, v), at(u + 0.024, y, v), 0xc4cecc);
    }
  }
  mesh.quad(at(landingEnd, 0, outer), at(landingEnd, landingHeight, outer),
    at(landingEnd, landingHeight, inner), at(landingEnd, 0, inner), 0x828e91);
}
