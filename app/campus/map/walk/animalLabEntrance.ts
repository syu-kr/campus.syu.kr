import { labCornerFootprints, slopeStart, slopeEnd } from "./labSidePath";
import { frontFace } from "./campusLandmarks";
import type { WorldPoint } from "./campusWorld";
import { greenhouseAsphalt } from "./eastParking";
import { roundedCrown } from "./eastPlanting";
import { insideRing } from "./groundMovement";
import { pavingAlong } from "./pavementFinish";
import type { WorldLabel } from "./worldLabels";
import { frame, type WorldMesh } from "./worldMesh";

// School VR 20 and Kakao 1212021288 (June 2026) show a glass vestibule beside
// the east brick wall. An asphalt incline meets the red paving just below the
// south-facing door. Heights are photographic estimates, including the sill.
export const animalLabBuildingId = 1535572121;
// VWorld's GIS building outline includes the low glazed protrusion on the east.
export const animalLabBuildingHeight = 4.8;
const outline = [[-95.64,701.53],[-95.23,699.32],[-97.42,699.19],[-96.65,693.58],
  [-113.90,691.01],[-114.60,696.49],[-116.88,696.05],[-117.21,698.34],
  [-115.11,698.73],[-115.75,704.41],[-98.83,706.92],[-97.91,701.19]].map(([x, z]) => ({ x, z }));
export const animalLabBuildingFootprint = { points: outline };
const [vestibuleNE, vestibuleSE, vestibuleSW, se, sw] = outline;
const vestibuleNW = outline[outline.length - 1];
const brickOutline = outline.slice(2).reverse();

function wall(a: WorldPoint, b: WorldPoint) {
  const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
  return { at: frame(a.x, a.z, yaw), width: Math.hypot(b.x - a.x, b.z - a.z), yaw };
}

const south = wall(sw, se), east = wall(se, vestibuleSW);
const glassFront = wall(vestibuleSW, vestibuleSE);
const vestibule = { x: (vestibuleSW.x + vestibuleSE.x) / 2, z: (vestibuleSW.z + vestibuleSE.z) / 2 };
const front = frame(vestibule.x, vestibule.z, glassFront.yaw);
const lower = slopeStart.y, landing = slopeEnd.y;
const point = (u: number, v: number, at = front): WorldPoint => {
  const [x, , z] = at(u, 0, v);
  return { x, z };
};
const approach = [
  { x: -90.25, z: 675.25 }, { x: -90.7, z: 684.3 }, { x: -92.4, z: 697.5 },
  point(0.95, -0.9), point(0, -0.48),
];
const [start, ahead] = approach;
export const animalLabEntrance = {
  start: { ...start, yaw: Math.atan2(ahead.x - start.x, ahead.z - start.z), pitch: -0.035 },
  door: approach[approach.length - 1], approach,
};

// S11 uses the shared driveway, not the long roof east of it. Keep the
// right edge west of both the shed and the woodshop as the paving changes.
export const woodshopApproach = [
  { x: -90.9, z: 682.3 }, { x: -90.1, z: 689.5 }, { x: -89.1, z: 696.8 },
];
// Kakao 1212021288, aligned with the east wall and the end of the brick bed.
// February Naver shows the asphalt by the retaining wall and the paved yard
// above. The seam is estimated 1.4 m short of the vestibule on this incline.
function slopeSection(z: number) {
  const fraction = (z - slopeStart.z) / (slopeEnd.z - slopeStart.z);
  return { z,
    left: slopeStart.left + (slopeEnd.left - slopeStart.left) * fraction,
    right: slopeStart.right + (slopeEnd.right - slopeStart.right) * fraction,
    y: lower + (landing - lower) * fraction,
  };
}
const brickStart = slopeSection(697.85);
const yardEnd = { z: 712.7, left: -99, right: -78.7, y: landing };
const sections = [
  { z: 676.7, left: -93.3, right: -88.75, y: lower },
  slopeStart, brickStart, slopeEnd,
  // Open out past the glass and the northwest corner of the long shed.
  // February imagery shows the brick yard continuing between the low roofs.
  { z: 702.2, left: -97.55, right: -87.1, y: landing },
  { z: 704.8, left: -98.25, right: -77.8, y: landing },
  yardEnd,
  // Fade the unpaved margin back to the terrain under the next roofs.
  { ...yardEnd, z: 716.2, y: 0 },
] as const;
const minX = Math.min(...sections.map(s => s.left)), maxX = Math.max(...sections.map(s => s.right));
const paved = sections.flatMap((a, i) => {
  const b = sections[i + 1];
  return b ? [{ a, b, points: [{ x: a.left, z: a.z }, { x: b.left, z: b.z },
    { x: b.right, z: b.z }, { x: a.right, z: a.z }] }] : [];
});

export function animalLabEntranceHeight(x: number, z: number) {
  const last = sections[sections.length - 1];
  if (z < sections[0].z || z > last.z || x < minX || x > maxX) return undefined;
  for (const { a, b, points } of paved) {
    if (insideRing(x, z, points)) return a.y + (b.y - a.y) * (z - a.z) / (b.z - a.z);
  }
}

const planter = [
  point(0.3,-1.42,south.at), point(south.width-0.45,-1.42,south.at), point(south.width+0.42,-1.02,south.at),
  point(0.38,-1.03,east.at), point(4.50,-0.91,east.at), point(4.62,-0.14,east.at),
  point(0.2,-0.14,east.at), point(south.width-0.45,-0.19,south.at), point(0.3,-0.19,south.at),
];
// Kakao 1212021288 looks up S11 past the concrete planting wall on
// the east. Follow the shed and workshop edge, keeping the lane open.
const yardBed = [
  { x: -87.32, z: 689.62 }, { x: -87.24, z: 701.91 },
  { x: -86.94, z: 701.91 }, { x: -85.55, z: 690.11 },
];
export const animalLabEntranceFootprints = [{ points: planter }, { points: yardBed }, ...labCornerFootprints];

function drawYardBed(mesh: WorldMesh) {
  const rim = 1.36;
  for (const [i, a] of yardBed.entries()) {
    const b = yardBed[(i + 1) % yardBed.length];
    mesh.quad([a.x, 0, a.z], [a.x, rim, a.z], [b.x, rim, b.z], [b.x, 0, b.z], 0xb1b0a4);
    mesh.quad([a.x, rim, a.z], [a.x, rim + 0.06, a.z], [b.x, rim + 0.06, b.z], [b.x, rim, b.z], 0xc9c9bd);
  }
  mesh.floor(yardBed, rim + 0.058, 0x52713f);
  for (const [x, z, height, radius] of [[-86.4, 691.76, 5.55, 1.96], [-86.69, 695.94, 6.08, 2.17]]) {
    mesh.column([x, rim, z], [x - 0.32, height, z], 0.138, 0.076, 0x665241, 5, false);
    const canopy = frame(x, z);
    mesh.withFinish("greenery", () => {
      roundedCrown(mesh, canopy, [-0.64, height, 0], radius, 1.78, 2.82, 0.18);
      roundedCrown(mesh, canopy, [-0.54, height - 1.42, -0.54], 1.47, 1.59, 2.01, 0.93);
      roundedCrown(mesh, canopy, [0, rim + 0.46, 0], 0.61, 0.86, 2.1, 0.51, true);
    });
  }
}

const signRight: [number, number] = [Math.cos(east.yaw), -Math.sin(east.yaw)];
export const animalLabEntranceLabels: WorldLabel[] = [{
  text: "실험동물연구센터", center: east.at(3.1, 2.35, -0.085), right: signRight,
  groundAnchor: vestibule, width: 3.65, height: 0.42, color: "#ede7dc", font: "sans-serif",
}, {
  text: "Lab Animal Research Center", center: east.at(3.1, 2.68, -0.086), right: signRight,
  groundAnchor: vestibule, width: 2.50, height: 0.18, color: "#ede7dc", font: "sans-serif",
}];

export function drawAnimalLabEntrance(mesh: WorldMesh) {
  mesh.batch("ground");
  const brickFinish = pavingAlong("brick", { x: brickStart.left, z: brickStart.z }, { x: slopeEnd.left, z: slopeEnd.z });
  for (const { a, b } of paved) {
    if (a === yardEnd) {
      mesh.quad([a.left, a.y, a.z], [b.left, b.y, b.z], [b.right, b.y, b.z], [a.right, a.y, a.z], 0x8c905f);
      continue;
    }
    const brickSurface = a.z >= brickStart.z;
    mesh.withPaving(brickSurface ? brickFinish : greenhouseAsphalt.paving, () => {
      mesh.quad([a.left, a.y, a.z], [b.left, b.y, b.z], [b.right, b.y, b.z], [a.right, a.y, a.z],
        brickSurface ? 0xb08876 : greenhouseAsphalt.color);
    });
  }

  // The pale joint and round cover follow the same slope as the asphalt.
  const lip = slopeSection(brickStart.z - 0.12);
  mesh.quad([lip.left, lip.y + 0.002, lip.z], [brickStart.left, brickStart.y + 0.002, brickStart.z],
    [brickStart.right, brickStart.y + 0.002, brickStart.z], [lip.right, lip.y + 0.002, lip.z], 0xc6c0b3);
  const coverZ = brickStart.z - 1.36;
  const lid = Array.from({ length: 10 }, (_, i): [number, number, number] => {
    const angle = i * Math.PI / 5, z = coverZ + 0.34 * Math.sin(angle);
    return [-93.45 + 0.34 * Math.cos(angle), slopeSection(z).y + 0.003, z];
  });
  for (let i = 2; i < lid.length; i++) mesh.triangle(lid[0], lid[i], lid[i - 1], 0x79695a);

  mesh.batch("solid", vestibule);
  drawYardBed(mesh);
  // Seal exposed sides down to the surrounding grade.
  for (const { a, b } of paved) {
    for (const side of ["left", "right"] as const) {
      mesh.quad([a[side], 0, a.z], [a[side], a.y, a.z], [b[side], b.y, b.z], [b[side], 0, b.z], 0x877667);
    }
  }
  const cover = frame(-91.25, 705.4);
  mesh.column(cover(0, landing, 0), cover(0, landing + 0.009, 0), 0.39, 0.39, 0x675a4b, 12);
  mesh.column(cover(0, landing + 0.009, 0), cover(0, landing + 0.014, 0), 0.31, 0.31, 0x938069, 10);
  const brick = 0x88685a, mortar = 0x98796d;
  mesh.floor(brickOutline, animalLabBuildingHeight, 0x8e9084);
  for (let i = 0; i < brickOutline.length; i++) {
    const a = brickOutline[i], b = brickOutline[(i + 1) % brickOutline.length];
    const { at, width } = wall(a, b);
    frontFace(at, mesh, 0, width, 0, animalLabBuildingHeight, 0, brick);
    if (a === sw || a === se) {
      for (const y of [0.65, 1.28, 1.95, 2.62, 3.29, 3.94]) frontFace(at, mesh, 0, width, y, y + 0.023, -0.019, mortar);
    }
  }
  for (let i = 0; i < 5; i++) {
    const u = south.width * (i + 0.5) / 5 - 0.91;
    frontFace(south.at, mesh, u - 0.12, u + 1.93, 3.26, 3.40, -0.055, 0xd7cab5);
    frontFace(south.at, mesh, u, u + 1.81, 0.91, 3.26, -0.039, 0x65868a);
    for (const v of [0.25, 0.51, 0.77, 1.03, 1.29, 1.55])
      frontFace(south.at, mesh, u + v, u + v + 0.042, 0.91, 2.8, -0.058, 0x9fada9);
  }
  // S10 has downpipes between the barred windows and a clipped green
  // ledge above the brick plinth. Keep crowns within the existing bed.
  for (const f of [0.2, 0.4, 0.8])
    frontFace(south.at, mesh, f * south.width - 0.08, f * south.width + 0.08, 0.74, 4.71, -0.094, 0xcecbbe);
  mesh.withFinish("greenery", () => {
    // The clipped hedge follows the continuous brick sill.
    const at = south.at;
    for (let i = 0; i < 17; i++) {
      const u = 0.32 + i, h = 1.19 + i % 3 * 0.03, next = 1.19 + (i + 1) % 3 * 0.03;
      mesh.quad(at(u, 0.76, -1.34), at(u, h, -1.24), at(u + 1, next, -1.24), at(u + 1, 0.76, -1.34), 0x759541);
      mesh.quad(at(u, h, -1.24), at(u, h, -0.39), at(u + 1, next, -0.39), at(u + 1, next, -1.24), 0x9eaf55);
    }
    for (const [u, h] of [[0.32, 1.19], [17.32, 1.25]])
      mesh.quad(at(u, 0.76, -1.34), at(u, h, -1.24), at(u, h, -0.39), at(u, 0.76, -0.34), 0x759541);
    roundedCrown(mesh, east.at, [-0.58, 0.96, -0.26], 0.85, 0.39, 0.77, 0.6, true);
    // VR 20 shows rounded shrubs at the far end. Keep the open end of
    // S10 clear of the inferred planting line in the C-02 base plan.
    for (const [x, z, radius] of [[-119.62, 689.29, 0.56], [-118.64, 689.51, 0.66], [-117.6, 689.58, 0.55]])
      roundedCrown(mesh, frame(x, z), [0, 0.43, 0], radius, radius, radius, -x, true);
    for (let i = 0; i < 4; i++)
      roundedCrown(mesh, east.at, [0.54 + i, 0.88, -0.58], 0.74, 0.42, 0.5, i, true);
  });
  mesh.floor(planter, 0.77, 0x698256);
  for (let i = 0; i < planter.length; i++) {
    const a = planter[i], b = planter[(i + 1) % planter.length];
    mesh.quad([a.x, 0.045, a.z], [a.x, 0.71, a.z], [b.x, 0.71, b.z], [b.x, 0.045, b.z], brick);
    mesh.quad([a.x, 0.71, a.z], [a.x, 0.77, a.z], [b.x, 0.77, b.z], [b.x, 0.71, b.z], 0xa98367);
  }
  const steel = 0xcac5b8, roof = 0xe3e0d2;
  mesh.floor([vestibuleSW,vestibuleSE,vestibuleNE,vestibuleNW], 3.20, roof);
  for (const { at, width } of [glassFront, wall(vestibuleSE, vestibuleNE), wall(vestibuleNE, vestibuleNW)]) {
    frontFace(at, mesh, 0, width, 3.01, 3.20, 0, roof);
    frontFace(at, mesh, 0, width, landing, 3.01, 0, steel);
    frontFace(at, mesh, 0.09, width - 0.08, landing + 0.04, 2.38, -0.018, 0x435856);
    frontFace(at, mesh, 0.09, width - 0.08, 2.46, 2.95, -0.019, 0x748881);
    frontFace(at, mesh, width / 2 - 0.035, width / 2 + 0.035, landing, 2.41, -0.034, steel);
  }
  frontFace(front, mesh, 0.08, 0.129, 1.34, 1.76, -0.047, steel);
}
