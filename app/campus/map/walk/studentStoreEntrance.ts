import { pavingAlong } from "./pavementFinish";
import geometry from "./campus-geometry.json";
import type { WorldPoint } from "./campusWorld";
import { frontFace } from "./campusLandmarks";
import { drawParkingLine, drawParkingRow } from "./parkingMarkings";
import { studentCenterAttachments } from "./studentCenterBuilding";
import { frame, type WorldMesh } from "./worldMesh";
import type { WorldLabel } from "./worldLabels";

// School facility guide: the CU beside SU Lounge is on the Student Center's
// first floor. Three June 2026 views (1212020650/653/657) place its door in the
// low setback of the southeast corner. Dimensions of the metal plate are estimates.
const studentCenterId = 1535572117;
const way = geometry.buildings.find(({id}) => id === studentCenterId)!.nodes;
const [, ax, az] = way[0], [, bx, bz] = way[1];
const yaw = -Math.atan2(bz - az, bx - ax);
const cos = Math.cos(yaw), sin = Math.sin(yaw);
const corner = frame(bx, bz, yaw);
const [originX, , originZ] = corner(-2.62, 0, 2.76);
const at = frame(originX, originZ, yaw);
function point(u: number, v: number): WorldPoint {
  const [x, , z] = at(u, 0, v);
  return { x, z };
}
function ring(left: number, right: number, front: number, back: number) {
  return [point(left,front), point(right,front), point(right,back), point(left,back)];
}
const apron = 0.045, sill = 0.177, foot = -1.78, head = -0.63;
// June 2026 views 1212020657 (312°) and 1212020653 (281°) show four
// mint-green stalls against the brick wall, each with a black charging post.
// Match the back of the stalls to the planter edge in both views. Its
// setback is estimated. Keep the full asphalt aisle in front of the paint.
const charging = { left: -14.18, right: -4.26, front: -7.07, back: -2.02, posts: -1.70 };
const aisle = -10.12, planter = -1.43;
const bayWidth = (charging.right - charging.left) / 4;
const chargingCenters = Array.from({ length: 4 }, (_, i) => charging.left + bayWidth * (i + 0.5));
const bumperOffsets = [-0.53, 0.53];
// 1212020673. Stand behind the blue bay on the return beside SU Lounge.
const bayPost = { x: -37.85, z: 388.25 };
const baySign = frame(bayPost.x, bayPost.z, Math.atan2(17.58, 6.52));
const door = point(0,-0.45), start = point(6.1,-4.6);
export const studentStoreEntrance = {
  door, doorYaw: yaw,
  start: {...start, yaw: Math.atan2(door.x-start.x, door.z-start.z), pitch: -0.025},
  approach: [start, point(3.1,-3.52), point(0,-2.36), point(0,-1.22), door],
};
export const studentStoreFootprints = [
  {points: ring(-1.58,2.66,-0.02,7.8)},
  {points: ring(3.01,4.05,-2.65,6.5)},
  {points: ring(charging.left, -1.60, planter, 0.02)},
  {points: ring(-4.02, -2.27, -2.26, -1.86)},
  { points: [baySign(-0.23, 0, 0), baySign(0.23, 0, 0)].map(([x, , z]) => ({ x, z })) },
  ...chargingCenters.map(u => ({points: ring(u - 0.16, u + 0.16, charging.posts - 0.12, charging.posts + 0.12)})),
  ...studentCenterAttachments,
];
function plateHeight(v: number) {
  const progress = Math.max(0, Math.min(1, (v - foot) / (head - foot)));
  return apron + progress * (sill - apron);
}
export function studentStoreHeight(x: number, z: number) {
  const u = (x-originX)*cos - (z-originZ)*sin, v = (x-originX)*sin + (z-originZ)*cos;
  if (Math.abs(u) <= 1.04 && v >= foot && v <= 0.01) return plateHeight(v);
  if (u >= charging.left - 0.28 && u < -1.58 && v >= aisle && v <= planter) {
    const inBumper = Math.abs(v - (charging.back - 0.52)) <= 0.085 &&
      chargingCenters.some(center => bumperOffsets.some(offset => Math.abs(u - center - offset) <= 0.35));
    return apron + (inBumper ? 0.08 : 0);
  }
  if (u >= -1.58 && u <= 7.3 && v >= -5.64 && v < 0.1) return apron;
  if (u >= 4.47 && u <= 7.3 && v >= 0 && v <= 7.7) return apron;
}
export const studentStoreLabels: WorldLabel[] = [
  {text:"CU", center:at(0.33,3.06,-0.157), right:[cos,-sin], width:0.86, height:0.34, color:"#faf7ff"},
  {text:"CU", center:at(2.737,3.06,3.36), right:[sin,cos], width:0.86, height:0.34, color:"#faf7ff"},
  {text:"Nice to", center:at(-0.69,3.06,-0.154), right:[cos,-sin], width:0.78, height:0.147, color:"#433373"},
];

function drawChargingBays(mesh: WorldMesh) {
  const { left, right, front, back, posts } = charging;
  const paving = (a: number, b: number, c: number, d: number, y: number, color: number) =>
    mesh.quad(at(a,y,c),at(a,y,d),at(b,y,d),at(b,y,c),color);
  const xy = (u: number, v: number): [number, number] => {
    const p = point(u,v);
    return [p.x, p.z];
  };
  mesh.withPaving(pavingAlong("asphalt", point(left, front)), () => {
    paving(left - 0.28, -1.58, aisle, planter, apron, 0x838381);
    paving(left, right, front, back, apron + 0.008, 0x71b9aa);
  });
  const paintY = apron + 0.015, white = 0xe2e3d3;
  drawParkingRow(mesh, { first: xy(left,front), last: xy(right,front), bays: 4, depth: back-front, height: paintY, color: white });
  drawParkingLine(mesh, xy(left,front), xy(right,front), paintY, white);
  for (const u of chargingCenters) {
    // EV is legible from the aisle. No operating status is displayed.
    const low = front + 1.18, top = low + 0.50;
    const line = (a: number,b: number,c: number,d: number) =>
      drawParkingLine(mesh, xy(u+a,b), xy(u+c,d), paintY, white, 0.067);
    line(-0.48,low,-0.48,top);
    for (const v of [low,(low+top)/2,top]) line(-0.48,v,-0.08,v);
    line(0.04,top,0.24,low);
    line(0.24,low,0.46,top);
    for (const offset of bumperOffsets)
      mesh.box(at,u+offset,apron,back-0.52,0.70,0.08,0.17,0x454946);
    mesh.box(at,u,apron,posts,0.12,0.82,0.12,0x555957);
    mesh.box(at,u,apron+0.76,posts,0.38,0.48,0.24,0x303a38);
    frontFace(at,mesh,u-0.081,u+0.081,0.99,1.07,posts-0.128,0x94a59c);
  }
}

function drawStorePlanting(mesh: WorldMesh) {
  // 1212020653/657: continuous low hedge behind the chargers, then a
  // taller shrub, notice and backless bench between the last bay and CU.
  const left = charging.left;
  mesh.box(at, (left - 1.6) / 2, 0, planter + 0.74, -1.6 - left, 0.16, 1.48, 0xa19e90);
  mesh.withFinish("greenery", () => {
    mesh.box(at, (left - 1.6) / 2, 0.16, -0.69, -1.6 - left, 0.21, 1.48, 0x658445);
    for (let i = 0; i < 4; i++)
      mesh.box(at, chargingCenters[i], 0.34, -0.9, bayWidth, i % 2 ? 0.38 : 0.32, 0.95, 0x819b45);
    // In 0653 the clipped crown clears the white notice by the bench.
    const crown = (y: number) => at(-2.74, y, -0.73);
    mesh.column(crown(1.47), crown(1.82), 0.50, 0.89, 0x466738, 7, false);
    mesh.column(crown(1.82), crown(2.13), 0.89, 0.77, 0x537a41, 7, false);
    mesh.column(crown(2.13), crown(2.27), 0.77, 0.36, 0x638443, 7);
    // Use a continuous clipped top along the tactile path instead of
    // overlapping circular crowns. The outer edges follow the collision ring.
    mesh.box(at, 3.53, apron, 1.925, 1.04, 0.83, 9.15, 0x59803c);
  });
  mesh.column(at(-2.65, 0.33, -0.85), at(-2.74, 1.6, -0.73), 0.084, 0.06, 0x68533b, 4, false);
  mesh.box(at, -3.145, 0.425, -2.06, 1.75, 0.077, 0.4, 0xb08a61);
  for (const u of [-3.78, -2.51]) mesh.box(at, u, apron, -2.06, 0.085, 0.38, 0.36, 0x3c403a);
  mesh.box(at, -2.55, 0.37, -1.32, 0.045, 0.99, 0.04, 0x494943);
  frontFace(at, mesh, -2.83, -2.27, 0.72, 1.43, -1.36, 0xc4c4b9);
  frontFace(at, mesh, -2.69, -2.41, 0.92, 1.35, -1.37, 0x434743);
  frontFace(at, mesh, -2.65, -2.45, 0.97, 1.03, -1.39, 0xe7ce50);
}

export function drawStudentStore(mesh: WorldMesh) {
  mesh.batch("solid", door);
  const paving = (a:number,b:number,c:number,d:number,y:number,color:number) =>
    mesh.quad(at(a,y,c),at(a,y,d),at(b,y,d),at(b,y,c),color);
  // 1212020653 shows gray access asphalt, pink door-side blocks, then pale square tiles.
  mesh.withPaving(pavingAlong("asphalt", door), () => paving(-1.58,4.47,-5.64,0.08,apron,0x838381));
  mesh.withPaving(pavingAlong("slab", point(4.47,-5.64), point(4.47,7.7)), () =>
    paving(4.47,7.3,-5.64,7.7,apron,0xc6c3b8));
  mesh.withPaving(pavingAlong("brick", point(2.66,-2.85), point(2.66,0.2)), () =>
    paving(2.66,4.47,-2.85,0.2,apron+0.002,0xb9a096));
  mesh.withPaving(pavingAlong("tactileBars", point(5.66,-5.64), point(5.66,-2.9)), () =>
    paving(5.66,5.99,-5.64,-2.9,apron+0.006,0xd8ae54));
  mesh.withPaving(pavingAlong("tactileBars", point(5.66,-2.9), point(7.3,-2.9)), () =>
    paving(5.66,7.3,-3.2,-2.9,apron+0.006,0xd8ae54));
  mesh.box(at,0.54,0,3.9,4.24,3.38,7.8,0x838987);
  const sideX = 2.67;
  for (const [a,b] of [[0.23,2.11],[2.24,4.38],[4.51,6.46]]) {
    mesh.quad(at(sideX,0.24,a),at(sideX,2.63,a),at(sideX,2.63,b),at(sideX,0.24,b),0x8ea9a2);
  }
  frontFace(at,mesh,-1.46,2.57,sill,2.68,-0.035,0x414e4b);
  frontFace(at,mesh,-0.94,0.94,sill,2.35,-0.048,0xabc0b8);
  for (const [a,b] of [[-0.89,-0.035],[0.035,0.89]])
    frontFace(at,mesh,a,b,sill+0.06,2.31,-0.059,0x48605e);
  frontFace(at,mesh,1.02,2.49,0.23,2.56,-0.059,0x99b4ad);
  frontFace(at,mesh,-0.91,0.91,1.76,1.82,-0.072,0xaab9af);
  mesh.quad(at(-1.09,2.38,-0.7),at(-1.09,2.61,-0.06),at(1.08,2.61,-0.06),at(1.08,2.38,-0.7),0xaeb0ab);
  mesh.box(at,0.54,2.74,3.83,4.37,0.64,7.86,0x787b78);
  // 1212020653. The projecting sign is topped by a pair of ventilated units.
  // The shade and notices are visible from the parking bays.
  mesh.box(at, -0.6, 4.38, 0.38, 2.24, 0.068, 1.24, 0x858987);
  for (const u of [-1.57, 0.38]) mesh.box(at, u, 3.38, 0.15, 0.056, 1, 0.056, 0x484c49);
  for (const u of [-1.18, -0.03]) {
    mesh.box(at, u, 3.38, 0.61, 0.63, 0.84, 0.61, 0xd4d3c6);
    for (let i = 0; i < 7; i++) {
      const y = 3.46 + 0.10 * i;
      frontFace(at, mesh, u - 0.21, u + 0.21, y, y + 0.067, 0.29, 0x454a4a);
    }
  }
  frontFace(at, mesh, -1.09, 1.08, 2.19, 2.38, -0.70, 0xd7d1c2);
  for (const u of [-0.13, 0.13]) frontFace(at, mesh, u - 0.023, u + 0.023, 0.88, 1.32, -0.10, 0xc8cbbe);
  for (const u of [-0.74, 0.31]) {
    frontFace(at, mesh, u, u + 0.41, 1.11, 1.42, -0.082, 0xd3d7ce);
    frontFace(at, mesh, u, u + 0.41, 1.34, 1.42, -0.092, 0x72908b);
  }
  frontFace(at, mesh, 1.03, 2.48, 0.63, 0.70, -0.08, 0xced2ca);
  // The words on the left green panel are legible in 1212020653.
  // Short highlights above the shade are separate from the sign.
  for (const [a,b] of [[-1.20,-0.18],[0.83,2.32]]) {
    frontFace(at,mesh,a,b,2.93,3.19,-0.14,0xb5dd42);
    frontFace(at,mesh,a+0.03,b-0.03,2.89,2.93,-0.13,0x3d4337);
  }
  for (const u of [-0.7,-0.06,0.58]) frontFace(at,mesh,u,u+0.076,2.76,2.86,-0.125,0xc2c1bc);
  for (const [a,b] of [[0.3,2.8],[3.95,6.89]]) {
    mesh.quad(at(2.731,2.99,a),at(2.731,3.17,a),at(2.731,3.17,b),at(2.731,2.99,b),0x9cc544);
  }
  // Short ribbed metal bridge over the doorway lip; the landing continues
  // under the glass rather than ending at the top of the slope.
  mesh.quad(at(-1.04,apron,foot),at(-1.04,sill,head),at(1.04,sill,head),at(1.04,apron,foot),0xb2b6b2);
  paving(-1.04,1.04,head,0,sill,0xc0c4bb);
  for (let v=foot+0.26; v<head; v+=0.12) {
    mesh.quad(at(-1.02,plateHeight(v)+0.006,v),at(-1.02,plateHeight(v+0.019)+0.006,v+0.019),
      at(1.02,plateHeight(v+0.019)+0.006,v+0.019),at(1.02,plateHeight(v)+0.006,v),0xced1c8);
  }
  drawStorePlanting(mesh);
  drawChargingBays(mesh);
  mesh.batch("solid", bayPost);
  mesh.column(baySign(0, 0, 0), baySign(0, 1.76, 0), 0.045, 0.042, 0x717777);
  mesh.box(baySign, 0, 1.29, 0, 0.72, 0.62, 0.064, 0x26619f);
  frontFace(baySign, mesh, -0.18, -0.12, 1.44, 1.77, -0.034, 0xf2eee0);
  for (const y of [1.57, 1.72]) frontFace(baySign, mesh, -0.12, 0.08, y, y + 0.05, -0.034, 0xf2eee0);
  frontFace(baySign, mesh, 0.06, 0.11, 1.57, 1.77, -0.034, 0xf2eee0);
}
