import type { CampusExterior } from "./buildingsSupplement";
import type { WorldPoint } from "./campusWorld";
import { drawPerimeterResidence, perimeterResidences } from "./perimeterResidences";
import { frontFace } from "./campusLandmarks";
import { diningBuildingId, westMemorialBuildingId } from "./westBuildingGeometry";
import { drawDiningExterior, drawWestMemorialExterior } from "./westBuildingExteriors";
import { drawWestDormExterior, penielBuildingId, salemBuildingId } from "./westDormExteriors";
import { edenBuilding } from "./westernResidenceGeometry";
import { counselingBuildingId, drawCounselingBuilding } from "./counselingEntrance";
import { childcareBuildingFootprints, drawChildcareBuilding } from "./childcareEntrances";
import { greenhouseGrowingRange, greenhouseMain, greenhousePosts, greenhouseRearAddition, greenhouseSupports,
  scienceOneServiceShed, workyardShed } from "./greenhouseGeometry";
import { artDesignBodyHeight, artDesignBuilding, artDesignEastWall, artDesignSouthWall, artDesignSouthwestWall } from "./artDesignGeometry";
import { drawArtDesignEastGlazing, drawArtDesignEntrance, drawGreenhouseEntrance, drawSportsBuilding } from "./surveyedEntrances";
import { drawMuseumOverhang, museumBuildingId, museumPortal } from "./museumEntrance";
import { drawCourtScreen, drawJohnScreen, drawMuseumArc, drawSouthLink, johnCorner, johnFront, johnId, museumArc } from "./southPassage";
import { danielComplexIds, danielGlassBand, danielWindowRows, drawDanielComplexRoof } from "./danielComplexRoof";
import { frame, openRing, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

function wallFrame(a: WorldPoint, b: WorldPoint) {
  return frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
}

function brickWall(mesh: WorldMesh, at: Frame, width: number, height: number, levels: number,
  lower: number, upper: number, firstUpper: number, edenFront = false, zion = false) {
  const level = height / levels;
  const split = firstUpper * level;
  frontFace(at, mesh, 0, width, 0, split, 0, lower);
  if (split < height) frontFace(at, mesh, 0, width, split, height, 0, upper);
  frontFace(at, mesh, 0, width, height - 0.16, height, -0.035, 0xcac4bb);
  const bays = Math.floor(width / 3.4);
  for (let row = 0; row < levels; row++) {
    const bottom = row * level + level * 0.29, top = bottom + level * 0.48;
    // 1212020496 / 0516. The porch and central glazing occupy the first
    // three storeys. A single broad opening replaces three bays above them.
    if (edenFront && row >= firstUpper) {
      const center = width / 2;
      frontFace(at, mesh, center - 2.88, center + 2.88, bottom - 0.1, top + 0.1, -0.045, 0xd4d3c9);
      frontFace(at, mesh, center - 2.78, center + 2.78, bottom, top, -0.06, 0x507a86);
      for (const du of [-1.39, 0, 1.39]) {
        frontFace(at, mesh, center + du - 0.035, center + du + 0.035, bottom, top, -0.08, 0xc4c5bc);
      }
    }
    for (let i = 0; i < bays; i++) {
      const mid = width * (i + 0.5) / bays;
      const half = Math.min(1.05, width / bays * 0.33);
      if (edenFront && Math.abs(mid - width / 2) - half < 3.15) continue;
      frontFace(at, mesh, mid - half - 0.09, mid + half + 0.09, bottom - 0.1, top + 0.1, -0.045, 0xd4d3c9);
      frontFace(at, mesh, mid - half, mid + half, bottom, top, -0.060, 0x698a93);
      // VR 15 and the west alley show a white crossbar at Zion.
      const sill = zion ? bottom + 0.78 : bottom;
      frontFace(at, mesh, mid - half, mid + half, sill, sill + (zion ? 0.1 : 0.14), -0.075, zion ? 0xe2e3da : 0x476771);
      frontFace(at, mesh, mid - 0.035, mid + 0.035, bottom, top, -0.081, 0xc4c5bc);
    }
  }
}

function foodLabTowerWall(mesh: WorldMesh, at: Frame, left: number, right: number, height: number, front: boolean) {
  frontFace(at, mesh, left, right, 0, height, 0, 0xc7bdad);
  const mid = (left + right) / 2;
  const window = (half: number, bottom: number, top: number) => {
    frontFace(at, mesh, mid - half, mid + half, bottom, top, -0.021, 0x827e72);
    frontFace(at, mesh, mid - half + 0.07, mid + half - 0.07, bottom + 0.06, top - 0.06, -0.028, 0x53665e);
  };
  if (front) {
    // Smaller stair windows follow the half-landings visible in the school photo.
    for (const level of [0.14, 0.28, 0.51, 0.66, 0.86]) window(0.33, height * level, height * level + 0.62);
  } else {
    window(0.49, height * 0.18, height * 0.40);
    window(0.49, height * 0.62, height * 0.93);
  }
}

function foodLabBuilding(mesh: WorldMesh, ring: WorldPoint[], height: number) {
  // The school's approach photo shows the grey stairwell at the eastern end
  // of the two-storey brick elevation. Its walls use the surveyed outline.
  const south = ring.reduce((a, b) => b.z < a.z ? b : a);
  const offset = ring.indexOf(south);
  const outline = [...ring.slice(offset), ...ring.slice(0, offset)];
  const frontEnd = outline[1], towerReturn = outline[5];
  const width = Math.hypot(frontEnd.x - south.x, frontEnd.z - south.z);
  const front = wallFrame(south, frontEnd);
  const towerWidth = 2.15;
  const stairStart = width - towerWidth;
  const returnDepth = ((frontEnd.x - south.x) * (towerReturn.z - south.z) -
    (frontEnd.z - south.z) * (towerReturn.x - south.x)) / width;
  const [startX, , startZ] = front(stairStart, 0, 0);
  const [backX, , backZ] = front(stairStart, 0, returnDepth);
  const towerStart = { x: startX, z: startZ }, towerBack = { x: backX, z: backZ };
  const bodyHeight = height - 0.73;
  const brick = 0xb57d68;
  const concrete = 0xc7bdad;
  brickWall(mesh, front, stairStart, bodyHeight, 2, brick, brick, 2);
  foodLabTowerWall(mesh, front, stairStart, width, height, true);
  for (let i = 1; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    const at = wallFrame(a, b), span = Math.hypot(b.x - a.x, b.z - a.z);
    if (i === 3) {
      foodLabTowerWall(mesh, at, 0, span, height, false);
    } else if (i < 5) {
      frontFace(at, mesh, 0, span, 0, height, 0, concrete);
    } else {
      brickWall(mesh, at, span, bodyHeight, 2, brick, brick, 2);
    }
  }
  frontFace(wallFrame(towerReturn, towerBack), mesh, 0, Math.hypot(towerReturn.x - backX, towerReturn.z - backZ), bodyHeight, height, 0, concrete);
  frontFace(wallFrame(towerBack, towerStart), mesh, 0, returnDepth, bodyHeight, height, 0, concrete);
  mesh.floor([south, towerStart, towerBack, ...outline.slice(5)], bodyHeight, 0xb4aca4);
  mesh.floor([towerStart, ...outline.slice(1, 6), towerBack], height, concrete);
}

function annexRoof(mesh: WorldMesh, ring: WorldPoint[], height: number, id: number) {
  // All four arches run west to east. Use the south edge even when the
  // northern one is longer, so the darker end stays on the east.
  const spans = ring.map((a, i) => ring[(i + 1) % 4].x - a.x);
  const edge = spans.indexOf(Math.max(...spans));
  const [a, b, c, d] = Array.from({ length: 4 }, (_, i) => ring[(edge + i) % 4]);
  const width = Math.hypot(b.x - a.x, b.z - a.z);
  const at: Frame = (along, y, across) => {
    const u = along / width;
    const x0 = a.x + (b.x - a.x) * u, x1 = d.x + (c.x - d.x) * u;
    const z0 = a.z + (b.z - a.z) * u, z1 = d.z + (c.z - d.z) * u;
    return [x0 + (x1 - x0) * across, y, z0 + (z1 - z0) * across];
  };
  const eave = 1.3, rise = height - eave;
  // School aerial 260906-21 and VWorld imagery agree on the split in
  // row 2 and one conspicuously pale strip across the middle of row 3.
  const dark = id === 8000000010 || id === 8000000011;
  const split = id === 8000000007 ? width * 0.69 : width;
  mesh.box(at, width / 2, 0, 0.5, width, eave, 1, dark ? 0x666e64 : 0x8a9c91);
  const sections = 8;
  const roof = dark ? 0x474e47 : 0xafbab7;
  for (let i = 0; i < sections; i++) {
    const u = i / sections, v = (i + 1) / sections;
    const y = eave + Math.sin(u * Math.PI) * rise, top = eave + Math.sin(v * Math.PI) * rise;
    mesh.quad(at(0, y, u), at(0, top, v), at(split, top, v), at(split, y, u), roof);
    if (split < width)
      mesh.quad(at(split, y, u), at(split, top, v), at(width, top, v), at(width, y, u), 0x39434b);
    for (const x of [0, width]) {
      const endPanel = dark || x > split ? 0x566059 : 0xa3b8b0;
      mesh.quad(at(x, eave, u), at(x, y, u), at(x, top, v), at(x, eave, v), endPanel);
    }
    if (id === 8000000010) {
      const band = width * 0.46;
      mesh.quad(at(band, y + 0.03, u), at(band, top + 0.03, v),
        at(band + 0.4, top + 0.03, v), at(band + 0.4, y + 0.03, u), 0xe5ded0);
    }
    for (let x = 1; x < width - 0.3; x += 3) {
      const frameColor = dark || x > split ? 0x707775 : 0xe0e1d6;
      mesh.quad(at(x, y + 0.03, u), at(x, top + 0.03, v),
        at(x + 0.10, top + 0.03, v), at(x + 0.10, y + 0.03, u), frameColor);
    }
  }
}

// Kakao 1212021134 and 1212021138: a single round light above the glass
// roof, not a continuation of the windows on the lane side.
function greenhouseRoundWindow(mesh: WorldMesh, at: Frame) {
  const center = at(4.25, 10.98, -0.075);
  const rim = (i: number, radius: number) => {
    const angle = i * Math.PI / 9;
    return at(4.25 + radius * Math.cos(angle), 10.98 + radius * Math.sin(angle), -0.075);
  };
  for (let i = 0; i < 18; i++) {
    const a = rim(i, 0.72), b = rim(i + 1, 0.72);
    mesh.triangle(center, b, a, 0x419da8);
    mesh.quad(a, b, rim(i + 1, 0.82), rim(i, 0.82), 0xe0e3d9);
  }
}

// Looking south along the west alley (1212021288), only the two bays
// nearest the entrance continue up to the top floor.
function greenhouseLaneWindows(mesh: WorldMesh, at: Frame, width: number) {
  for (const [y, count] of [[1.43, 5], [4.94, 5], [9.3, 2]]) {
    for (let i = 0; i < count; i++) {
      const x = width * (4.5 - i) / 5;
      frontFace(at, mesh, x - 1.14, x + 1.14, y - 0.09, y + 2.1, -0.039, 0xdce2df);
      frontFace(at, mesh, x - 1.05, x + 1.05, y, y + 2, -0.057, 0x64888e);
      frontFace(at, mesh, x - 1.05, x + 1.05, y + 0.97, y + 1.07, -0.08, 0xdfebe8);
      frontFace(at, mesh, x - 0.045, x + 0.045, y, y + 2, -0.086, 0xdfebe8);
      frontFace(at, mesh, x - 1.26, x + 1.26, y + 2.07, y + 2.21, -0.14, 0xe6e9df);
      if (y > 4) for (const side of [-1.4, 1.4])
        frontFace(at, mesh, x + side - 0.074, x + side + 0.074, y - 0.1, y + 2.21, -0.084, 0x675048);
    }
  }
}

function greenhouseOffice(mesh: WorldMesh, ring: WorldPoint[], height: number) {
  const wallHeight = height - 0.3;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], at = wallFrame(a, b);
    const width = Math.hypot(b.x - a.x, b.z - a.z);
    if (i === 2) {
      brickWall(mesh, at, width, wallHeight, 3, 0xad765d, 0xad765d, 3);
    } else {
      frontFace(at, mesh, 0, width, 0, wallHeight, 0, i === 0 ? 0xb67d62 : 0x996957);
      if (i === 1) greenhouseRoundWindow(mesh, at);
      if (i === 3) greenhouseLaneWindows(mesh, at, width);
    }
    mesh.box(at, width / 2, wallHeight, -0.27, width + 1.08, height - wallHeight, 0.54, 0xd1d2c7);
    mesh.quad(at(0, wallHeight, 0), at(0, wallHeight, -0.54),
      at(width, wallHeight, -0.54), at(width, wallHeight, 0), 0xbabeb8);
  }
  mesh.floor(ring, height, 0xd1d2c7);
  drawGreenhouseEntrance(mesh, wallHeight);
}

function glasshouse(mesh: WorldMesh, ring: WorldPoint[], height: number) {
  const [southWest, southEast, northEast, northWest] = ring;
  // VR 22 and 1212021141 show the glass turning just above the doors.
  // Keep the sampled high edge and ridge. Fit the lower drip at the front
  // post from the photographed door and transom rather than the LoD4 edge.
  const eave = 3.48;
  const south = wallFrame(southWest, southEast);
  const width = Math.hypot(southEast.x - southWest.x, southEast.z - southWest.z);
  const north = (fraction: number, y: number): [number, number, number] => [
    northWest.x + (northEast.x - northWest.x) * fraction, y,
    northWest.z + (northEast.z - northWest.z) * fraction,
  ];
  frontFace(south, mesh, 0, width, 1.57, eave, 0, 0x92aaa4);
  frontFace(south, mesh, 0, width, 0, 0.54, -0.04, 0xd3d1c9);
  frontFace(south, mesh, 0, width, 0.54, 1.57, -0.035, 0xa39f93);
  for (const y of [1.51, 2.77, eave - 0.08]) frontFace(south, mesh, 0, width, y, y + 0.064, -0.054, 0xc9d4cf);
  mesh.quad(north(0, 0), north(1, 0), north(1, height), north(0, height), 0xc9c9bf);
  mesh.quad(south(0, 0, 0), north(0, 0), north(0, height), south(0, eave, 0), 0x9cb4ac);
  mesh.quad(south(width, 0, 0), south(width, eave, 0), north(1, height), north(1, 0), 0xb1c5bd);
  const roofPoint = (u: number, t: number, lift = 0): [number, number, number] => {
    const a = south(u, eave, 0), b = north(u / width, height);
    return [a[0] + (b[0] - a[0]) * t, eave + (height - eave) * t + lift, a[2] + (b[2] - a[2]) * t];
  };
  // The approach is oblique. The first visible glass is the short return
  // next to the porch, before the long face and its sloping posts.
  const side = (t: number, y: number, depth: number): [number, number, number] => {
    const [x, , z] = roofPoint(0, t);
    return [x - depth, y, z - depth * 0.14];
  };
  for (let i = 0; i < 9; i++) {
    const a = i / 9, b = (i + 1) / 9;
    mesh.quad(side(a, 0.38, 0.03), side(a, roofPoint(0, a)[1], 0.03),
      side(b, roofPoint(0, b)[1], 0.03), side(b, 0.38, 0.03), i % 2 ? 0x779393 : 0x6c898b);
    mesh.quad(side(a, 0.38, 0.06), side(a, roofPoint(0, a)[1], 0.06),
      side(a + 0.006, roofPoint(0, a)[1], 0.06), side(a + 0.006, 0.38, 0.06), 0xc2cfcf);
  }
  for (const y of [0.39, 1.51, 2.77]) mesh.quad(side(0, y, 0.08), side(0, y + 0.064, 0.08),
    side(1, y + 0.064, 0.08), side(1, y, 0.08), 0xc9d4cf);
  mesh.quad(south(0, eave, 0), north(0, height), north(1, height), south(width, eave, 0), 0x88a8b1);
  for (const t of [0.095, 0.19, (greenhouseGrowingRange.eave - eave) / (height - eave), 0.48, 0.67, 0.86]) {
    mesh.quad(roofPoint(0, t, 0.016), roofPoint(0, t + 0.004, 0.016),
      roofPoint(width, t + 0.004, 0.016), roofPoint(width, t, 0.016), 0x617879);
  }
  const { depth, foot } = greenhouseSupports, tip = -depth - 0.09;
  function mullion(x: number, half: number, color: number) {
    frontFace(south, mesh, x - half, x + half, 0.54, eave, -0.071, color);
    mesh.quad(roofPoint(x - half, 0, 0.028), roofPoint(x - half, 1, 0.028),
      roofPoint(x + half, 1, 0.028), roofPoint(x + half, 0, 0.028), color);
  }
  for (const [i, { u: x }] of greenhousePosts.entries()) {
    mullion(x, 0.09, 0xdfe6e3);
    mesh.box(south, x, 0.57, -depth, 0.20, 2.41, 0.18, 0xd7e0e2);
    mesh.box(south, x, 0.13, -depth, foot, 0.44, foot, 0xb7bfbd);
    for (const side of [-0.1, 0.1])
      mesh.quad(south(x + side, 2.74, tip), south(x + side, 2.98, tip),
        roofPoint(x + side, 0, 0.028), south(x + side, eave - 0.24, -0.04), 0xbacdd4);
    mesh.quad(south(x - 0.1, 2.98, tip), roofPoint(x - 0.1, 0, 0.028),
      roofPoint(x + 0.1, 0, 0.028), south(x + 0.1, 2.98, tip), 0xe6edef);
    mesh.quad(south(x - 0.1, 2.74, tip), south(x + 0.1, 2.74, tip),
      south(x + 0.1, eave - 0.24, -0.04), south(x - 0.1, eave - 0.24, -0.04), 0x84989d);
    if (!i) continue;
    const third = (x - greenhousePosts[i - 1].u) / 3;
    mullion(x - third, 0.023, 0x45585b);
    mullion(x - 2 * third, 0.023, 0x45585b);
    // The upper sash stands proud of the sloping roof in 1212021141.
    // Model its dark reveal and light flap without raising the ridge.
    const left = x - third * 2, right = x - third;
    mesh.quad(roofPoint(left, 0.92, 0.038), roofPoint(left, 0.92, 0.3),
      roofPoint(right, 0.92, 0.3), roofPoint(right, 0.92, 0.038), 0x445653);
    mesh.quad(roofPoint(left, 0.92, 0.3), roofPoint(left, 0.978, 0.038),
      roofPoint(right, 0.978, 0.038), roofPoint(right, 0.92, 0.3), 0xc4d2cc);
  }
}

function greenhouseOutbuilding(mesh: WorldMesh, ring: WorldPoint[], height: number, eave = height) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    frontFace(wallFrame(a, b), mesh, 0, Math.hypot(b.x - a.x, b.z - a.z), 0, eave, 0, 0x8f8b7f);
  }
  if (eave === height) {
    mesh.floor(ring, height, 0x787b73);
    return;
  }
  const [a, b, c, d] = ring.map(({ x, z }): Vertex => [x, eave, z]);
  const west: Vertex = [(a[0] + d[0]) / 2, height, (a[2] + d[2]) / 2];
  const east: Vertex = [(b[0] + c[0]) / 2, height, (b[2] + c[2]) / 2];
  mesh.quad(a, west, east, b, 0x7e786b);
  mesh.quad(west, d, c, east, 0x77766b);
  mesh.triangle(a, d, west, 0x8f8b7f);
  mesh.triangle(b, east, c, 0x8f8b7f);
}

function artDesignHall(mesh: WorldMesh, ring: WorldPoint[], height: number) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], width = Math.hypot(b.x - a.x, b.z - a.z);
    const at = wallFrame(a, b);
    frontFace(at, mesh, 0, width, 0, artDesignBodyHeight, 0, 0x987b6b);
    frontFace(at, mesh, 0, width, artDesignBodyHeight - 0.105, artDesignBodyHeight, -0.036, 0xcdcbbf);
    if (artDesignSouthWall.includes(a) && artDesignSouthWall.includes(b)) continue;
    // The short returns next to the two projecting wings have blank brick
    // above the side entrance (1212021169) and beside the stair (1212021268).
    if (artDesignSouthwestWall.includes(a) && artDesignSouthwestWall.includes(b)) {
      frontFace(at, mesh, 0.42, 2.66, 1.13, 2.65, -0.04, 0x638087);
      frontFace(at, mesh, 1.51, 1.57, 1.13, 2.65, -0.06, 0x474746);
      frontFace(at, mesh, 0.35, 2.72, 2.65, 2.81, -0.065, 0xdad9cb);
      continue;
    }
    if (a === artDesignSouthWall[1] && b === artDesignBuilding.points[10]) {
      mesh.box(at, 1.02, 0.15, -0.08, 0.127, 10.44, 0.16, 0x724236);
      continue;
    }
    if (artDesignEastWall.includes(a) && artDesignEastWall.includes(b)) {
      drawArtDesignEastGlazing(mesh);
      continue;
    }
    for (let u = 1.5; u < width - 1; u += 3.3) {
      for (const y of [1.15, 5.15, 8.67]) {
        frontFace(at, mesh, u - 0.8, u + 0.8, y, y + 1.48, -0.04, 0x839699);
      }
    }
  }
  const roof = 0x698a73;
  mesh.floor(ring, artDesignBodyHeight, roof);
  const [west, east] = artDesignSouthWall;
  const yaw = -Math.atan2(east.z - west.z, east.x - west.x);
  for (const [x, z, width, depth] of [[-115.69, 637.8, 8, 3.9], [-106.2, 641.98, 3.8, 2.9]]) {
    const at = frame(x, z, yaw);
    mesh.box(at, 0, artDesignBodyHeight, 0, width, height - artDesignBodyHeight - 0.12, depth, 0x8f8375);
    mesh.box(at, 0, height - 0.12, 0, width + 0.06, 0.12, depth + 0.06, roof);
  }
  drawArtDesignEntrance(mesh);
}

const originalDorms = new Set([381133967, 382309968]);

function danielRoadWall(mesh: WorldMesh, at: Frame, width: number, height: number,
  finish: "stone" | "sparse" | "regular" | "john") {
  const glassBand = danielGlassBand;
  frontFace(at, mesh, 0, width, 0, glassBand, 0, 0xf4f3ed);
  frontFace(at, mesh, 0, width, glassBand, height, 0, 0x60868e);
  frontFace(at, mesh, 0, width, height - 3.05, height - 2.97, -0.032, 0x9eb1ad);
  frontFace(at, mesh, 0, width, height - 1.57, height - 1.49, -0.032, 0x93aead);
  for (let x = 0.13; x < width; x += 0.8) {
    frontFace(at, mesh, x, Math.min(width, x + 0.047), glassBand, height, -0.038, 0x99aba8);
  }
  // 1212020864/0868 and 1212020642/0646: each glass link ends against
  // unbroken stone, with narrow openings only after turning the corner.
  if (finish === "stone") {
    for (let x = 1.18; x < width; x += 1.18) {
      frontFace(at, mesh, x, Math.min(x + 0.025, width), 0, glassBand, -0.016, 0xcac8c1);
    }
    for (let y = 1.19; y < glassBand; y += 1.19) {
      frontFace(at, mesh, 0, width, y, y + 0.024, -0.019, 0xcac8c1);
    }
    return;
  }
  const sparse = finish === "sparse";
  frontFace(at, mesh, 0, width, 0, 3.18, -0.014, sparse ? 0xdadad2 : 0xd2c9b9);
  if (sparse) frontFace(at, mesh, 0, width, 3.18, 3.33, -0.085, 0xfffff5);
  // The southeast curve has grouped lobby windows under a white overhang.
  if (finish === "john") {
    frontFace(at, mesh, 0, width, 3.14, 3.36, -0.13, 0xfffdf4);
    frontFace(at, mesh, 0.42, width - 0.42, 0.46, 3.01, -0.055, 0x709598);
    frontFace(at, mesh, 0.42, width - 0.42, 0.98, 1.07, -0.065, 0xc3c9c1);
    for (let t = 0.42; t < width - 0.36; t += 1.04) {
      frontFace(at, mesh, t, t + 0.064, 0.46, 3.01, -0.079, 0x47646c);
    }
  }
  const bays = Math.max(1, Math.round(width / (sparse ? 4.15 : 1.86)));
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * width / bays;
    for (const y of danielWindowRows) {
      const half = sparse ? 0.29 : 0.39;
      if (finish === "john") {
        frontFace(at, mesh, x - half - 0.055, x + half + 0.055, y - 0.053, y + 1.965, -0.024, 0xb4bdb9);
        frontFace(at, mesh, x - half, x + half, y + 0.19, y + 0.24, -0.046, 0x415566);
      }
      if (sparse) frontFace(at, mesh, x - 0.37, x + 0.37, y - 0.08, y + 2, -0.026, 0xadb6b2);
      frontFace(at, mesh, x - half, x + half, y, y + 1.9, -0.035, 0x54727c);
      frontFace(at, mesh, x - half, x + half, y + 0.54, y + 0.61, -0.048, 0xa3afad);
    }
    if (sparse) {
      frontFace(at, mesh, x - 0.26, x + 0.26, 0.48, 2.51, -0.035, 0x617b82);
      continue;
    }
    if (finish === "john" || i % 4 === 0) continue;
    frontFace(at, mesh, x - 0.61, x + 0.61, 0.36, 2.64, -0.035, 0x658185);
    frontFace(at, mesh, x - 0.61, x + 0.61, 0.83, 0.90, -0.048, 0xb1b4aa);
    frontFace(at, mesh, x - 0.023, x + 0.023, 0.36, 2.64, -0.048, 0xb4b9af);
  }
}

function curvedGlass(mesh: WorldMesh, ring: WorldPoint[], h: number, id: number) {
  if (id === johnId) drawSouthLink(mesh,h);
  // School panorama 35 shows the pale museum face beside the two glazed wings.
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], at = wallFrame(a, b);
    const w = Math.hypot(b.x - a.x, b.z - a.z);
    // June 2026 roadviews 1212020880 and 1212020884 show white masonry and
    // three rows of narrow windows along Daniel's curved carriageway frontage.
    if (id === 381133972 && Math.min(a.z, b.z) >= 439 && Math.max(a.z, b.z) > 448) {
      const east = Math.max(a.x, b.x);
      danielRoadWall(mesh, at, w, h, east > 57 ? "stone" : east >= 54 ? "sparse" : "regular");
      continue;
    }
    if (id === museumBuildingId && museumArc.slice(0,4).includes(a)) {
      drawMuseumArc(mesh, at, a, w, h);
      continue;
    }
    if (id === johnId && (a === johnCorner || a === johnFront[2])) {
      drawJohnScreen(mesh, at, w, b.x, danielGlassBand);
      frontFace(at,mesh,0,w,danielGlassBand,h,-0.44,0x517688);
      for (let x=0; x<w; x+=0.95) frontFace(at,mesh,x,x+0.06,danielGlassBand,h,-0.48,0x293c44);
      continue;
    }
    if (id === johnId && b === johnCorner) {
      danielRoadWall(mesh, at, w, h, "stone");
      continue;
    }
    if (id === 381133972 && a.x === 25.1 && b.x === 57.2) drawCourtScreen(mesh, at);
    // Yohan's museum-facing return and south bays. Keep its rear glazing.
    // 1212020638 and the southeast reverse view show full-height glazing
    // between the two stone sections. Retain the inland glazing.
    if (id === johnId && (Math.max(a.z, b.z) <= 412.8 ||
      (Math.min(a.x, b.x) >= 48.8 && Math.min(a.z, b.z) < 435))) {
      if (a === johnFront[1] && b === johnFront[0]) {
        frontFace(at, mesh, 0, w, 0, h, 0, 0x507885);
        for (const x of [0, w / 2, w - 0.11]) frontFace(at, mesh, x, x + 0.11, 0, h, -0.08, 0x879ca2);
        for (let y = 0.32; y < h; y += 1.33) frontFace(at, mesh, 0, w, y, y + 0.075, -0.09, 0x395360);
      } else {
        danielRoadWall(mesh, at, w, h, "john");
      }
      continue;
    }
    const paleFront = id === museumBuildingId && (a.x + b.x) / 2 < 6 && (a.z + b.z) / 2 > 401;
    const portal = id === museumBuildingId && a.x === museumPortal.a.x && a.z === museumPortal.a.z;
    const overhang = id === museumBuildingId && a.x === museumPortal.west.x && a.z === museumPortal.west.z;
    const base = portal || overhang ? museumPortal.canopy : 0;
    frontFace(at, mesh, 0, w, base, h, 0, 0x587e83);
    if (overhang) drawMuseumOverhang(mesh);
    if (portal) {
      frontFace(at, mesh, museumPortal.right, w, 0, base, 0, 0xb9b7ac);
    }
    if (paleFront) {
      frontFace(at, mesh, 0, w, 3.0, h - 0.88, -0.058, 0xe3dfd3);
      for (let x = 1.0; x < w - 0.64; x += 1.82) {
        for (let row = 0; row < 4; row++) {
          const y = 4.7 + row * (h - 3.18) / 4;
          frontFace(at, mesh, x - 0.28, x + 0.28, y, y + 1.55, -0.073, 0x7d9698);
        }
      }
    }
    // 1212020646. The first road-facing bay turns the corner in pale
    // masonry. Only its recessed horizontal window is glazed at grade.
    const stoneReturn = id === museumBuildingId && a.x === museumPortal.b.x && a.z === museumPortal.b.z;
    if (stoneReturn) {
      frontFace(at, mesh, 0, w, 0, 3.18, -0.050, 0xe1dfd4);
      frontFace(at, mesh, 0.11, w - 0.46, 0.53, 2.46, -0.061, 0x344f51);
      for (let u = 0.13; u < w - 0.48; u += 1.12)
        frontFace(at, mesh, u, u + 0.049, 0.53, 2.46, -0.074, 0x9daba9);
    }
    const glassTop = paleFront ? 3.0 : h;
    // The university lists five above-ground floors, including the lobby.
    for (let floor = 1; floor < 5 && !paleFront; floor++) {
      const y = 3.18 + (floor - 1) * (h - 3.18) / 4;
      if (y - 0.24 < base) continue;
      frontFace(at, mesh, 0, w, y - 0.24, y + 0.46, -0.028, 0x749997);
    }
    for (let x = 0.07; x < w; x += 0.83)
      frontFace(at, mesh, x, Math.min(w, x + 0.052), base + 0.03, glassTop, -0.043, 0xafbdb5);
    frontFace(at, mesh, 0, w, h - 0.13, h, -0.043, 0xc3cac2);
  }
  drawDanielComplexRoof(mesh, ring, h, id);
}

export function drawSupplementBuilding(mesh: WorldMesh, building: CampusExterior) {
  const { id, height } = building;
  if (perimeterResidences.some(b => b.id === id)) {
    drawPerimeterResidence(mesh, building);
    return true;
  }
  const local = id >= 8000000001 && id <= 8000000011;
  const westDorm = id === penielBuildingId || id === salemBuildingId;
  const greenhousePart = id === greenhouseMain.id || id === greenhouseGrowingRange.id ||
    id === greenhouseRearAddition.id || id === workyardShed.id || id === scienceOneServiceShed.id;
  if (!local && !originalDorms.has(id) && !westDorm && !danielComplexIds.has(id) &&
    id !== westMemorialBuildingId && id !== diningBuildingId && !greenhousePart &&
    id !== 1535572116 && id !== artDesignBuilding.id) return false;
  const ring = openRing(building.points);
  if (ring.length < 3) return false;
  if (id === counselingBuildingId) drawCounselingBuilding(mesh);
  else if (childcareBuildingFootprints.has(id)) drawChildcareBuilding(mesh, id);
  else if (id === 8000000004) foodLabBuilding(mesh, ring, height);
  else if (id === greenhouseMain.id) greenhouseOffice(mesh, ring, height);
  else if (id === greenhouseGrowingRange.id) glasshouse(mesh, ring, height);
  else if (id === greenhouseRearAddition.id) greenhouseOutbuilding(mesh, ring, height);
  else if (id === workyardShed.id) greenhouseOutbuilding(mesh, ring, height, 3.1);
  else if (id === scienceOneServiceShed.id) greenhouseOutbuilding(mesh, ring, height, 2.1);
  else if (id === 1535572116) drawSportsBuilding(mesh);
  else if (id === artDesignBuilding.id) artDesignHall(mesh, ring, height);
  else if (id === westMemorialBuildingId) drawWestMemorialExterior(mesh);
  else if (id === diningBuildingId) drawDiningExterior(mesh);
  else if (westDorm) drawWestDormExterior(mesh, building.points, id);
  else if (danielComplexIds.has(id)) curvedGlass(mesh, ring, height, id);
  else if (id === 8000000006 || id === 8000000007 || id === 8000000010 || id === 8000000011) {
    if (ring.length !== 4) return false;
    annexRoof(mesh, ring, height, id);
  } else {
    const dorm = originalDorms.has(id);
    const levels = dorm ? 5 : id === 8000000005 ? 1 : 2;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], at = wallFrame(a, b);
      const width = Math.hypot(a.x - b.x, a.z - b.z);
      if (id === 8000000005 && a.x < -85 && b.x < -85) {
        // Naver 5eBueFxGVQEdk7DkPj1taA, February 2026. The workshop
        // west wall has a high two-light window beside a tall narrow stack.
        frontFace(at, mesh, 0, width, 0, height, 0, 0x9e604f);
        frontFace(at, mesh, 0, width, height - 0.09, height, -0.018, 0xbcad98);
        frontFace(at, mesh, 5.44, 7.61, 3.08, 4.19, -0.035, 0xd0cfca);
        for (const u of [5.51, 6.55]) frontFace(at, mesh, u, u + 0.99, 3.15, 4.12, -0.054, 0x577482);
        frontFace(at, mesh, 8.21, 9.22, 1.68, height, -0.035, 0xc3c7c6);
        for (let i = 0; i < 5; i++) {
          const low = 1.76 + i * (height - 1.76) / 5;
          frontFace(at, mesh, 8.28, 9.15, low, low + 0.67, -0.054, i ? 0x698997 : 0x3f585f);
        }
        continue;
      }
      const edenFront = id === edenBuilding.id && a.x === edenBuilding.points[2].x && b.x === edenBuilding.points[1].x;
      brickWall(mesh, at, width, height, levels, 0xb57d68, 0xc2c8c7, dorm ? 3 : levels, edenFront, id === 382309968);
    }
    mesh.floor(ring, height, dorm ? 0xbac1bf : 0xb4aca4);
  }
  return true;
}

function raisedGlazing(mesh: WorldMesh, a: WorldPoint, b: WorldPoint, y: number, depth: number) {
  const at = wallFrame(a, b), width = Math.hypot(b.x - a.x, b.z - a.z);
  const side = depth / 2 - 0.015;
  mesh.box(at, width / 2, y, 0, width, 0.23, depth, 0xc5c4b9);
  mesh.box(at, width / 2, y + 0.23, 0, width, 2.62, depth - 0.14, 0x779998);
  for (let x = 1.5; x + 0.05 < width; x += 1.5) {
    frontFace(at, mesh, x - 0.05, x + 0.05, y + 0.23, y + 2.85, -side, 0xbac4bf);
    mesh.quad(at(x + 0.05, y + 0.23, side), at(x + 0.05, y + 2.85, side),
      at(x - 0.05, y + 2.85, side), at(x - 0.05, y + 0.23, side), 0xbac4bf);
  }
  mesh.box(at, width / 2, y + 2.85, 0, width, 0.25, depth, 0xd8d8cd);
}

export function drawSupplementDetails(mesh: WorldMesh) {
  // Centennial and International are contained in one OSM polygon. The school's
  // side elevation shows their third-floor link in a continuous stone colonnade.
  // Represent its glazed bay on the library-facing side, not across the open courtyard.
  const start = { x: -144.1, z: 490.4 }, end = { x: -163.8, z: 541.5 };
  mesh.batch("solid", start);
  const at = wallFrame(start, end), width = Math.hypot(end.x - start.x, end.z - start.z);
  for (let i = 0; i <= 9; i++) {
    // The signed International Education Hall doorway occupies this column bay.
    const position = i === 6 ? 33 : width * i / 9;
    mesh.box(at, position, 0, -0.63, 0.72, 14.7, 0.77, 0xece7da);
  }
  mesh.box(at, width / 2, 14.6, -0.6, width + 1.05, 0.54, 1.1, 0xe9e6da);
  const bay = (x: number): WorldPoint => { const [east, , north] = at(x, 0, -0.45); return { x: east, z: north }; };
  raisedGlazing(mesh, bay(width * 0.32), bay(width * 0.48), 7.65, 0.66);
  // The 35 panorama shows an overhead connection between the curved John/Daniel
  // wings. The viewer can pass below this span; it adds no footprint at grade.
  const john = { x: 35.1, z: 426.1 }, daniel = { x: 30.6, z: 435.1 };
  mesh.batch("solid", john);
  raisedGlazing(mesh, john, daniel, 7.5, 3.15);
  // The second glazed passage faces the museum lane. The ground stays open.
  const link = wallFrame({ x: 18.12, z: 410.6 }, { x: 26.15, z: 409.87 });
  mesh.box(link, 4.04, 3.48, 0, 8.08, 15.62, 2.74, 0x587883);
  mesh.quad(link(0, 3.48, -1.37), link(8.08, 3.48, -1.37),
    link(8.08, 3.48, 1.37), link(0, 3.48, 1.37), 0x9badae);
  for (const y of [3.48, 7.65, 11.82, 15.99]) {
    mesh.box(link, 4.04, y, 0, 8.08, 0.26, 2.77, 0x8e9c9d);
  }
  for (let u = 1; u < 8; u += 1.1) {
    frontFace(link, mesh, u, u + 0.065, 3.48, 19.10, -1.40, 0x87999b);
  }
}
