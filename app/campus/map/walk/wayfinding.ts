import type { WorldPoint } from "./campusWorld";
import type { WorldLabel } from "./worldLabels";
import { frame, type Frame, type WorldMesh } from "./worldMesh";

// The university's September 2026 approach photo shows the blue sign and its three branches.
// June 2026 road views bracket the post on the eastern pavement and show directions to the gate on its reverse.
const bluePost = { x: -130, z: 359.8, radius: 0.115 };
const blueYaw = Math.atan2(-137.8 + 116.1, 363.3 - 320.6);
const blue = frame(bluePost.x, bluePost.z, blueYaw);
const boardX = -2.29, boardY = 4.12, boardWidth = 3.1, boardHeight = 1.94;
const faceZ = -0.076;

type Point = readonly [x: number, z: number];
const names = {
  gate: ["정문", "Main Gate"], hall: ["백주년기념관", "Centennial Memorial Hall"],
  library: ["중앙도서관", "Central Library"], practice: ["제1실습관", "Practice Building 1"],
  eastGate: ["후문(동문)", "East Gate"],
  lake: ["제명호", "James Lake"], zion: ["시온관", "Zion Hall"],
} as const;
type Destination = keyof typeof names;
type Row = [Destination, Point];
type WalkingSign = { pole: WorldPoint; from: Point; at: Point; front: Row[]; back: Row[] };

const fork: Point = [-112.9, 463.3];
const crossing: Point = [-128.1, 506.1]; // OSM crossing on the road, before the library forecourt.
const walkingSigns: WalkingSign[] = [
  // 1212021712, 1718 and 1722 show open paving here up to the plaza
  // bollards. Keep the separate two-sided sign at the library crossing.
  { pole: { x: -131.3, z: 500.7 }, from: fork, at: crossing,
    front: [["library", [-121.5, 508.4]], ["hall", fork]], back: [["hall", fork], ["gate", fork]] },
  { pole: { x: -171, z: 573.8 }, from: [-166.4, 550.3], at: [-173, 569.6],
    front: [["practice", [-184, 571.2]], ["eastGate", [-165.4, 567.9]]],
    back: [["library", [-166.4, 550.3]], ["practice", [-184, 571.2]]] },
  { pole: { x: 37.8, z: 528.3 }, from: [31.6, 523.6], at: [33.5, 521.2],
    front: [["eastGate", [142.5, 581.3]], ["library", [34.5, 518.3]]],
    back: [["practice", [31.6, 523.6]], ["library", [34.5, 518.3]]] },
  { pole: { x: -313.7, z: 389.3 }, from: [-275.6, 387.1], at: [-316.1, 383.6],
    front: [["lake", [-365.4, 376.3]], ["zion", [-344, 392.1]]],
    back: [["gate", [-275.6, 387.1]], ["lake", [-365.4, 376.3]]] },
  { pole: { x: -271.4, z: 607.9 }, from: [-224.1, 611.1], at: [-275.8, 603.5],
    front: [["zion", [-279, 619]], ["lake", [-342.1, 593.7]]],
    back: [["practice", [-224.1, 611.1]], ["zion", [-279, 619]]] },
];

function bearing(a: Point, b: Point) { return Math.atan2(b[0] - a[0], b[1] - a[1]); }

function label(text: string, at: Frame, yaw: number, x: number, y: number, z: number,
  width: number, height: number, color = "#fffdf5"): WorldLabel {
  const [baseX, , baseZ] = at(0, 0, 0);
  return { text, center: at(x, y, z), groundAnchor: { x: baseX, z: baseZ },
    right: [Math.cos(yaw), -Math.sin(yaw)], width, height, color };
}

const routeLabels: WorldLabel[] = [];
for (const [side, top, lines] of [
  ["left", 0.76, ["브니엘관", "에덴관", "제명호"]],
  ["right", 0.76, ["대학교회", "시온관", "대강당"]],
  ["right", -0.15, ["태강삼육", "다니엘·요한관", "체육문화센터"]],
] as const) {
  lines.forEach((text, i) => {
    const width = Math.min(1.17, text.length * 0.183);
    const x = side === "left" ? -1.42 + width / 2 : 1.41 - width / 2;
    routeLabels.push(label(text, blue, blueYaw, boardX + x, boardY + top - i * 0.255, faceZ, width, 0.195));
  });
}
for (const [letter, x, y] of [["C", -0.42, 0.04], ["B", -0.17, 0.04], ["A", -0.12, -0.14]] as const) {
  routeLabels.push(label(letter, blue, blueYaw, boardX + x, boardY + y, faceZ - 0.014, 0.13, 0.15, "#233949"));
}
const returnYaw = blueYaw + Math.PI;
routeLabels.push(label("정 문", blue, returnYaw, boardX, boardY + 0.34, -faceZ, 1.7, 0.42),
  label("↑", blue, returnYaw, boardX, boardY - 0.37, -faceZ, 0.53, 0.61));

const arrows = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];
for (const sign of walkingSigns) {
  const approach = bearing(sign.from, sign.at);
  for (const [yaw, rows] of [[approach, sign.front], [approach + Math.PI, sign.back]] as const) {
    const at = frame(sign.pole.x, sign.pole.z, yaw);
    rows.forEach(([destination, next], i) => {
      const angle = bearing(sign.at, next) - yaw;
      const arrow = arrows[(Math.round(angle / (Math.PI / 4)) % 8 + 8) % 8];
      const y = 3.08 - i * 0.58;
      const [title, subtitle] = names[destination];
      routeLabels.push(label(arrow, at, yaw, -1.19, y - 0.085, -0.097, 0.37, 0.37),
        label(title, at, yaw, 0.22, y, -0.097, 2.19, 0.27),
        label(subtitle, at, yaw, 0.22, y - 0.22, -0.097, 2.12, 0.125, "#dbeadd"));
    });
  }
}

export const wayfindingLabels = routeLabels;
export const signPosts = [bluePost, ...walkingSigns.map(sign => ({ ...sign.pole, radius: 0.13 }))];

function drawRoundaboutSign(mesh: WorldMesh) {
  const metal = 0x969e99, ivory = 0xf4f2df;
  mesh.batch("solid", bluePost);
  mesh.column(blue(0, 0, 0), blue(0, 4.94, 0), bluePost.radius, 0.085, metal, 10);
  // Horizontal sections use boxes because the mesh column primitive has horizontal end caps.
  for (let i = 0; i < 5; i++) {
    const start = i * Math.PI / 10, end = (i + 1) * Math.PI / 10;
    const x = (t: number, r: number) => -0.48 + r * Math.cos(t);
    const y = (t: number, r: number) => 4.94 + r * Math.sin(t);
    const points = [[start, 0.55], [end, 0.55], [end, 0.41], [start, 0.41]] as const;
    const front = points.map(([t, r]) => blue(x(t, r), y(t, r), -0.07));
    const rear = points.map(([t, r]) => blue(x(t, r), y(t, r), 0.07));
    mesh.quad(front[0], front[1], front[2], front[3], metal);
    mesh.quad(rear[3], rear[2], rear[1], rear[0], metal);
    mesh.quad(front[0], rear[0], rear[1], front[1], metal);
    mesh.quad(front[2], rear[2], rear[3], front[3], metal);
  }
  mesh.box(blue, -2.18, 5.35, 0, 3.45, 0.14, 0.14, metal);
  for (const x of [-0.78, 0.78]) mesh.box(blue, boardX + x, 5.02, 0, 0.085, 0.38, 0.10, metal);
  mesh.box(blue, boardX, boardY - boardHeight / 2, 0, boardWidth, boardHeight, 0.13, 0x194f83);
  const panel = (x: number, y: number, width: number, height: number, z = -0.067) =>
    mesh.box(blue, boardX + x, boardY + y, z, width, height, 0.006, ivory);
  for (const z of [-0.067, 0.067]) {
    panel(0, -0.892, 2.96, 0.017, z); panel(0, 0.879, 2.96, 0.017, z);
    for (const x of [-1.47, 1.47]) panel(x, -0.892, 0.017, 1.79, z);
  }

  const symbol = (x: number, y: number) => blue(boardX + x, boardY + y, -0.074);
  const cx = -0.29, cy = -0.11, radius = 0.28;
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, b = (i + 1) * Math.PI / 12;
    mesh.triangle(symbol(cx, cy), symbol(cx + radius * Math.cos(a), cy + radius * Math.sin(a)),
      symbol(cx + radius * Math.cos(b), cy + radius * Math.sin(b)), ivory);
  }
  panel(cx, cy - 0.53, 0.12, 0.29);
  for (const degrees of [-29, 38, 105]) {
    const a = degrees * Math.PI / 180, sin = Math.sin(a), cos = Math.cos(a);
    const arrow = (width: number, length: number) => symbol(cx + length * sin + width * cos, cy + length * cos - width * sin);
    mesh.quad(arrow(-0.04, 0.23), arrow(0.04, 0.23), arrow(0.04, 0.43), arrow(-0.04, 0.43), ivory);
    mesh.triangle(arrow(-0.087, 0.42), arrow(0.087, 0.42), arrow(0, 0.585), ivory);
  }
}

export function drawWayfinding(mesh: WorldMesh) {
  drawRoundaboutSign(mesh);
  for (const sign of walkingSigns) {
    const at = frame(sign.pole.x, sign.pole.z, bearing(sign.from, sign.at));
    mesh.batch("solid", sign.pole);
    mesh.column(at(0, 0, 0), at(0, 2.3, 0), 0.13, 0.10, 0x7a8882, 8);
    mesh.box(at, 0, 2.05, 0, 3.18, 1.29, 0.16, 0x254b48);
    mesh.box(at, 0, 3.32, 0, 3.20, 0.045, 0.168, 0x9cafa7);
    mesh.box(at, 0, 2.70, 0, 2.88, 0.012, 0.165, 0x849992);
  }
}
