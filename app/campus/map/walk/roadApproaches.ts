import { drawParkingLine } from "./parkingMarkings";
import { frame, type Frame, type WorldMesh } from "./worldMesh";
import type { WorldLabel } from "./worldLabels";

type Point = [x: number, z: number];
const yellow = 0xe9b642, white = 0xfff8e7;
const posts = Array.from({ length: 19 }, (_, i) => {
  const z = 9.5 + 3.8 * i;
  return { x: -2.48 + (z - 5) * 0.052, z, radius: 0.052 };
});
// Orange delineators along the east fork's hatching. The short exit-side
// bollards are already mapped in gate.ts (1212020070/0089).
const forkPosts = Array.from({ length: 6 }, (_, i) => ({
  x: 2.12 + 0.44 * i, z: -12.45 - 1.39 * i, radius: 0.054,
}));

// Kakao 1212020103 and 1212020111, June 2026. The event cloth is a
// dated snapshot. The posts sit on the kerb side of each walking line.
// The east one is between the kerb and the tactile strip, not on the strip.
const westPost = -9.86, eastPost = 4.38;
const gantry = { x: (westPost + eastPost) / 2, z: 53.4 };
const span = eastPost - westPost;
const support = [westPost, eastPost].map(x => ({ x, z: gantry.z, radius: 0.11 }));
const notice = { x: -13.45, z: 39.7 };
const noticeAngle = -1.54;
const signAt = frame(notice.x, notice.z, noticeAngle);
const boardFeet = [-5.2, 0, 5.2].map(u => {
  const [x,,z] = signAt(u, 0, 0);
  return { x, z, radius: 0.09 };
});
export const approachPosts = [...posts, ...forkPosts, ...support, ...boardFeet];

// 1212020144 / 0148 and 0183, with a closer look at 1198343635 / 3641.
// The low name stones run parallel to each branch, behind its left kerb.
// The glazed booth is on the opposite side of the second branch.
const schoolStones = [
  { x: -1.31, z: 158.95, yaw: -0.769, dark: true },
  { x: -50.28, z: 219.92, yaw: -0.508, dark: false },
];
const schoolBooth = { x: -45.24, z: 213.5, yaw: 1.063 };
export const schoolFootprints = [
  ...schoolStones.map(s => ({ ...s, width: 3.68, depth: 0.48 })),
  { ...schoolBooth, width: 1.64, depth: 1.88 },
].map(({ x, z, yaw, width, depth }) => {
  const at = frame(x,z,yaw);
  return { points: [[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v]) => {
    const [x,,z] = at(u*width/2,0,v*depth/2);
    return { x,z };
  }) };
});

function schoolFixtures(mesh: WorldMesh) {
  for (const stone of schoolStones) {
    mesh.batch("solid",stone);
    const at = frame(stone.x,stone.z,stone.yaw);
    mesh.box(at,0,-0.09,0,3.68,0.45,0.48,stone.dark ? 0xc6b9a1 : 0x484f4a);
    if (stone.dark) mesh.box(at,-1.26,0.27,0.09,1.16,1.1,0.24,0x946954);
    mesh.box(at,stone.dark ? 0.28 : 0,0.36,-0.07,stone.dark ? 3.03 : 3.68,0.72,0.3,
      stone.dark ? 0x394842 : 0xecece0);
  }
  mesh.batch("solid",schoolBooth);
  const at = frame(schoolBooth.x,schoolBooth.z,schoolBooth.yaw);
  mesh.box(at,0,-0.08,0,1.64,1.02,1.88,0xa9abc0);
  mesh.box(at,0,0.94,0,1.62,1.08,1.86,0x426463);
  for (const x of [-0.8,0.8]) for (const z of [-0.92,0.92]) mesh.box(at,x,0.94,z,0.075,1.11,0.075,0xd4d2c8);
  mesh.box(at,0,2.02,0,1.88,0.23,2.08,0xbebeb3);
}

// Both faces show the same single-sided banner. Seen through the
// cloth from the north (1212020111), the inscription is pale and reversed.
export const approachLabels: WorldLabel[] = [
  ...[1, -1].map((side): WorldLabel => ({
    text: "2026 삼육대학교 아트앤디자인 전국고교생 실기대회",
    center: [gantry.x, 5.32, gantry.z - side * 0.035], right: [side, 0], groundAnchor: gantry,
    width: span - 1.19, height: 0.73, color: side > 0 ? "#8a4379" : "#c58faa", mirrorText: side < 0,
  })),
  ...schoolStones.map((s): WorldLabel => ({
    text: "한국삼육중고등학교", groundAnchor: s,
    center: frame(s.x,s.z,s.yaw)(s.dark ? 0.28 : 0,0.74,-0.229),
    right: [Math.cos(s.yaw),-Math.sin(s.yaw)],
    width: 2.52, height: 0.32, color: s.dark ? "#faf7e3" : "#253039",
  })),
  ...[-2.6, 2.6].map((u): WorldLabel => ({
    text: "삼육대학교", center: signAt(u + 1.63, 5.36, -0.07), groundAnchor: notice,
    right: [Math.cos(noticeAngle), -Math.sin(noticeAngle)], width: 1.36, height: 0.24, color: "#f2f7fc",
  })),
];

// 1212020081/0089 and the white outbound stop bar in the orthophoto.
// The painted arrows are on the asphalt, underneath the panorama's navigation controls.
function gateDirections(mesh: WorldMesh) {
  const at = frame(-1.81, 17.8, 0.06);
  const y = 0.054;
  mesh.quad(at(-8.64,y,-4.18),at(-8.64,y,-3.78),at(-0.1,y,-3.78),at(-0.1,y,-4.18),white);
  for (const x of [-6.36, -2.00, 2.01]) {
    const sign = Math.sign(x);
    const arrow = (u: number, v: number) => at(x + u * sign,y,v * sign);
    mesh.quad(arrow(-0.105,-1.72),arrow(-0.105,0.59),arrow(0.105,0.59),arrow(0.105,-1.72),white);
    mesh.triangle(arrow(-0.41,0.59),arrow(0,1.68),arrow(0.41,0.59),white);
  }

  // The narrow white line on the carriageway is separate from the raised kerb.
  // It is broken where the gate's brick pull-off meets the rectangular drain.
  const curb = frame(-0.5, 4.9, Math.atan2(4.5,74.7));
  for (const [a,b] of [[3.3,8.57],[9.6,74.8]]) {
    mesh.quad(curb(1.21,y,a),curb(1.21,y,b),curb(1.34,y,b),curb(1.34,y,a),white);
  }
  // 1212020089 at 49 degrees. The metal grille runs across the gutter,
  // below the east walkway. The cover north of it lies outside the yellow guide.
  mesh.quad(curb(1.21,y,8.57),curb(1.21,y,9.6),curb(1.65,y,9.6),curb(1.65,y,8.57),0x3a4344);
  for (let i = 0; i < 12; i++) {
    const z = 8.6 + 0.085*i;
    mesh.quad(curb(1.22,y+0.003,z),curb(1.22,y+0.003,z+0.034),
      curb(1.64,y+0.003,z+0.034),curb(1.64,y+0.003,z),0x818886);
  }
  const [cx,,cz] = curb(3.61,0,18.21);
  manhole(mesh, frame(cx,cz));
}

function manhole(mesh: WorldMesh, cover: Frame) {
  // Drape the entire disk on the graded footway rather than anchoring its centre.
  for (const [r,h,color] of [[0.29,0.18,0x4f5350],[0.25,0.182,0x827f74],[0.18,0.184,0x626962]]) {
    const rim = (i: number) => cover(r*Math.cos(i*Math.PI/6),h,r*Math.sin(i*Math.PI/6));
    for (let i = 1; i < 11; i++) mesh.triangle(rim(0),rim(i+1),rim(i),color);
  }
}

// 1212020093 / 0103 / 0119. Retain a narrow drainage strip between
// the asphalt edge lines and the granite curb. Follow the two OSM bends
// separately and break the paint at each school entrance.
function avenueEdges(mesh: WorldMesh) {
  const east: Point[][] = [
    [[5.27,79.6],[4.78,103.6],[3.42,117.4],[3.21,121.6],[1.06,135.3],[-0.39,141.7],[-1.65,145.8]],
    [[-7.84,158.2],[-13.3,167.5],[-29.49,188.6],[-47.46,206]],
    [[-60.93,220.4],[-63.87,225.6],[-79.16,256.7],[-112.8,320.6],[-134.53,363.3]],
  ];
  const west: Point[] = [[-11.23,9.5],[-10.22,21.2],[-7.42,110.7],[-2.43,117.4],[-2.67,121.6],
    [-4.9,135.3],[-6.45,141.7],[-8.40,149.1],[-20.37,167.5],[-37.44,188.6],
    [-56.07,206],[-59.93,209.6],[-63.62,213.6],[-67.49,219.8],[-70.37,225.6],
    [-85.70,256.7],[-119.38,320.6],[-140.92,363.3]];
  for (const line of [...east,west]) {
    for (let i = 1; i < line.length; i++) {
      drawParkingLine(mesh,line[i-1],line[i],0.041,0xe6e2d8,0.115);
    }
  }
}

function gateMouth(mesh: WorldMesh) {
  // 1212021831, 0085 and 0074. The western splitter is separate from
  // the hatched east turn at the campus lettering.
  mesh.batch("ground");
  const line = (a: Point, b: Point, color = yellow, w = 0.14) => drawParkingLine(mesh, a, b, 0.052, color, w);
  const ring = (pairs: Point[], color: number, y: number) => mesh.floor(pairs.map(([x,z]) => ({x,z})), y, color);

  // The air photo puts the tip just south of the bus turn. The chevrons
  // point towards the gate and end at the outside of the grassy triangle.
  const nose: Point = [-6.65,-20.1], l: Point = [-7.87,-30.6], r: Point = [-2.35,-30.6];
  ring([nose,l,r], 0x727875, 0.042);
  line(nose, l); line(nose, r); line(l, r);
  for (let i = 1; i <= 7; i++) {
    const t = i / 8;
    const side = ([x,z]: Point): Point => [nose[0] + (x-nose[0])*t, nose[1] + (z-nose[1])*t];
    const a = side(l), b = side(r);
    const tip: Point = [(a[0]+b[0])/2, a[1] + 1.65*t];
    line(a,tip);
    line(tip,b);
  }
  ring([[-7.73,-31],[-2.32,-31],[2.66,-38.5],[-9.65,-48.8]], 0xc5c4af, 0.047);
  ring([[-7.55,-31.2],[-2.43,-31.2],[2.39,-38.46],[-9.40,-48.32]], 0x8a9c58, 0.049);
  line(l,[-9.92,-48.9]);
  // Set the stripe 0.3 m into the asphalt. The former line ran under
  // the raised west kerb and disappeared along the entire approach.
  line([-9.71,4.55],[-13.35,-41]);
  line([-4.1,3.8],[-4.3,-3.9]);
  line([-4.3,-3.9],[-4,-9.3]);
  // Looking outward, the yellow edge turns left with the booth. Keep
  // the grey curb and the white stopping line distinct from the paint.
  const turn: Point[] = [[1.08,5.1],[1.19,2.4],[1.95,-1.1],[3.25,-4.55],
    [5.53,-8.42],[8.34,-11.58],[11.73,-13.96],[14.05,-15.21]];
  for (let i = 1; i < turn.length; i++) line(turn[i - 1], turn[i]);
  line([-1.15,-8.64],[4.96,-8.64],white,0.32);
  const apex: Point = [1.82,-11.5], inner: Point = [4.95,-21.4], outer: Point = [10.9,-17.96];
  line(apex, inner); line(apex, outer); line(inner, outer);
  const along = ([x,z]: Point, t: number): Point =>
    [apex[0] + (x-apex[0])*t, apex[1] + (z-apex[1])*t];
  for (let i = 1; i < 7; i++) line(along(inner,i/7),along(outer,i/7));
  line(inner,[4.95,-24.3]);
  line([4.95,-24.3],[10.5,-32.8]);

  // The eastern slip lane has a separate striped table just before the curve.
  const at = frame(12,-17,-1.02);
  for (let i = 0; i < 7; i++) {
    const x = -1.82 + i*0.52;
    mesh.quad(at(x,0.055,-1.17), at(x,0.055,1.17), at(x+0.52,0.055,1.17),
      at(x+0.52,0.055,-1.17), i%2 ? white : yellow);
  }
  avenueEdges(mesh);
  line([-2.48,5],[1.49,81.2],yellow,0.17);
  gateDirections(mesh);
  for (const post of [...posts,...forkPosts]) {
    const {x,z,radius} = post, h = 0.79;
    mesh.batch("solid",post);
    const color = 0xe57336;
    mesh.column([x,0.02,z],[x,h,z],radius,radius*0.87,color,5,false);
    mesh.column([x,h-0.07,z],[x,h+0.024,z],radius,radius,white,5);
    // Circular feet and reflective collars visible from both traffic directions.
    mesh.column([x,0.03,z],[x,0.078,z],radius*1.95,radius*1.76,color,6);
    mesh.column([x,h-0.22,z],[x,h-0.16,z],radius,radius,white,5,false);
  }
}

function notices(mesh: WorldMesh) {
  const at = frame(gantry.x, gantry.z), steel = 0x9ba7a9;
  mesh.batch("solid", gantry);
  for (const side of [-1,1]) {
    const x = side * span / 2;
    for (const offset of [-0.095,0.095]) mesh.box(at,x+offset,0.12,0,0.072,6.42,0.102,steel);
    for (const y of [0.4,2.08,3.72,5.92]) mesh.quad(at(x-0.1,y,0),at(x-0.1,y+0.04,0),
      at(x+0.1,y+0.04,0),at(x+0.1,y,0),steel);
  }
  // The tubular top rail arches above a straight tension wire (1212020103/0111).
  const bow = (x: number) => 6.47 + 0.41*(1-(2*x/span)**2);
  for (let i = -4; i < 4; i++) {
    const a = i*span/8, b = (i+1)*span/8;
    mesh.quad(at(a,bow(a),0),at(a,bow(a)+0.09,0),at(b,bow(b)+0.09,0),at(b,bow(b),0),steel);
    mesh.quad(at(a,bow(a),0),at(b,bow(b),0),at(b,bow(b),0.07),at(a,bow(a),0.07),0x788988);
  }
  mesh.box(at,0,6.16,0,span-0.02,0.031,0.04,0x5d686c);
  for (const x of [-span/4,span/4]) mesh.box(at,x,5.95,0,0.036,bow(x)-5.94,0.036,steel);
  mesh.box(at,0,4.66,0,span-0.22,1.31,0.052,0xffe0ef);
  mesh.box(at,-0.78,4.75,0,span-2.27,0.17,0.059,0xd788ba);
  // The wall panels beside the west footway are visible from 1212020097.
  mesh.batch("solid",notice);
  for (const u of [-5.2,0,5.2]) {
    mesh.box(signAt,u,-0.03,0,0.14,5.73,0.13,steel);
    mesh.box(signAt,u,0.02,0,0.27,0.13,0.25,0x697b83);
  }
  for (const u of [-2.6,2.6]) mesh.box(signAt,u,5.13,0,5.1,0.46,0.11,0x285b98);
  // Preserve the empty upper-left bay. Only reproduce the division of
  // the temporary posters, not unverifiable event text.
  for (const [u,base,colors] of [[-2.6,0.55,[0x3389ac,0x63bbd1]],
    [2.6,1.62,[0xe3e8e8,0xc0d3ed,0x90c8dc,0xe5e9e0]]] as const) {
    for (const [i,color] of colors.entries()) {
      const y = base + i*0.87;
      mesh.box(signAt,u,y,0,5.04,0.81,0.08,color);
      const front = (x: number, h: number) => signAt(u+x,y+h,-0.048);
      mesh.quad(front(1.18,0.03),front(1.18,0.78),front(2.46,0.78),front(2.46,0.03),
        u < 0 && i === 0 ? 0xe9dc87 : i%2 ? 0x7690b9 : 0xdfe9ed);
      mesh.quad(front(-2.22,0.39),front(-2.22,0.53),front(0.87,0.53),front(0.87,0.39),
        u < 0 ? 0xd6ecf2 : 0x667da0);
    }
  }
}

function crossing(mesh: WorldMesh, at: Frame) {
  for (let i = 0; i < 8; i++) {
    const x = -3.03 + i*0.81;
    mesh.quad(at(x,0.049,-1.72), at(x,0.049,1.72), at(x+0.4,0.049,1.72), at(x+0.4,0.049,-1.72), white);
  }
}

export function drawRoadApproaches(mesh: WorldMesh) {
  gateMouth(mesh);
  notices(mesh);
  schoolFixtures(mesh);
  mesh.batch("ground");

  // 1212020157, 0183 and 0187. An advance diamond on the lower bend,
  // then a zebra on the main road just north of the R11 side crossing.
  // 1212020195 and 0203 show separate diamonds for opposing lanes,
  // each upstream of the corresponding crossing.
  for (const [bend, offset] of [
    [frame(-23.44,176.12,Math.atan2(-16.5,21.1)), 1.6],
    [frame(-75.66,243,Math.atan2(-15.3,31.1)), -1.6],
    [frame(-95.22,281,Math.atan2(-33.7,63.9)), 1.6],
  ] as const) {
    const diamond = (i: number, scale: number) =>
      bend(offset + Math.sin(i*Math.PI/2)*0.74*scale,0.048,Math.cos(i*Math.PI/2)*1.65*scale);
    for (let i = 0; i < 4; i++) {
      mesh.quad(diamond(i,1),diamond(i+1,1),diamond(i+1,0.74),diamond(i,0.74),white);
    }
  }
  // 0183 and 0214. Covers lie on opposite sides of the guidance strip.
  manhole(mesh,frame(-60.88,224.9));
  manhole(mesh,frame(-94.94,289));
  const branch = frame(-64.34,220.3,Math.atan2(-3.7,5.8));
  crossing(mesh,branch);
  for (const x of [0.98,2.21]) {
    mesh.triangle(branch(x-0.43,0.05,-2.71),branch(x,0.05,-1.98),branch(x+0.43,0.05,-2.71),white);
  }
  mesh.quad(branch(-3.08,0.05,2.95),branch(-3.08,0.05,3.34),branch(0,0.05,3.34),branch(0,0.05,2.95),white);

  // 1212020218 looking up the avenue and 1212020226 looking back.
  const at = frame(-107.45,304.2,Math.atan2(-33.7,63.9));
  crossing(mesh,at);
  for (const s of [-1,1]) {
    const z = -s*3.8, x = s*1.6;
    mesh.quad(at(x-1.49,0.05,z), at(x-1.49,0.05,z+0.36),
      at(x+1.49,0.05,z+0.36), at(x+1.49,0.05,z), white);
  }
}
