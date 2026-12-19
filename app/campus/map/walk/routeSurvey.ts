import { entryIsland } from "./rotaryLayout";
import { canopyShade } from "./canopyShape";
import { drawShadeTree, roundedCrown } from "./eastPlanting";
import { pavingAlong } from "./pavementFinish";
import { frame, type WorldMesh } from "./worldMesh";

type Plant = [x: number, z: number, height: number, spread: number, lean: number];

// Placement relative to kerbs and buildings, not a survey of individual trees.
// Keep the view through the gates and the driveways open below the crowns.
const trees: Plant[] = [
  // Kakao 1212020085, 0070, 1831. Outside the west walk the tall row follows
  // the white perimeter wall. The opposite row turns with the street.
  ...[0, 1, 2, 3, 4, 5, 6].map((i): Plant => {
    // The lamp arm is clear of the two crowns closest to the cabinet.
    const besideLamp = i === 2 || i === 3;
    return [-16.8 - 0.79 * i, -0.5 - 7.1 * i, 11 + 1.3 * Math.sin(i * 2),
      besideLamp ? 3.15 : 4.65, besideLamp ? -0.76 : 1.1];
  }),
  [-23, -53, 10, 5, 0.7], [-12, -62, 12, 5, 1.3], [-1, -64, 11, 5, 1.1],
  [9, -63, 12, 6, -0.4], [19, -64, 12, 5, -1.2], [30, -60, 10, 6, -1.5],
  [40, -54, 11, 5.8, 0.3], [27.7, -32, 9.4, 3.6, -0.7], [35, -30, 9, 3.9, 0.9],
  // 1212020144/0183, 1198343641. The two spurs are visible beyond
  // the public boundary. Do not extend the walk into the neighbouring grounds.
  [2.6, 165.5, 8.2, 3.85, 0.4], [10.5, 173, 7.6, 4, 0.7], [18, 180.6, 10, 4.2, 0.3],
  [14, 151.7, 8, 3.7, -0.8], [22.4, 160, 9.7, 3.1, -0.6], [29, 166.5, 9, 3, 0.4],
  [-50, 224, 11, 4.5, 1.1], [-42, 228, 10.6, 4.2, -1.4], [-33, 233.4, 10.5, 4.5, 0.3],
  [-37.2, 214.9, 8, 4.3, -0.2], [-28, 207.1, 9.8, 4.6, 0.8],
  // R12 central island and west edge of the fork, 1212021799/0278.
  [-167, 397.8, 10, 5.2, -0.7], [-169.2, 388.6, 9.5, 4.1, 1.3],
  // 1212020365/0369. The shaded opening of the lake road.
  [-322, 387.9, 11.1, 5.3, 1.23], [-332.9, 386.9, 10.8, 5.7, -0.66],
  [-326.1, 377.4, 11.75, 5.5, 0.6], [-339, 374.8, 12, 5.8, 1.7],
  [-351.3, 371.9, 11.8, 5.5, 1.6], [-364.6, 383, 11, 5, 1.5],
  // June 2026. Tall trees on the far side of the shuttle and the parking
  // row beyond the south steps of Practice I, not across the doors.
  [-197.8, 603.2, 10.2, 5.1, 1.25], [-201, 610.8, 11.2, 5.1, 1.05],
  [-203.9, 618.6, 11.9, 4.8, 1.6], [-207.3, 627.3, 12.4, 4.9, 0.75],
  [-210.3, 635, 10.9, 5.3, 1.1], [-213.1, 644, 11.4, 4.9, 1.65],
  [-138.6, 631.8, 9.1, 4.9, -1.55], [-141.65, 639.55, 8.4, 4.05, -0.92],
  // R17–19. Broad crowns follow the edge of the parking lanes, leaving
  // the centre of the Centennial lawn and both access roads unobstructed.
  [-232, 395.9, 9.2, 4.4, 1.1], [-223, 399.1, 10.8, 4.6, 1.4], [-213, 402.8, 9.5, 4, 1.05],
  [-204, 404.5, 10.6, 4.5, 1.1], [-194, 402.6, 9.8, 4.1, 0.7], [-183, 398.9, 9.8, 4.4, -0.95],
  // The foreground silhouette at the Theology entrance is a lawn lamp (1212020322).
  [-218.1, 418.7, 10.2, 4.1, -1.39],
  [-177.8, 413.9, 10.4, 4.4, 1.23], [-172.8, 408.1, 10.67, 4.25, 1.17],
  [-108.6, 568, 8.7, 4.1, 0.26], [-99.1, 571.8, 9.1, 4.3, -0.83], [-91, 574.6, 9, 4.2, 1.4],
  // June panoramas looking out from the east branches. The boundary
  // of the public walk is unchanged. No inferred entrances behind the trees.
  [-33, 238, 10.4, 4.41, -1.1], [-27.6, 235, 10.2, 4.2, -0.93], [-20, 235.6, 9.6, 4.6, 0.81],
  [20, 248, 10.3, 4.9, 1.3], [24, 256, 9.8, 4.8, -0.42], [22, 266, 9.5, 4.6, 1.11],
  [58.2, 251, 10, 4.29, -0.85], [67.3, 252.4, 9.73, 4.86, 1.2], [77.4, 254, 10.83, 5.12, 0.9],
  [102, 284, 9.2, 4.8, -1.33], [110, 286, 9.75, 4.98, 0.75], [120.1, 289, 9.8, 4.2, -0.48],
  [124.6, 307, 9.2, 4.39, 0.6], [133.9, 313.5, 10.25, 4.8, 1.13], [141.5, 316, 9.4, 4.17, -1],
  [132.8, 300, 9.75, 4.67, -0.56], [142.2, 302, 9.8, 4.66, 0.83],
  [107.3, 325, 10.2, 4.9, 1.2], [115.6, 322, 9.25, 4.6, -0.31], [138.4, 332, 9.2, 4.2, 0.56],
  // Distant thicket above the track at the far end of the east spur.
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Plant =>
    [229 + 8 * i, 309 + 2 * Math.sin(i), 9 + 2.2 * Math.sin(i * 1.7), 5.7, 1.34]),
  // Athletic field. Keep the gap for the pedestrian crossing and light poles.
  [-17.4, 375.04, 9.55, 4.4, -0.5], [7.8, 384.9, 9.2, 4, 0.75],
  [23.8, 390.2, 9.25, 4.55, 0.85], [37, 394.2, 10.1, 5.2, 1.35],
  [44.7, 396.7, 9.8, 4.75, -1.2], [53.6, 399.4, 10.7, 4.8, -1.15],
];

// West arm and small dark cabinet visible against the pale wall in
// 1212021831, 0085 and 0074. Estimated by intersecting the three views.
const cabinet = { x: -16, z: -21.03, radius: 0.29 };
const lamps = [[-15.83, -18.35, 9.6, 2.94, 0x303a3c], [-19, -34.6], [19.8, -31.6], [26.5, -19.1]];
export const routeSurveyFixtures = [
  ...trees.map(([x, z, h]) => ({ x, z, radius: h * 0.025 })),
  ...lamps.map(([x, z]) => ({ x, z, radius: 0.11 })),
  cabinet,
];

function foliage(mesh: WorldMesh) {
  for (const [x, z, h, spread, lean] of trees) {
    mesh.batch("shadow", { x, z });
    mesh.floor(canopyShade(x + lean + 0.95, z + 0.9, spread * 1.06, spread * 0.85, lean, 9), 0.038, 0x425342);
    mesh.batch("solid", { x, z });
    drawShadeTree(mesh, frame(x, z, Math.sin(z) * 0.8), h, spread, lean);
  }
  const brush = (x: number, z: number, r: number, h: number, base = 0) => {
    mesh.batch("solid", { x, z });
    roundedCrown(mesh, frame(x, z), [0, base + h * 0.39, 0], r, h * 0.6, r * 0.9, x + z, true);
  };
  // 1212021685 and 1212020278 show the stone above low clipped planting.
  // The three tall pines belong to the divider north of the exit (forkGarden).
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    brush(entryIsland.x + Math.cos(a) * 3.36, entryIsland.z + Math.sin(a) * 3.36, 0.89, 0.39 + Math.sin(i) * 0.12, 0.77);
  }
  // Frame the two junction signs with low planting, leaving both zebra ends clear.
  for (let i = 0; i < 6; i++) {
    brush(0.8 + 1.39 * i, 161.8 + 1.35 * i, 1.16, 0.72 + 0.11 * Math.sin(i));
    brush(-49 + 1.6 * i, 222.1 + 0.89 * i, 1.07, 0.59);
  }
  // The sign on the shore is backed by a thicket in SU VR B. Keep a view
  // of the water between the sign and the name stone, and the rope line clear.
  for (const [x, z, r, h] of [
    [-681.8, 320.8, 2.45, 3.75], [-682.2, 324.4, 2.35, 2.6], [-682.4, 327.6, 2.5, 3.2],
    [-680.2, 314.6, 1.9, 1.1], [-679.8, 312.7, 1.6, 1.36], [-680.1, 310, 2.4, 2.1],
    [-671.35, 318, 1.95, 1.17], [-670.96, 321, 1.75, 1.77], [-671.47, 323.8, 1.88, 1.32],
    [-326, 388.2, 2.83, 2.1], [-330, 388, 2.69, 2.34], [-336, 386.7, 3.7, 2.3],
    [-323.2, 376.9, 2.4, 1.3], [-329, 376, 3, 1.8], [-336, 374.8, 3.04, 1.72],
    [-196, 599.5, 2.7, 1.65], [-199.4, 608.7, 2.4, 1.18], [-202.4, 615.2, 2.4, 1.25],
    [-205, 622.3, 2.7, 1.6], [-208.7, 632.6, 3.2, 1.94], [-211.5, 639.8, 3.15, 1.37],
    [-139, 632, 1.84, 0.86], [-140.31, 635.22, 1.53, 0.98], [-141.89, 639.48, 1.85, 0.83],
    [-155.6, 635.7, 0.96, 1.6], [-157.4, 635.1, 0.98, 1.54], [-159.28, 634.3, 1.1, 1.8],
  ]) brush(x, z, r, h);
  for (let i = 0; i < 10; i++) {
    brush(107.65 - 1.35 * i, 340.6 + 3.92 * i, 1.45, 0.86 + 0.2 * Math.sin(i), i ? 0.86 : 0.13);
  }
  // Shadows and higher boughs above the existing trunks on the field side.
  for (const [x, z] of [[15, 390], [20, 389], [30, 392], [105.2, 351.7], [102.71, 357.4], [96.3, 379]]) {
    mesh.batch("solid", { x, z });
    roundedCrown(mesh, frame(x, z), [0, 6.4, 0], 4.8, 3.48, 4.3, z);
  }
}

function gateStreet(mesh: WorldMesh) {
  const west = frame(-20, -3, 0.111);
  mesh.batch("ground");
  // 1831 looking back and 0074 across the street. The exit continues
  // outside the walk boundary to the pavement at the edge of the junction.
  mesh.withPaving(pavingAlong("asphalt", { x: -11.9, z: -41 }), () => {
    mesh.quad([-15.9,0.021,-41], [1,0.021,-41], [-10,0.021,-56], [-17.6,0.021,-56], 0x707574);
  });
  mesh.withPaving(pavingAlong("slab", { x: -16.9, z: -3 }, { x: -21.9, z: -48 }), () => {
    mesh.quad(west(0, 0.028, -53), west(0, 0.028, 8), west(4, 0.028, 8), west(5.4, 0.028, -53), 0xbcbcaf);
  });
  // The rendered area extends past the walk boundary. Keep the wall and
  // roadside lights outside it, and continue the exit walk instead of capping it.
  for (let i = 0; i < 14; i++) {
    const z = 6 - i * 4;
    const [x0, , z0] = west(0, 0, z);
    mesh.batch("solid", { x: x0, z: z0 });
    mesh.box(west, 0, -0.15, z, 0.24, 2.03, 4.01, 0xdddcd2);
    mesh.box(west, 0, 1.88, z, 0.33, 0.12, 4.01, 0x8b8f87);
    mesh.box(west, 0.09, -0.18, z - 2, 0.23, 2.12, 0.18, 0xc4c4b7);
    mesh.box(west, 0.135, -0.12, z, 0.08, 0.4, 4, 0x898e86);
  }
  mesh.batch("solid", cabinet);
  const box = frame(cabinet.x, cabinet.z, 0.1);
  mesh.box(box, 0, 0.02, 0, 0.23, 0.48, 0.24, 0x484d49);
  mesh.box(box, 0, 0.45, 0, 0.35, 1.02, 0.46, 0x303b3a);
  for (const [x, z, h = 7.1, reach = 2.35, tint = 0x505a55] of lamps) {
    const at = frame(x, z, x > 0 ? Math.PI : 0);
    mesh.batch("solid", { x, z });
    mesh.column(at(0, 0, 0), at(0, h, 0), 0.105, 0.062, tint, 6);
    mesh.box(at, reach / 2, h - 0.1, 0, reach, 0.087, 0.08, 0x454c4b);
    mesh.box(at, reach, h - 0.16, 0, 0.84, 0.115, 0.3, 0x434c4a);
    mesh.box(at, reach, h - 0.18, 0, 0.61, 0.025, 0.25, 0xe5e6cd);
  }
}

// Approximate the brick apron visible at 1212021260. The asphalt stops
// short of the steps. All the door, ramp and stair elevations are unchanged.
function practiceCourt(mesh: WorldMesh) {
  const at = frame(-145.5, 625.4, -0.355);
  const point = (u: number, v: number) => {
    const [x, , z] = at(u, 0, v);
    return { x, z };
  };
  mesh.batch("ground");
  mesh.withPaving(pavingAlong("brick", point(0, 0), point(0, 8)), () =>
    mesh.floor([point(-3.5, -3.1), point(7.45, -3.1), point(7.45, 13.4),
      point(-4.3, 13.4), point(-4.3, 7.1)], 0.041, 0xb59e8e));
  for (let i = 0; i < 6; i++) {
    const v = -1.34 + 2.53 * i;
    mesh.quad(at(2.86, 0.046, v), at(7.3, 0.046, v), at(7.3, 0.046, v + 0.09), at(2.86, 0.046, v + 0.09), 0xe7dfcc);
  }
}

const seats = [[2.6, 424.7], [6.5, 424.95]];
export const plazaSeatBases = seats.map(([x, z]) => {
  const at = frame(x, z, -0.051);
  return { points: [[-1.48, -0.37], [-1.48, 0.37], [1.48, 0.37], [1.48, -0.37]].map(([u, v]) => {
    const [px, , pz] = at(u, 0, v);
    return { x: px, z: pz };
  }) };
});

function plazaSeats(mesh: WorldMesh) {
  // VR 35, above the sunken steps. The stair rail and landing remain clear.
  for (const [x, z] of seats) {
    const at = frame(x, z, -0.051);
    mesh.batch("solid", { x, z });
    for (const end of [-1, 1]) mesh.box(at, 1.29 * end, 0.04, 0, 0.38, 0.45, 0.74, 0xbdbcb4);
    for (let i = 0; i < 5; i++) mesh.box(at, 0, 0.407, i * 0.142 - 0.284, 2.2, 0.072, 0.128, 0x73523e);
  }
}

export function drawRouteSurvey(mesh: WorldMesh) {
  gateStreet(mesh);
  practiceCourt(mesh);
  plazaSeats(mesh);
  mesh.withFinish("greenery", () => foliage(mesh));
}
