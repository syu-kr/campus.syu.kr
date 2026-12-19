import type { WorldPoint } from "./campusWorld";
import { distanceToEdge, insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import { frame, type Vertex, type WorldMesh } from "./worldMesh";

// C-02 (2025) aligned to Eden Hall, checked against the June 2026 Kakao
// cameras 1212021606–1640. This paved road is NORTH of the R49 woodland
// trail. Where the two meet only the observed asphalt covers the trail.
const points = (pairs: number[][]) => pairs.map(([x, z]) => ({ x, z }));
const inner = points([
  [-460.51, 496.4], [-460.95, 491.2], [-460.32, 487.6], [-457.93, 484.05],
  [-454.93, 481.42], [-450.58, 478.63], [-445.91, 476.50], [-437.95, 475.00],
  [-428.2, 473.7], [-418.05, 472.56], [-409.54, 471.44], [-402.14, 470.75],
  [-394.56, 470.63], [-388.46, 471.33], [-385.26, 472.43], [-378.58, 472.74],
]);
const outer = points([
  [-465.31, 496.4], [-466.0, 489.61], [-465.89, 485.94], [-462.85, 482.52],
  [-458.23, 477.97], [-452.28, 474.71], [-446.69, 472.04], [-438.43, 469.85],
  [-428.29, 468.38], [-418.42, 467.49], [-408.35, 466.32], [-398.75, 465.02],
  [-393.52, 463.97], [-389.73, 462.50], [-386.87, 460.16], [-378.58, 459.28],
]);
export const rodemSouthSeam = [inner[0], outer[0]];
export const rodemLaneLevel = 0.034;
export const edenRodemPavement = [...inner, ...outer.slice().reverse()];
// 1611 and 1615 show the gravel fan past the south wall of Rodem A.
const gravel = [outer[0], outer[1], outer[2],
  ...points([[-472.25, 489.96], [-479.15, 494.80], [-477.74, 497.12], [-470.68, 493.76]])];
// Naver mbmmurAg4ltl-pWeb4Thpw (Feb 2026): a red spur breaks the north
// kerb opposite the unbroken woodland kerb. Its far end is not visible.
const junction = (x: number) => ({
  x, z: inner[7].z + (inner[8].z - inner[7].z) * (x - inner[7].x) / (inner[8].x - inner[7].x),
});
const spur = [junction(-434.8), junction(-431.15),
  ...points([[-432.09, 475.01], [-432.28, 477.36], [-434.37, 477.6], [-434.25, 475.26]])];

// 1615 looking back at the gravel fan, 1627 and 1640 looking west:
// raised stone on the wooded side, uninterrupted opposite the red spur.
// Keep the estimated 16 cm width outside the carriageway. The small
// bevels allow both faces to follow the terrain across DEM cell edges.
const curbTop = rodemLaneLevel + 0.09;
const bevel = 0.02, curbWidth = 0.16;
const woodlandEdge = [gravel[3], ...outer.slice(2, 13)];
const normals = woodlandEdge.slice(1).map(({ x, z }, i) => {
  const dx = x - woodlandEdge[i].x, dz = z - woodlandEdge[i].z;
  const length = Math.hypot(dx, dz);
  return { x: dz / length, z: -dx / length };
});
const sections = woodlandEdge.map(({ x, z }, i) => {
  const a = normals[i - 1] ?? normals[0], b = normals[i] ?? a;
  const scale = 1 / (1 + a.x * b.x + a.z * b.z);
  return [0, bevel, curbWidth - bevel, curbWidth].map(offset => ({
    x: x + (a.x + b.x) * offset * scale, z: z + (a.z + b.z) * offset * scale,
  }));
});
const woodlandCurb = [...woodlandEdge, ...sections.map(row => row[3]).reverse()];

export function edenRodemLaneHeight(x: number, z: number) {
  if (x < -480 || x > -378 || z < 459 || z > 498) return;
  if (insideRing(x, z, edenRodemPavement)) return rodemLaneLevel;
  if (insideRing(x, z, gravel)) return 0.028;
  if (insideRing(x, z, spur)) return 0.047;
  if (insideRing(x, z, woodlandCurb)) {
    // Match both sloped faces, including the oblique crossing of R49.
    let edge = bevel;
    for (let i = 1; i < sections.length; i++) {
      for (const side of [0, 3])
        edge = Math.min(edge, distanceToEdge({ x, z }, sections[i - 1][side], sections[i][side]));
    }
    return curbTop * (edge / bevel);
  }
}

// The blue post and round mirror stand on the outside of the turn.
// The temporary forest-work banner between them is not a permanent sign.
const call = { x: -459.28, z: 478.36 };
const mirror = { x: -463.83, z: 482.60 };
const lamps = [{ x: -459.07, z: 486.55 }, { x: -435.62, z: 475.37 }];
export const edenRodemFixtures = [call, mirror, ...lamps].map(({ x, z }, i) => {
  const r = i ? 0.06 : 0.16;
  return { points: points([[x-r,z-r], [x+r,z-r], [x+r,z+r], [x-r,z+r]]) };
});

function curb(mesh: WorldMesh, edge: WorldPoint[]) {
  for (let i = 1; i < edge.length; i++) {
    const a = edge[i - 1], b = edge[i];
    const at = frame(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    mesh.quad(at(-0.08, 0.051, 0), at(-0.08, 0.051, d), at(0.08, 0.051, d), at(0.08, 0.051, 0), 0xb7b4a8);
  }
}

export function drawEdenRodemLane(mesh: WorldMesh) {
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("asphalt", inner[0]), () => {
    // Short cross sections avoid extraneous subdivisions over the DEM cells.
    for (let i = 1; i < inner.length; i++) {
      mesh.floor([inner[i - 1], inner[i], outer[i], outer[i - 1]], rodemLaneLevel, 0x878682);
    }
  });
  mesh.withPaving(pavingAlong("gravel", outer[1]), () => mesh.floor(gravel, 0.028, 0xb3a68d));
  mesh.withPaving(pavingAlong("brick", spur[0], spur[1]), () => mesh.floor(spur, 0.047, 0xad766e));
  for (let i = 1; i < sections.length; i++) {
    const [a, b, c, d] = sections[i - 1], [e, f, g, h] = sections[i];
    const top = (p: WorldPoint): Vertex => [p.x, curbTop, p.z];
    const base = (p: WorldPoint): Vertex => [p.x, 0, p.z];
    mesh.quad(base(a), base(e), top(f), top(b), 0xa59e93);
    mesh.quad(top(b), top(f), top(g), top(c), 0xbeb9ac);
    mesh.quad(top(c), top(g), base(h), base(d), 0x969180);
  }
  // Dark transverse joint where the gravel meets the bend in 1615.
  const a = outer[1], b = outer[2];
  mesh.quad([a.x, 0.039, a.z], [b.x, 0.039, b.z],
    [b.x - 0.10, 0.039, b.z], [a.x - 0.10, 0.039, a.z], 0x534e47);
  curb(mesh, [...inner.slice(0, 8), spur[0], spur[5], spur[4]]);
  curb(mesh, [spur[3], spur[2], spur[1], inner[8], inner[9]]);

  mesh.batch("solid", call);
  const post = frame(call.x, call.z, 1.85);
  mesh.box(post, 0, 0, 0, 0.29, 2.98, 0.29, 0x1f4d92);
  mesh.box(post, 0, 1.05, 0, 0.32, 0.30, 0.32, 0x384764);
  mesh.box(post, 0, 2.91, 0, 0.31, 0.08, 0.31, 0x5a7baa);
  const disk = frame(mirror.x, mirror.z, -1.87);
  mesh.column(disk(0, 0, 0), disk(0, 2.11, 0), 0.04, 0.04, 0x966743, 4, false);
  const edge = (i: number): Vertex => disk(0.41 * Math.cos(i * Math.PI / 5), 2.30 + 0.41 * Math.sin(i * Math.PI / 5), 0);
  for (let i = 0; i < 10; i++) mesh.triangle(edge(i), edge(i + 1), disk(0, 2.30, -0.08), i < 5 ? 0x91a99d : 0xc3c4b4);

  // 1611 / 1622: twin globes just inside the curved planting strip.
  for (const lamp of lamps) {
    mesh.batch("solid", lamp);
    const at = frame(lamp.x, lamp.z, 0.84);
    mesh.column(at(0, 0, 0), at(0, 3.22, 0), 0.065, 0.04, 0x858882, 4, false);
    for (const u of [-0.37, 0.37]) {
      mesh.column(at(0, 3.12, 0), at(u, 3.02, 0), 0.032, 0.032, 0x656557, 3, false);
      mesh.column(at(u, 2.62, 0), at(u, 2.97, 0), 0.10, 0.23, 0xe7e4cf, 4, false);
      mesh.column(at(u, 2.97, 0), at(u, 3.07, 0), 0.26, 0, 0x6c6c5d, 4, false);
    }
  }

  mesh.withFinish("greenery", () => {
    for (const [x, z, w, h] of [[-459.0, 491.7, 1.6, 1.0], [-458.4, 489.1, 1.6, 1.5],
      [-456.9, 486.7, 1.9, 1.2], [-453.3, 482.3, 1.1, 0.68], [-450.8, 480.6, 1.4, 0.72],
      [-448.4, 480.2, 1.45, 0.86], [-443.2, 477.85, 1.3, 1.04], [-440.9, 477.3, 1.5, 1.09]]) {
      mesh.batch("solid", { x, z });
      mesh.column([x, 0.08, z], [x, h, z], w, 0, h < 1 ? 0x7fa046 : 0x567638, 6);
    }
  });
}
