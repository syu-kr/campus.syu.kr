import type { WorldPoint } from "./campusWorld";
import { musicBuilding } from "./westAcademicGeometry";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// June 2026 Kakao 1212020588/0596 show the rounded island between the brick
// court and asphalt. Fit its visible corner to the 2025 orthophoto and lane edge.
const bedCenter = { x: -240, z: 602.4 };
const bed = [
  { x: -249.2, z: 601.65 }, { x: -246.4, z: 603.18 }, { x: -240.6, z: 604.10 },
  { x: -235.3, z: 604.8 }, { x: -232.5, z: 604.38 }, { x: -230.99, z: 603.06 },
  { x: -231.68, z: 601.56 }, { x: -234.44, z: 600.40 }, { x: -242.4, z: 599.96 },
  { x: -247.2, z: 599.92 },
];
// Share the kerb edges with both adjacent paving finishes.
export const musicBedRoadEdge = bed.slice(0, 6);
export const musicBedCourtEdge = bed.slice(5);

// The shaded roadside verge and the blue-bay tree are visible from both ends.
const shadeTrees = [
  { x: -242.9, z: 613.12, radius: 0.32, height: 10.7, crown: 3.37, lean: -0.61, tone: 0x48683e },
  { x: -234.0, z: 613.45, radius: 0.36, height: 12.3, crown: 3.80, lean: 0.79, tone: 0x476943 },
  { x: -225.95, z: 615.27, radius: 0.34, height: 11.45, crown: 4.03, lean: -0.90, tone: 0x415d38 },
  { x: -265.04, z: 597.62, radius: 0.31, height: 9.9, crown: 3.42, lean: 0.45, tone: 0x4f733f },
];
const stones = [
  { x: -245.3, z: 611.38, radius: 0.42, height: 0.35 },
  { x: -240.57, z: 611.83, radius: 0.66, height: 0.36 },
  { x: -236.82, z: 612.52, radius: 0.56, height: 0.28 },
  { x: -232.51, z: 613.13, radius: 0.61, height: 0.32 },
  { x: -228.74, z: 613.64, radius: 0.52, height: 0.34 },
  { x: -226.42, z: 614.01, radius: 0.64, height: 0.42 },
];

export const musicParkingLandscapeFootprints = [{ points: bed }];
export const musicParkingLandscapeTrunks = [...shadeTrees, ...stones.filter(rock => rock.height >= 0.35)]
  .map(({ x, z, radius }) => ({ x, z, radius }));

function crown(mesh: WorldMesh, at: Frame, x: number, y: number, z: number,
  width: number, depth: number, rise: number, underside: number, color: number, phase: number) {
  const rim = (i: number): Vertex => {
    const angle = i * Math.PI * 0.4 + phase;
    const scale = i === 1 ? 0.88 : 1;
    return at(x + Math.cos(angle) * width * scale, y - (i % 2) * rise * 0.08, z + Math.sin(angle) * depth * scale);
  };
  const peak = at(x - 0.11 * width, y + rise, z + 0.13 * depth);
  const low = at(x + 0.14 * width, y - underside, z);
  for (let i = 0; i < 5; i++) {
    const a = rim(i), b = rim((i + 1) % 5);
    mesh.triangle(a, peak, b, color);
    if (underside > 0) mesh.triangle(a, b, low, color, 0.84);
  }
}

function drawBed(mesh: WorldMesh) {
  const inner = bed.map(({ x, z }) => {
    const dx = bedCenter.x - x, dz = bedCenter.z - z, length = Math.hypot(dx, dz);
    return { x: x + dx * 0.17 / length, z: z + dz * 0.17 / length };
  });
  mesh.batch("solid", bedCenter);
  mesh.floor(inner, 0.116, 0x7f8d49);
  const v = ({ x, z }: WorldPoint, y: number): Vertex => [x, y, z];
  for (const [i, a] of bed.entries()) {
    const j = (i + 1) % bed.length, b = bed[j];
    mesh.quad(v(a, 0.036), v(b, 0.036), v(b, 0.145), v(a, 0.145), 0xa7a193);
    mesh.quad(v(a, 0.145), v(b, 0.145), v(inner[j], 0.137), v(inner[i], 0.137), 0xc9c6b6);
  }

  const pine = frame(-235.56, 602.25, -0.27);
  mesh.column(pine(0, 0.12, 0), pine(0.64, 3.53, 0.04), 0.20, 0.055, 0x6d5847, 4, false);
  crown(mesh, pine, -0.62, 2.28, 0.13, 2.36, 1.38, 0.63, 0.36, 0x446335, 0.44);
  crown(mesh, pine, 0.91, 3.20, 0.35, 2.37, 1.56, 0.60, 0.31, 0x4d703b, 0.32);
  for (const [x, z, width, height, color] of [
    [-246.5, 601.33, 1.06, 1.32, 0x547a38], [-243.33, 602.55, 1.20, 1.60, 0x547a3d],
    [-240.3, 603.39, 0.85, 1.20, 0x63813f], [-237.98, 601.25, 0.93, 1.75, 0x425d32],
    [-234.39, 603.52, 0.98, 1.76, 0x536f39], [-232.51, 602.28, 0.89, 1.36, 0x527b3b],
  ]) crown(mesh, frame(x, z), 0, 0.32 * height, 0, width, width * 0.82, 0.68 * height, 0.19 * height, color, width);
}

function drawVerge(mesh: WorldMesh) {
  for (const { x, z, radius, height, crown: spread, lean, tone } of shadeTrees) {
    const at = frame(x, z, -0.34);
    const fork = at(lean * 0.43, height * 0.39, -0.12);
    mesh.batch("solid", { x, z });
    mesh.column(at(0, 0, 0), fork, radius, radius * 0.74, 0x766650, 4, false);
    mesh.column(fork, at(lean, height * 0.80, 0.22), radius * 0.70, 0.06, 0x6c5949, 3, false);
    mesh.column(fork, at(lean + spread * 0.43, height * 0.73, -0.45), radius * 0.48, 0.055, 0x6c5949, 3, false);
    crown(mesh, at, lean - spread * 0.39, height * 0.71, 0.25, spread * 0.85, spread * 0.74,
      height * 0.21, height * 0.13, tone, 0.27);
    crown(mesh, at, lean + spread * 0.47, height * 0.80, -0.32, spread * 0.80, spread * 0.69,
      height * 0.20, height * 0.12, tone + 0x060903, 0.44);
  }

  for (const [i, rock] of stones.entries()) {
    mesh.batch("solid", rock);
    crown(mesh, frame(rock.x, rock.z, 0.20), 0, 0.085, 0, rock.radius, rock.radius * 0.66,
      rock.height - 0.085, 0, i % 2 ? 0x999d94 : 0x85877d, i * 0.55);
  }
  for (const [x, z, radius, height, color] of [
    [-263, 597.45, 1.06, 1.10, 0x436c38], [-258.64, 598.04, 0.98, 1.28, 0x50783e],
    [-254.78, 598.83, 1.20, 1.27, 0x55763e], [-243.0, 613.14, 1.62, 0.46, 0x63804c],
    [-235.7, 613.81, 1.33, 0.37, 0x5a7843], [-229.57, 614.30, 1.61, 0.46, 0x5b7947],
  ]) {
    mesh.batch("solid", { x, z });
    crown(mesh, frame(x, z), 0, 0.17 * height, 0, radius, radius * 0.57, 0.83 * height, 0, color, radius);
  }
}

function drawAccessiblePlaque(mesh: WorldMesh) {
  // 1212020592 / 0596 / 0598. The plaque is on the two-window face
  // of the stair tower, close to the entrance end of the clipped hedge.
  const a = musicBuilding.points[14], b = musicBuilding.points[13];
  const x = a.x + (b.x - a.x) * 0.82, z = a.z + (b.z - a.z) * 0.82;
  const at = frame(x, z, -Math.atan2(b.z - a.z, b.x - a.x));
  mesh.batch("solid", { x, z });
  mesh.box(at, -2.24, 0.03, -0.40, 6.76, 0.13, 0.58, 0xaaa796);
  for (let i = 0; i < 9; i++) {
    crown(mesh, at, -5.2 + i * 0.74, 0.29, -0.4, 0.54, 0.27, 0.22, 0.14,
      i % 2 ? 0x889e43 : 0x788f34, i * 0.6);
  }
  const panel = (w: number, h: number, depth: number, color: number) => {
    mesh.quad(at(-w, 1.37 - h, depth), at(-w, 1.37 + h, depth),
      at(w, 1.37 + h, depth), at(w, 1.37 - h, depth), color, 1.15);
  };
  // The dedicated stair-core facing projects 0.12 m.
  panel(0.207, 0.216, -0.15, 0xf0f0e4);
  panel(0.194, 0.202, -0.16, 0x357fb0);
  const ink = 0xf8f9f2;
  const mark = (u: number, y: number) => at(u, 1.37 + y, -0.17);
  const line = (u: number, y: number, x2: number, y2: number) => {
    const length = Math.hypot(x2 - u, y2 - y), scale = 0.010 / length;
    const dx = (y2 - y) * scale, dy = (u - x2) * scale;
    mesh.quad(mark(u + dx, y + dy), mark(u - dx, y - dy), mark(x2 - dx, y2 - dy), mark(x2 + dx, y2 + dy), ink, 1.16);
  };
  for (let i = 0; i < 7; i++) {
    const first = (0.58 + i * 0.174) * Math.PI, next = first + 0.174 * Math.PI;
    line(-0.050 + 0.086 * Math.cos(first), -0.059 + 0.086 * Math.sin(first),
      -0.050 + 0.086 * Math.cos(next), -0.059 + 0.086 * Math.sin(next));
  }
  const head = (i: number) => mark(-0.027 + 0.024 * Math.cos(i * Math.PI / 3), 0.142 + 0.024 * Math.sin(i * Math.PI / 3));
  for (let i = 1; i < 5; i++) mesh.triangle(head(0), head(i + 1), head(i), ink, 1.16);
  line(-0.021, 0.101, -0.007, -0.010);
  line(-0.012, 0.051, 0.075, 0.051);
  line(-0.007, -0.010, 0.082, -0.010);
  line(0.082, -0.010, 0.139, -0.089);
}

export function drawMusicParkingLandscape(mesh: WorldMesh) {
  drawBed(mesh);
  drawVerge(mesh);
  drawAccessiblePlaque(mesh);
}
