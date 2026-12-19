import { eastGateRoadFrame } from "./eastGate";
import { frame, type Frame, type Vertex, type WorldMesh } from "./worldMesh";

// Local trunk (u,v), horizontal reach (du,dv), centre height and half-extents.
// Anchors follow the existing trunks. Only the reach, foliage and fork height
// are fitted to the roadviews. These are overlapping lobes, not extra trees.
type Lobe = readonly [u: number, v: number, du: number, dv: number, y: number,
  width: number, depth: number, rise: number];

const world = frame(0, 0);
const daycare = frame(85.82, 563.72, -0.47);

// Vcourtyard, VchildcareArum. The upper bough on the billboard side hangs
// over the bank behind the banner, short of both the stairs and blue bay.
const childcareBank: Lobe[] = [
  [65, 550.3, 2.4, 1.8, 5.46, 3.68, 3.32, 2.32],
  [65, 550.3, 5.5, 3.4, 6.37, 3.68, 3.83, 2.69],
  [65, 550.3, 2.85, 5.43, 7.98, 4.67, 3.91, 2.71],
  [59.2, 553.4, 3.5, 1.9, 6.91, 3.77, 3.85, 2.56],
  [61.4, 547.2, 2.39, 2.62, 4.61, 3.15, 3.46, 1.74],
];

// Pruned layers on the small pine inside the existing rock bed. Keep
// the low tier entirely in the bed and well away from the crossing.
const daeum: Lobe[] = [
  [5.33, 2.81, -1.18, -0.26, 2.32, 1.10, 0.74, 0.46],
  [5.33, 2.81, 0.95, -0.25, 2.78, 1.39, 0.81, 0.57],
  [5.33, 2.81, -0.17, 0.05, 3.52, 1.25, 0.76, 0.66],
];

// TR7-f, VeastGate and TR7-b. Retain the open sky over the road. The
// pines spread outwards above the paved verge, not over the median.
const eastVerge: Lobe[] = [
  [-3.56, -18.74, -1.25, 0.26, 4.26, 2.18, 1.77, 0.96],
  [4.45, -17.45, 1.47, 0.67, 4.12, 2.17, 1.91, 0.96],
  [-3.16, -27.4, -1.23, -0.35, 4.07, 2.37, 1.94, 0.94],
  [5.02, -26.8, 0.55, 0.22, 3.77, 2.27, 2.13, 0.91],
  [5.49, -34.3, 1.02, -0.56, 4.06, 2.41, 1.95, 0.92],
  [-3.7, -10, -1.29, 0.27, 3.93, 2.21, 2.23, 0.96],
  [4.17, -10.92, 0.93, 0.29, 4.02, 2.32, 2.03, 1.04],
  [-11.8, -26, 1.91, 1.08, 4.81, 3.55, 4.68, 2.16],
];

// University VR B1 and TR6 in both directions. Leave the rope and the
// near shore visible through a gap below the taller deciduous branches.
const shoreAndTrail: Lobe[] = [
  [-680.2, 316.1, -1.70, 2.11, 4.72, 3.65, 3.47, 1.75],
  [-680.2, 316.1, 1.54, 0.84, 5.83, 3.12, 3.18, 1.79],
  [-682.9, 324.2, 1.53, -1.09, 4.71, 3.82, 3.37, 1.87],
  [-682.9, 324.2, -1.29, 0.18, 3.95, 3.33, 2.67, 1.52],
  [-686, 331.3, 1.53, -3.17, 4.91, 4.08, 4.35, 2.23],
  [-330.7, 384.1, 1.83, 0.26, 5.45, 4.11, 3.05, 1.87],
  [-331.9, 376.3, -0.86, 2.2, 5.78, 4.75, 3.46, 2.11],
  [-331.9, 376.3, 4.85, -0.25, 5.06, 4.37, 3.46, 1.97],
  [-324.2, 366.4, 1.26, 5.74, 6.02, 5.43, 5.06, 2.93],
  [-307.4, 391.4, -3.15, -1.94, 5.88, 4.61, 3.46, 2.26],
  [-315.6, 396.8, 1.12, -4.24, 6.33, 4.85, 4.38, 2.51],
];

// The faculty court row is on the outside of the green screen. These
// lower lateral branches leave sightlines through the vertical trunks.
const court: Lobe[] = [
  [-278.7, 695.1, 1.65, 0.49, 4.62, 3.48, 2.58, 1.63],
  [-269.5, 694.1, -2.57, 0.66, 4.85, 3.96, 2.51, 1.81],
  [-269.5, 694.1, 1.24, 0.07, 4.36, 2.75, 2.41, 1.42],
];

// The roadside views from Eden to the dining bend show dark, overlapping
// lateral branches behind the parking stripe. Keep the tactile path, all
// road signs and the curved crossing visible. No winter leaf density inferred.
const residences: Lobe[] = [
  // 1212020516 / 0520: the crowns on the wooded parking side overlap
  // below the tall canopy. Keep the gap over the crossing and the path.
  [-372.7, 535.2, -3.3, 1.7, 5.2, 4.8, 4.3, 2.1],
  [-372.7, 535.2, 1.2, 4.2, 6.4, 5.2, 5.4, 2.7],
  [-366.1, 545.9, -3.5, -1.8, 5.6, 5.2, 5.6, 2.4],
  [-366.1, 545.9, -2.7, 3.7, 6.7, 5.4, 5.7, 2.9],
  [-361.1, 556.6, -3.8, -1.6, 5.7, 5.6, 4.4, 2.5],
  [-361.1, 556.6, -1.8, 4.1, 6.1, 4.8, 5.8, 2.8],
  [-371.5, 496.1, -1.46, 2.25, 4.47, 3.13, 3.84, 1.62],
  [-368.1, 507.8, -1.74, -1.27, 4.59, 3.84, 4.24, 1.75],
  [-372.8, 533.6, 1.14, 2.28, 4.58, 3.75, 3.68, 1.61],
  [-373, 550.5, -1.12, 1.87, 4.64, 3.71, 3.73, 1.76],
  [-364.8, 555.7, -2.93, -0.78, 4.58, 3.61, 3.99, 1.77],
  [-360.2, 566.9, -3.23, -0.51, 4.71, 4.25, 3.96, 1.81],
  [-354.2, 574.8, -2.77, -1.81, 4.77, 3.66, 4.39, 1.63],
  [-349.5, 579.1, -2.52, 0.98, 4.83, 4.23, 4.28, 1.86],
  [-341.7, 582.3, -2.68, 0.55, 4.51, 4.18, 3.94, 1.55],
  [-349.45, 594.8, 1.62, 1.24, 4.61, 3.81, 3.33, 1.78],
  [-343.58, 591.25, -1, 1.58, 5.36, 3.85, 3.12, 1.81],
  [-332.8, 586.3, -2.78, -0.43, 4.69, 4.45, 4.16, 1.66],
];

// The housing island and the wooded slope left of Rodem are distinct
// from the small sculpted trees at the door. Use the existing broadleaf
// trunks and the first row of the forest behind them (1212020455, 1606).
const westSlope: Lobe[] = [
  [-490.7, 423.04, -1.4, -3.7, 5.91, 5.63, 5.21, 2.83],
  [-490.7, 423.04, 2.42, -2.37, 6.23, 3.92, 4.31, 2.48],
  [-501.8, 429.1, 3.63, -4.55, 5.45, 6.52, 5.7, 3.02],
  [-501.8, 429.1, 1.46, -6.91, 8.85, 5.1, 4.91, 3.1],
  [-486.8, 400.4, -3.9, 5.21, 6.47, 5.25, 6.58, 2.63],
  [-486.8, 400.4, 0.74, 6.93, 7.58, 4.49, 5.28, 2.51],
  [-481.8, 477.6, -0.82, 6.98, 7.46, 5.24, 6.94, 3.42],
  [-481.8, 477.6, 5.97, 5.61, 5.23, 6.3, 6.44, 2.84],
  [-469.7, 479, -1.5, 6.3, 6.7, 6.6, 6.9, 3.64],
  [-469.7, 479, -3.8, 8.13, 4.55, 5.73, 5.28, 2.1],
  [-469.7, 479, 3.41, 7.73, 6.14, 5.6, 5.67, 2.91],
  [-488.3, 473.1, 1.76, 5.23, 5.96, 6.21, 6.34, 3.03],
];

// The open understory in the original mesh exposed the skyline even in
// the close view towards SAY. Keep the ramp, crossing and trunk bases.
const shadedPaths: Lobe[] = [
  [-291.4, 589.4, -0.24, -2.9, 5.06, 3.8, 4.1, 2.1],
  [-303.4, 587.4, 3.43, -1.71, 4.86, 4.87, 4.26, 2.15],
  [-297.3, 581.2, 1.42, 2.97, 6.89, 5.76, 5.01, 3.72],
  [-297.3, 581.2, -4.61, 0.9, 5.48, 4.51, 3.61, 2.7],
  [-285.3, 579.3, -3.91, 3.27, 4.84, 5.3, 5.24, 2.23],
  [-430.4, 564.8, 0.94, 2.61, 5.63, 3.57, 3.92, 2.21],
  [-433.7, 578, 1.81, -4.03, 5.48, 4.88, 5.76, 2.61],
  [-433.7, 578, -0.45, 1.86, 4.72, 4.26, 4.21, 1.86],
  [-224, 618, 2.1, -3.94, 5.71, 4.68, 5.23, 2.64],
  [-224, 618, -2.7, -1.09, 5.83, 4.42, 5.18, 3.18],
  [-224, 618, 0.56, 1.38, 4.55, 4.45, 5.36, 2.29],
  [-324.2, 366.4, 4.88, 4.7, 6.55, 6.2, 5.11, 2.76],
  [-324.2, 366.4, 7.47, 1.14, 5.88, 5.4, 6.2, 2.66],
  [-290.2, 378.9, -4.52, -2.66, 5.72, 5.93, 5.72, 2.98],
  [-290.2, 378.9, -1.9, -5.34, 5.23, 5.15, 5.18, 2.77],
  [48.2, 557.4, 4.22, -3.9, 5.01, 4.91, 4.45, 2.31],
  [51.8, 551.4, 2.71, 3.87, 5.66, 4.19, 5.43, 2.84],
  [137, 590, 0.51, -4.05, 6.42, 4.25, 4.63, 2.85],
  [128, 587, -1.69, -4.92, 6.73, 4.87, 4.96, 3.11],
  [122, 582, 1.68, -3.25, 5.81, 4.71, 4.87, 2.27],
];

function canopy(mesh: WorldMesh, at: Frame, lobes: readonly Lobe[], pine = false) {
  for (const [u, v, du, dv, y, rx, rz, rise] of lobes) {
    const [x, , z] = at(u, 0, v);
    mesh.batch("solid", { x, z });
    const phase = u * 0.56 + v * 0.19 + dv;
    const centre = at(u + du, y, v + dv);
    const fork = at(u, y - rise * 0.7, v);
    mesh.column(fork, centre, pine ? 0.071 : 0.108, 0.046, 0x544a36, 3, false);

    // Two offset rings keep the crown full from below without leaf cards.
    const rim = (i: number, high: boolean): Vertex => {
      const a = phase + i * Math.PI * 0.4 + (high ? 0.41 : 0);
      const scale = (high ? 0.83 : 1) + 0.12 * Math.cos(i * 2.3 + phase);
      return at(u + du + rx * Math.cos(a) * scale,
        y + rise * ((high ? 0.57 : -0.31) + 0.13 * Math.sin(a * 3)),
        v + dv + rz * Math.sin(a) * scale);
    };
    const low = at(u + du * 0.87, y - rise, v + dv * 0.89);
    const high = at(u + du * 1.07, y + rise, v + dv * 1.12);
    const dark = pine ? 0x304b37 : 0x304f31;
    const lit = pine ? 0x4c7041 : Math.sin(phase) > 0 ? 0x5d813e : 0x507b3b;
    for (let i = 0; i < 5; i++) {
      const j = (i + 1) % 5;
      const a = rim(i, false), b = rim(j, false), c = rim(i, true), d = rim(j, true);
      mesh.painted(low, a, b, [0x233d28, dark, dark]);
      mesh.painted(a, c, b, [dark, lit, 0x405d37]);
      mesh.painted(b, c, d, [0x405d37, lit, lit]);
      mesh.painted(c, high, d, [lit, pine ? 0x739350 : 0x7b9a55, lit]);
    }
  }
}

export function drawObservedCanopies(mesh: WorldMesh) {
  mesh.withFinish("greenery", () => {
    canopy(mesh, world, childcareBank);
    canopy(mesh, daycare, daeum, true);
    canopy(mesh, eastGateRoadFrame, eastVerge, true);
    canopy(mesh, world, shoreAndTrail);
    canopy(mesh, world, court);
    canopy(mesh, world, residences);
    canopy(mesh, world, westSlope);
    canopy(mesh, world, shadedPaths);
  });
}
