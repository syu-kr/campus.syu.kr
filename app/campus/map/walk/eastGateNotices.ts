import type { WorldLabel } from "./worldLabels";
import type { Frame, WorldMesh } from "./worldMesh";

// June 2026, Kakao 1212020992 → 0988 → 0984, looking back from 0979.
// Distances are estimates from the fence bays. These are dated street decorations.
const notices = [
  { side: -1, station: -18.6, width: 5.8, color: 0xfff8ec, accent: 0xe59852 },
  { side: -1, station: -11.2, width: 8.4, color: 0xab8bb9, accent: 0xdf7793 },
  { side: 1, station: -9.9, width: 6.4, color: 0xf7f9f5, accent: 0x43aec2 },
];
const pink = "#b93651", charcoal = "#34343f";
const slogans = [
  [["담배", pink], [" 없는 우리 ", charcoal], ["교정", pink], ["! ", charcoal], ["함께", pink], [" 웃는 우리 ", charcoal], ["친구", pink]],
  [],
  [["금연", pink], ["과 ", charcoal], ["금주", pink], ["! 모두의 생을 위한 아름다운 ", charcoal], ["연주", pink]],
];

export function approachNotices(at: Frame, bearing: number) {
  const labels: WorldLabel[] = [];
  for (const [index, { side, station, width }] of notices.entries()) {
    // Reading direction reverses between the two sides of the road.
    const text = (caption: string, offset: number, y: number, w: number, h: number, color: string) => {
      labels.push({ text: caption, color, height: h, width: w, center: at(side * 7.377, y, station - side * offset),
        right: [-side * Math.sin(bearing), -side * Math.cos(bearing)] });
    };
    if (index === 1) {
      for (const [row, line] of ["승용차", "5부제", "참여합시다"].entries()) {
        text(line, -3.44, 1.45 - row * 0.31, 1.14, 0.25, "#fffafa");
      }
      for (let i = 0; i < 5; i++) {
        text(["월", "화", "수", "목", "금"][i], i * 1.09 - 2.18, 1.4, 0.39, 0.18, "#fffaf5");
        text(i * 2 + "·" + (i * 2 + 1), i * 1.09 - 2.18, 1.02, 0.73, 0.29, charcoal);
      }
    } else {
      const words = slogans[index];
      const units = (s: string) => Array.from(s).reduce((sum, ch) => sum + (ch === " " || ch === "!" ? 0.42 : 1), 0);
      const unit = width * 0.84 / units(words.map(([word]) => word).join(""));
      let x = -width * 0.42;
      for (const [word, color] of words) {
        const length = unit * units(word);
        text(word, x + length / 2, 1.21, length, 0.29, color);
        x += length;
      }
      text("삼육대학교", 0, 0.82, 0.62, 0.107, "#344768");
    }
  }
  return labels;
}

export function drawApproachNotices(mesh: WorldMesh, at: Frame) {
  // Green wire fence and fastening cords, wholly outside the tactile paving.
  for (const side of [-1, 1]) {
    const u = side * 7.52;
    const color = side > 0 ? 0x789742 : 0x426a4f;
    for (let i = 0; i <= 13; i++) {
      const v = -2.2 - 1.75 * i;
      mesh.box(at, u, 0.09, v, 0.078, 1.9, 0.078, color);
      if (i === 13) break;
      for (let j = 1; j < 9; j++) {
        const z = v - 1.75 * j / 9;
        mesh.quad(at(u, 0.15, z), at(u, 1.9, z), at(u, 1.9, z - 0.017), at(u, 0.15, z - 0.017), color);
      }
    }
    for (let rail = 0; rail <= 9; rail++) {
      const y = 0.17 + rail * 0.19;
      mesh.quad(at(u, y, -2.2), at(u, y, -24.95), at(u, y + 0.024, -24.95), at(u, y + 0.024, -2.2), color);
    }
  }

  for (const [index, { side, station, width, color, accent }] of notices.entries()) {
    const face = (x: number, y: number, depth = 0) => at(side * (7.425 - depth), y, station - side * x);
    const half = width / 2;
    const fold = (x: number, y: number) => face(x, y + 0.137 * (x / half) ** 2, 0.014 * Math.sin(x * 3.4));
    for (let i = -6; i < 6; i++) {
      const a = i * half / 6, b = (i + 1) * half / 6;
      mesh.quad(fold(a, 0.61), fold(a, 1.67), fold(b, 1.67), fold(b, 0.61), color);
    }
    for (const sign of [-1, 1]) {
      const end = sign * half;
      for (const y of [0.61, 1.67]) {
        mesh.column(fold(end, y), at(side * 7.52, y < 1 ? 0.48 : 1.92, station - side * (end + sign * 0.27)),
          0.013, 0.013, 0xd6d3ba, 4, false);
      }
      if (index !== 1) {
        mesh.triangle(face(end, 0.75, 0.022), face(end, 1.15, 0.022), face(end * 0.62, 0.68, 0.022), accent);
        mesh.triangle(face(end, 0.76, 0.029), face(end, 0.96, 0.029), face(end * 0.71, 0.71, 0.029),
          side > 0 ? 0x4971b1 : 0xd85944);
      }
    }
    if (index === 1) for (let i = -2; i <= 2; i++) {
      const a = i * 1.09 - 0.505, b = a + 1.01;
      mesh.quad(face(a, 0.76, 0.023), face(a, 1.25, 0.023), face(b, 1.25, 0.023), face(b, 0.76, 0.023), 0xf5eeeb);
      mesh.quad(face(a, 1.25, 0.023), face(a, 1.55, 0.023), face(b, 1.55, 0.023), face(b, 1.25, 0.023), accent);
    }
  }
}
