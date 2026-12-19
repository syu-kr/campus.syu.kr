import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { frame, openRing, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// 2020/2019 university completion records list B1 and five stories for both.
// Relative roof samples come from VWorld LoD4, checked against June 2026 road views.
export const penielBuildingId = 1535572118;
export const salemBuildingId = 382309971;
export const penielRoofHeight = 23.25;
export const salemRoofHeight = 22.90;

const pale = 0xdedfd9, dark = 0x818b8b, glass = 0x486a7b;
const atHeight = ({ x, z }: WorldPoint, y: number): Vertex => [x, y, z];
const interpolate = (a: WorldPoint, b: WorldPoint, t: number): WorldPoint =>
  ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

function dormRoof(mesh: WorldMesh, front: WorldPoint[], back: WorldPoint[], h: number) {
  // The corrugated roof wraps around a recessed roof court at the inside bend.
  // Both terminal sections are roofed right across to the front parapet.
  const eave = h - 1.68, flat = h - 1.26;
  const across = (end: number, t: number) => interpolate(front[end], back[end], t);
  const roofHeight = (t: number) => t <= 0.55 ? eave + (h - eave) * t / 0.55 :
    eave + (h - eave) * (1 - t) / 0.45;
  const bands = [0.34, 0.55, 0.74, 1];
  for (let wing = 0; wing < 2; wing++) {
    const vertex = (t: number, s: number, y: number) => atHeight(interpolate(across(wing, t), across(wing + 1, t), s), y);
    for (let i = 0; i + 1 < bands.length; i++) {
      const [a, b] = bands.slice(i, i + 2);
      mesh.quad(vertex(a, 0, roofHeight(a)), vertex(a, 1, roofHeight(a)),
        vertex(b, 1, roofHeight(b)), vertex(b, 0, roofHeight(b)), i === 0 ? 0xc4ced0 : 0xa8b7be);
    }
    const end = wing === 0 ? 0 : 0.82, farEnd = wing === 0 ? 0.18 : 1;
    mesh.quad(vertex(0, end, eave), vertex(0, farEnd, eave),
      vertex(0.34, farEnd, roofHeight(0.34)), vertex(0.34, end, roofHeight(0.34)), 0xc9d0cf);
    const court = wing === 0 ? 0.18 : 0, courtEnd = wing === 0 ? 1 : 0.82;
    mesh.quad(vertex(0, court, flat), vertex(0, courtEnd, flat),
      vertex(0.34, courtEnd, flat), vertex(0.34, court, flat), 0x8a9385);
    mesh.quad(vertex(0.34, court, flat), vertex(0.34, court, roofHeight(0.34)),
      vertex(0.34, courtEnd, roofHeight(0.34)), vertex(0.34, courtEnd, flat), 0xc1c8c6);
    const width = Math.hypot(front[wing + 1].x - front[wing].x, front[wing + 1].z - front[wing].z);
    for (let i = 1; i < Math.floor(width / 0.69); i++) {
      const s = i * 0.69 / width;
      for (let b = 0; b + 1 < bands.length; b++) {
        const [u, v] = bands.slice(b, b + 2);
        mesh.quad(vertex(u, s, roofHeight(u) + 0.035), vertex(v, s, roofHeight(v) + 0.035),
          vertex(v, s + 0.02 / width, roofHeight(v) + 0.035),
          vertex(u, s + 0.02 / width, roofHeight(u) + 0.035), 0x8f9fa7);
      }
    }
  }
  for (const i of [0, 2]) {
    const endBands = [0, ...bands];
    for (let j = 0; j + 1 < endBands.length; j++) {
      const [a, b] = endBands.slice(j, j + 2), p = across(i, a), q = across(i, b);
      mesh.quad(atHeight(p, eave), atHeight(p, roofHeight(a)), atHeight(q, roofHeight(b)), atHeight(q, eave), 0xa9b4b7);
    }
  }
}

// The school residence photographs and Kakao 1212021476 / 1212021522 show
// mirrored forecourts. On the entrance wing, the continuous glass stops at
// the portal. Only the other wing has the three-light bay near the bend.
function drawCourtWindows(mesh: WorldMesh, at: Frame, width: number, bend: number,
  portal: number | undefined, recess: number) {
  const corner = portal === undefined ? 2.9 : 0;
  const start = bend === 0 ? corner : 0, end = bend === 0 ? width : width - corner;
  // Count the bays from the forecourt rather than their projected OSM length.
  // Peniel's short wing also has six pairs after the corner, not five.
  const pairs = corner ? 6 : 7;
  const pitch = (end - start) / pairs;
  const aluminum = 0xc3ceca;
  // The stone panels run behind the window trim, stopping below the grey belt.
  for (const y of [0.58, 1.27, 1.96, 2.65, 3.34, 4.03, 4.72, 5.41, 6.10]) {
    frontFace(at, mesh, 0, width, y, y + 0.021, -0.009, 0xbebfba);
  }
  if (portal !== undefined) {
    const left = bend === 0 ? portal + 3.34 : 0.82;
    const right = bend === 0 ? width - 0.82 : portal - 2.795;
    frontFace(at, mesh, left, right, 0.33, 3.01, -0.048, 0x54828a);
    const panes = Math.round((right - left) / 1.26);
    for (let i = 0; i <= panes; i++) {
      const x = left + (right - left) * i / panes;
      frontFace(at, mesh, x - 0.032, x + 0.032, 0.33, 3.01, -0.069, 0x374748);
    }
    for (const y of [0.29, 2.31, 3.01]) frontFace(at, mesh, left, right, y, y + 0.06, -0.069, 0x374748);
  }
  // Naver A-L5H_cmDqPvarxgE_Go8g and the Salem court photograph show
  // a single narrow light under the three-light bay, then paired windows.
  // The low opening sash faces the court, the upper row has a top transom.
  const lowerBay = (u: number) => {
    if (corner) {
      frontFace(at, mesh, u - 0.48, u + 0.48, 0.84, 2.79, -0.057, 0x81a1a7);
      frontFace(at, mesh, u - 0.48, u + 0.48, 0.84, 1.32, -0.066, 0x354952);
      frontFace(at, mesh, u - 0.48, u + 0.48, 1.32, 1.38, -0.075, aluminum);
      frontFace(at, mesh, u - 0.52, u + 0.52, 2.79, 3.19, -0.070, 0xc5c9c3);
    }
    frontFace(at, mesh, u - 0.48, u + 0.48, 4.62, 6.31, -0.057, glass);
    frontFace(at, mesh, u - 0.48, u + 0.48, 5.85, 5.91, -0.075, aluminum);
    frontFace(at, mesh, u - 0.52, u + 0.52, 4.39, 4.62, -0.070, 0xbac1bc);
  };
  if (corner) lowerBay(bend === 0 ? corner / 2 : width - corner / 2);
  for (let i = 0; i < pairs; i++) {
    const center = start + (i + 0.5) * pitch;
    lowerBay(center - 0.21 * pitch);
    lowerBay(center + 0.21 * pitch);
    // Light stone joints on both levels, below the projecting grey belt.
    frontFace(at, mesh, start + i * pitch, start + i * pitch + 0.035, 0.23, 6.38, -0.012, 0xb9bbb6);
  }
  for (let floor = 0; floor < 4; floor++) {
    const y = 7.49 + floor * 3.29;
    if (corner) {
      const left = bend === 0 ? 0.11 : end + 0.11;
      const right = left + corner - 0.22;
      frontFace(at, mesh, left, right, y - 0.22, y + 2.12, -0.05, 0x648ca4);
      for (let j = 0; j <= 3; j++) {
        const u = left + (right - left) * j / 3;
        frontFace(at, mesh, u - 0.032, u + 0.032, y - 0.22, y + 2.12, -0.064, aluminum);
      }
      for (const v of [y - 0.22, y + 0.54, y + 2.06]) frontFace(at, mesh, left, right, v, v + 0.06, -0.066, aluminum);
    }
    for (let i = 0; i < pairs; i++) {
      const center = start + (i + 0.5) * pitch;
      const half = 0.39 * pitch;
      frontFace(at, mesh, center - half, center + half, y, y + 2.29, -0.031, recess);
      for (const u of [center - 0.21 * pitch, center + 0.21 * pitch]) {
        frontFace(at, mesh, u - 0.55, u + 0.55, y + 0.10, y + 1.92, -0.054, aluminum);
        frontFace(at, mesh, u - 0.48, u + 0.48, y + 0.16, y + 1.86, -0.066, glass);
        frontFace(at, mesh, u - 0.48, u + 0.48, y + 1.43, y + 1.48, -0.078, aluminum);
      }
    }
  }
}

export function drawWestDormExterior(mesh: WorldMesh, source: readonly WorldPoint[], id: number) {
  const salem = id === salemBuildingId;
  const height = salem ? salemRoofHeight : penielRoofHeight;
  const brick = salem ? 0xbf8464 : 0xbe8061;
  const recess = salem ? 0x845744 : 0x815348;
  const band = 6.55, eave = height - 1.68;
  const front = (salem ? [3, 2, 1] : [0, 1, 2]).map(i => source[i]);
  const back = (salem ? [4, 5, 0] : [5, 4, 3]).map(i => source[i]);
  const ring = openRing(source);
  mesh.batch("solid", ring[0]);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], width = Math.hypot(a.x - b.x, a.z - b.z);
    const at = frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
    const endWall = width < 18;
    frontFace(at, mesh, 0, width, -0.8, band, 0, pale);
    // The Peniel north and Salem west lane views show slate cladding and
    // split stair glazing on the short wing. Keep the far ends independent.
    const shortTip = salem ? front[0] : front[2];
    const shortEnd = endWall && (a === shortTip || b === shortTip);
    const upper = endWall ? (shortEnd ? 0x667684 : pale) : brick;
    frontFace(at, mesh, 0, width, band, eave, 0, upper);
    frontFace(at, mesh, 0, width, band - 0.17, band + 0.67, -0.027, dark);
    frontFace(at, mesh, 0, width, eave - 0.34, eave, -0.033, 0x8f9a9e);
    if (endWall) {
      const u = width * 0.52, half = shortEnd ? 1.08 : 0.45;
      const bottom = shortEnd ? 4.38 : 2.2;
      frontFace(at, mesh, u - half, u + half, bottom, eave - 0.62, -0.045, shortEnd ? 0x385060 : 0x7c9499);
      if (shortEnd) frontFace(at, mesh, u - 0.036, u + 0.036, bottom, eave - 0.62, -0.065, pale);
      for (let y = shortEnd ? band : 4.72; y < eave - 0.75; y += 3.08)
        frontFace(at, mesh, u - half, u + half, y, y + 0.07, -0.055, pale);
      continue;
    }
    if (a === front[1] || b === front[1]) {
      const portal = salem ? (a === front[1] ? 5.85 : undefined) : (b === front[1] ? width * 0.83 : undefined);
      drawCourtWindows(mesh, at, width, a === front[1] ? 0 : width, portal, recess);
      continue;
    }
    const bays = Math.max(1, Math.round(width / (salem ? 2.07 : 2.04)));
    const bay = width / bays;
    for (let j = 0; j < bays; j++) {
      const u = (j + 0.5) * bay;
      for (const [lower, upper] of [[1.04, 2.68], [4.16, 5.88]]) {
        frontFace(at, mesh, u - 0.44, u + 0.44, lower, upper, -0.057, glass);
        for (const y of [lower - 0.12, upper + 0.09])
          frontFace(at, mesh, u - 0.49, u + 0.49, y, y + 0.04, -0.070, 0xb0b3ab);
      }
      for (let floor = 0; floor < 4; floor++) {
        const y = band + 0.94 + floor * 3.29;
        frontFace(at, mesh, u - 0.67, u + 0.67, y, y + 2.10, -0.032, recess);
        frontFace(at, mesh, u - 0.52, u + 0.50, y + 0.13, y + 1.92, -0.052, 0xbdc1ba);
        frontFace(at, mesh, u - 0.45, u + 0.43, y + 0.22, y + 1.84, -0.065, glass);
        frontFace(at, mesh, u - 0.44, u + 0.42, y + 1.35, y + 1.40, -0.079, 0xb6c1bd);
      }
    }
  }
  dormRoof(mesh, front, back, height);
}
