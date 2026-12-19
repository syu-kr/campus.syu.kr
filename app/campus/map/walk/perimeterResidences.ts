import type { CampusExterior } from "./buildingsSupplement";
import type { WorldPoint } from "./campusWorld";
import { frame, openRing, type Vertex, type WorldMesh } from "./worldMesh";

// VWorld dt_d010 / dt_d162, December 2026. Keep the wall returns, including
// the three small bays on the north-facing row. See the roof survey in aerial.md.
function outline(id: number, height: number, points: [number, number][]) {
  return { id, height, points: points.map(([x, z]) => ({ x, z })), version: 0, sourceId: null, name: "" };
}

// West to east. The original ID stays with the centre of the former block.
// The first point of each CCW ring sets the level floor on the uphill corner.
const southRow = [
  outline(8000000022, 7.85, [
    [-541.42,402.83],[-542.25,392.08],[-527.89,391.31],[-527.21,401.74],
    [-534.10,402.30],[-534.19,403.23],[-535.54,403.53],[-536.95,403.15],[-537.08,402.63],
  ]),
  outline(8000000008, 7.85, [
    [-524.65,401.45],[-525.65,390.83],[-511.47,389.75],[-510.40,400.14],
    [-517.48,400.97],[-517.48,401.69],[-519.48,402.25],[-520.68,401.87],[-520.79,401.37],
  ]),
  outline(8000000023, 7.85, [
    [-507.12,400.10],[-507.95,389.31],[-493.87,388.60],[-493.03,399.07],
    [-500.68,399.75],[-500.80,400.56],[-502.01,401.08],[-503.34,400.62],[-503.44,400.05],
  ]),
];

const westHouse = outline(8000000009, 8.4, [
  [-512.50,345.34],[-508.49,338.72],[-510.01,337.66],[-508.92,335.47],[-506.67,337.05],
  [-501.87,330.24],[-509.15,325.30],[-507.81,323.12],[-513.61,319.16],[-518.35,326.77],
  [-516.18,328.36],[-517.46,330.73],[-516.27,331.36],[-517.22,333.28],[-521.19,330.74],
  [-524.77,337.21],[-518.84,341.35],[-519.34,342.14],[-515.47,344.66],[-515.06,344.04],
]);

// Registered as E, F and G. These are background exteriors, not destinations.
const eastRow = [
  outline(8000000024, 8.01, [
    [191.79,379.12],[188.11,390.93],[205.73,395.99],[209.56,384.20],
    [201.54,381.81],[201.02,383.23],[198.62,382.70],[199.21,380.85],
  ]),
  outline(8000000025, 8.01, [
    [194.32,369.46],[192.15,377.18],[204.06,381.31],[206.21,373.53],
    [202.92,372.74],[203.84,370.14],[206.87,371.04],[209.43,363.73],
    [197.41,359.99],[195.39,367.33],[196.98,367.84],[196.19,370.05],
  ]),
  outline(8000000026, 8.01, [
    [200.22,351.18],[198.18,358.36],[210.15,362.43],[212.65,354.77],
    [210.36,353.98],[211.15,351.89],[213.12,352.52],[215.40,344.96],
    [203.33,341.62],[201.26,348.71],[202.97,349.32],[202.02,351.82],
  ]),
];

export const perimeterResidences = [...southRow, westHouse, ...eastRow];

const vertex = (p: WorldPoint, y: number): Vertex => [p.x, y, p.z];
const between = (a: WorldPoint, b: WorldPoint, t: number) =>
  ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

// Only the peaks are registered heights. Eaves, ridge lengths, glazing and
// finishes are approximations from the aerial and the public-facing views.
function hip(mesh: WorldMesh, [a, b, c, d]: WorldPoint[], eave: number, peak: number, tile: number) {
  const left = between(a, d, 0.5), right = between(b, c, 0.5);
  const l = vertex(between(left, right, 0.3), peak), r = vertex(between(left, right, 0.7), peak);
  const A = vertex(a, eave), B = vertex(b, eave), C = vertex(c, eave), D = vertex(d, eave);
  mesh.quad(A, B, r, l, tile);
  mesh.triangle(B, C, r, tile, 0.88);
  mesh.quad(C, D, l, r, tile, 0.94);
  mesh.triangle(D, A, l, tile, 0.8);
}

function facultyGable(mesh: WorldMesh, p: WorldPoint[], eave: number, height: number) {
  hip(mesh, [p[0], p[3], p[2], p[1]], eave, height, 0xa35f4a);
  const tip = vertex(p[6], eave + 0.92), back = vertex(between(p[6], between(p[1], p[2], 0.38), 0.34), eave + 0.92);
  for (const [outer, inner] of [[4, 5], [8, 7]]) {
    const a = vertex(p[outer], eave), b = vertex(p[inner], eave);
    mesh.triangle(b, tip, vertex(p[6], eave), 0x9d7361);
    mesh.quad(a, b, tip, back, 0xb07158);
    // Follow both faces of the bay so its corner never clips the glass.
    const pane = (t: number, y: number): Vertex => {
      const pt = between(p[inner], p[6], t);
      return [pt.x, y, pt.z + 0.035];
    };
    for (const y of [1.65, 4.35])
      mesh.quad(pane(0.48, y), pane(0.96, y), pane(0.96, y + 1.45), pane(0.48, y + 1.45), 0x48656a);
  }
}

// In the orthophoto the high square roof covers only part of each footprint.
// The two wall returns on either side of the waist do not form separate peaks.
function eastRoof(mesh: WorldMesh, p: WorldPoint[], eave: number, height: number, blue: boolean) {
  const [nw, ne, se, sw] = blue ? [p[1], p[2], p[7], p[8]] : [p[1], p[2], p[3], p[0]];
  // The lower roof bridges the narrow recesses along the outer walls.
  const rim = blue ? [p[0], nw, ne, p[3], p[6], se, sw, p[9]] : [sw, nw, ne, se, p[4], p[7]];
  mesh.floor(rim, eave, blue ? 0x435465 : 0x865346);
  const roofPoint = (u: number, v: number) => between(between(nw, ne, u), between(sw, se, u), v);
  const left = blue ? 0.10 : 0.31, right = blue ? 0.76 : 0.75;
  const top = blue ? 0.39 : 0.27, bottom = blue ? 0.82 : 0.93;
  const cap = [roofPoint(left, top), roofPoint(right, top), roofPoint(right, bottom), roofPoint(left, bottom)];
  const peak = vertex(roofPoint((left + right) / 2, (top + bottom) / 2), height);
  const shoulder = eave + 0.69;
  for (const [i, a] of cap.entries()) {
    const b = cap[(i + 1) % cap.length];
    const A = vertex(a, shoulder), B = vertex(b, shoulder);
    mesh.quad(vertex(a, eave), A, B, vertex(b, eave), blue ? 0xc79777 : 0xa96857);
    mesh.triangle(A, B, peak, blue ? 0x63809a : 0xbc705a, i % 2 ? 0.83 : 1);
  }
}

export function drawPerimeterResidence(mesh: WorldMesh, building: CampusExterior) {
  const { id, points: p, height } = building;
  const faculty = southRow.some(b => b.id === id);
  const blue = id === eastRow[1].id || id === eastRow[2].id;
  const eave = faculty ? 5.92 : blue ? 5.76 : 6.05;
  const wall = openRing(p);
  for (const [i, a] of wall.entries()) {
    const b = wall[(i + 1) % wall.length], length = Math.hypot(b.x - a.x, b.z - a.z);
    const at = frame(a.x, a.z, -Math.atan2(b.z - a.z, b.x - a.x));
    const face = (u: number, v: number, low: number, high: number, z: number, color: number) =>
      mesh.quad(at(u, low, z), at(u, high, z), at(v, high, z), at(v, low, z), color);
    const front = faculty && (i === 3 || i === 8);
    face(0, length, 0, eave, 0, front ? 0xe2e1d8 : blue ? 0xc59270 : 0xac7865);
    if (blue) {
      face(0, length, 0, 0.82, -0.02, 0x83857e);
      if (length > 3.5) {
        mesh.quad(at(0, eave, 0), at(length, eave, 0),
          at(length, eave - 0.14, -0.43), at(0, eave - 0.14, -0.43), 0x374e62);
      }
    }
    if (length < 3.5) continue;
    const bays = front ? 1 : Math.max(1, Math.floor(length / 3.7));
    for (const y of [0.99, 3.81]) {
      for (let j = 0; j < bays; j++) {
        const u = (j + 0.14) * length / bays, v = (j + 0.86) * length / bays;
        face(u, v, y, y + 1.32, -0.028, 0x486267);
        if (front || blue) face(u, v, y - 0.07, y, -0.035, 0xd2cbbd);
        if (front) {
          for (let x = u + 1; x < v; x += 1) face(x - 0.035, x + 0.035, y, y + 1.32, -0.04, 0xcdcfc6);
          mesh.quad(at(u - 0.1, y + 1.54, 0), at(v + 0.1, y + 1.54, 0),
            at(v + 0.1, y + 1.27, -0.58), at(u - 0.1, y + 1.27, -0.58), 0x42678c);
        }
      }
    }
  }
  // Close the small returns and the valleys between the western roof sections.
  if (faculty || id === westHouse.id) mesh.floor(wall, eave, 0x865346);
  if (faculty) facultyGable(mesh, p, eave, height);
  else if (id === westHouse.id) {
    hip(mesh, [p[15], p[0], p[1], p[14]], eave, height, 0xa8614d);
    hip(mesh, [p[9], p[6], p[7], p[8]], eave, height - 0.54, 0xb16e53);
    hip(mesh, [p[11], p[4], p[5], p[6]], eave, height - 0.35, 0x995745);
    hip(mesh, [p[13], p[2], p[3], p[10]], eave, height - 0.18, 0xb06b51);
  } else eastRoof(mesh, p, eave, height, blue);
}
