import type { WorldPoint } from "./campusWorld";
import { pavingAlong } from "./pavementFinish";
import { frame, type WorldMesh } from "./worldMesh";

export const lakeTrailColor = 0xb4a180;
export const lakeTrailFinish = pavingAlong("concrete", { x: -675, z: 316 });

export function westLakeTrailPoints(points: readonly WorldPoint[]) {
  // The April ground photos show a dry path bending around the southwestern
  // bank. Insert a station before OSM node 10281591094 so its ribbon stays on land.
  const bend = points.findIndex(({ x, z }) => x === -777.4 && z === 280.6);
  return bend > 0 ? [...points.slice(0, bend), { x: -774.15, z: 272.9 }, ...points.slice(bend)] : points;
}

// SYU VR B and the April 2026 shoreline photos show the earth track between the
// ropes widening at the eastern bend, then pale embedded stones at the deck approach.
const eastWalk = [
  { x: -713.4, z: 262.3, half: 0.85 }, { x: -693.2, z: 280.5, half: 1.12 },
  { x: -683.1, z: 289.2, half: 1.28 }, { x: -675.8, z: 309.5, half: 1.43 },
  { x: -676, z: 325.7, half: 1.41 }, { x: -681.4, z: 342.5, half: 1.28 },
  { x: -686.8, z: 348.7, half: 0.82 },
];

// Fit the boardwalk to the open northeast bank in the 2026 drone views. Its two
// fingers stop against the existing water boundary. Board widths and heights are visual estimates.
const deckOrigin = { x: -685.3, z: 344.8 };
const deckYaw = -Math.PI / 2 + 0.025;
const atDeck = frame(deckOrigin.x, deckOrigin.z, deckYaw);
const deckHeight = 0.20, apronHeight = 0.045;
const apron = { left: -1.26, right: 1.23, near: -5.45, far: 0 };
const deckSections = [
  { left: -1.12, right: 1.08, near: 0, far: 28.4 },
  { left: -5.95, right: -1.12, near: 8.5, far: 11.5 },
  { left: -7.12, right: -1.12, near: 19.75, far: 23.15 },
];
const sin = Math.sin(deckYaw), cos = Math.cos(deckYaw);

function inPanel(u: number, v: number, panel: typeof apron) {
  return u >= panel.left && u <= panel.right && v >= panel.near && v <= panel.far;
}

function approachHeight(v: number) {
  return apronHeight + (deckHeight - apronHeight) * Math.max(0, Math.min(1, (v + 1.65) / 1.65));
}

export function lakePavingHeight(x: number, z: number) {
  if (x < -716 || x > -679 || z < 337 || z > 349) return 0;
  const dx = x - deckOrigin.x, dz = z - deckOrigin.z;
  const u = dx * cos - dz * sin, v = dx * sin + dz * cos;
  if (inPanel(u, v, apron)) return approachHeight(v);
  return deckSections.some(panel => inPanel(u, v, panel)) ? deckHeight : 0;
}

function drawEastTrack(mesh: WorldMesh) {
  const side = (index: number, offset: number) => {
    const p = eastWalk[index];
    const a = eastWalk[Math.max(0, index - 1)], b = eastWalk[Math.min(eastWalk.length - 1, index + 1)];
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    return [p.x + dz * p.half * offset / length, 0.034, p.z - dx * p.half * offset / length] as const;
  };
  mesh.withPaving(lakeTrailFinish, () => {
    for (let i = 1; i < eastWalk.length; i++) {
      const a = side(i - 1, -1), b = side(i, -1), c = side(i, 1), d = side(i - 1, 1);
      mesh.quad([...a], [...b], [...c], [...d], i % 2 ? lakeTrailColor : 0xb6a181);
    }
  });
}

function drawDeck(mesh: WorldMesh) {
  const stone = pavingAlong("concrete", deckOrigin);
  mesh.withPaving(stone, () => {
    for (const [near, far] of [[apron.near, -1.65], [-1.65, 0]]) {
      const a = approachHeight(near), b = approachHeight(far);
      mesh.quad(atDeck(apron.left, a, near), atDeck(apron.left, b, far),
        atDeck(apron.right, b, far), atDeck(apron.right, a, near), 0xb4ac97);
    }
    for (let i = 0; i < 14; i++) {
      const u = -0.82 + i % 3 * 0.81 + Math.sin(i * 4) * 0.12;
      const v = -5.02 + Math.floor(i / 3) * 0.74;
      const corner = (du: number, dv: number) => atDeck(u + du, approachHeight(v + dv) + 0.004, v + dv);
      mesh.quad(corner(-0.30, -0.19), corner(-0.24, 0.23), corner(0.29, 0.18), corner(0.22, -0.24),
        [0xb6b0a0, 0xa5a498, 0xc0b7a6][i % 3]);
    }
  });
  const color = 0x777269, edge = 0x635c53;
  for (const { left, right, near, far } of deckSections) {
    const [a,b,c,d] = [atDeck(left, deckHeight, near), atDeck(left, deckHeight, far),
      atDeck(right, deckHeight, far), atDeck(right, deckHeight, near)];
    const lower = ([x, ,z]: typeof a): typeof a => [x, 0.047, z];
    mesh.quad(a, b, c, d, color);
    for (const [p, q] of [[a,b], [b,c], [c,d], [d,a]]) mesh.quad(lower(p), p, q, lower(q), edge);
    // Board joints run across the main path and across each perpendicular pier.
    for (let t = near === 0 ? near + 0.18 : left + 0.18; t < (near === 0 ? far : right) - 0.05; t += 0.18) {
      const y = deckHeight + 0.002, seam = 0.010;
      if (near === 0) mesh.quad(atDeck(left, y, t), atDeck(left, y, t + seam), atDeck(right, y, t + seam), atDeck(right, y, t), 0x615d55);
      else mesh.quad(atDeck(t, y, near), atDeck(t, y, far), atDeck(t + seam, y, far), atDeck(t + seam, y, near), 0x615d55);
    }
  }
}

// The shoreline stones seen across the lake from the boardwalk sit at water level,
// below the western pavilion and away from the clipped western trail.
function drawBankStone(mesh: WorldMesh) {
  const bank = [
    { x: -761.85, z: 314.60 }, { x: -758.15, z: 301.20 }, { x: -763.50, z: 290.25 },
  ];
  mesh.batch("solid", bank[1]);
  for (const [i, b] of bank.slice(1).entries()) {
    const a = bank[i], dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    const at = frame(a.x, a.z, Math.atan2(dx, dz));
    const count = Math.ceil(length / 1.12), course = length / count;
    // Keep the capped tops and broken joints facing the water. A single
    // darker face closes the side against the bank behind the stones.
    const block = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) => {
      const left = x - w / 2, right = x + w / 2, near = z - d / 2, far = z + d / 2;
      mesh.quad(at(left, y, far), at(left, y + h, far), at(left, y + h, near), at(left, y, near), color);
      mesh.quad(at(left, y + h, near), at(left, y + h, far), at(right, y + h, far), at(right, y + h, near), color);
    };
    mesh.quad(at(0.20, 0.025, 0), at(0.20, 0.29, 0), at(0.20, 0.29, length), at(0.20, 0.025, length), 0x7c8078);
    for (let n = 0; n < count; n++) {
      const center = (n + 0.50) * course;
      block(0, 0.018, center, 0.43, 0.22, course - 0.035, n % 2 ? 0x91928c : 0x999a93);
      block(0.058, 0.236, Math.min(length - course / 2, center + 0.15), 0.38, 0.14, course - 0.055,
        n % 3 ? 0xa2a098 : 0x8b8e84);
    }
  }
}

export function drawLakePaving(mesh: WorldMesh) {
  mesh.batch("ground");
  drawEastTrack(mesh);
  drawDeck(mesh);
  drawBankStone(mesh);
}
