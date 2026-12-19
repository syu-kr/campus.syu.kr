// Crown groups fitted to the north-up imagery and to the clearings in the
// June roadviews. A point in
// the distant belt represents a patch of canopy, not an individual survey.
type Position = readonly [number, number];
type Layer = "wood" | "edge" | "garden" | "lawn";
type Stand = { layer: Layer; points: readonly Position[] };

const stands: Stand[] = [
  // The open exercise area east of the gate is bordered on two sides.
  { layer: "edge", points: [
    [13.2, 10.2], [19, 12], [26.4, 10.2], [32.4, 11.8], [13.2, 19],
    [18.6, 22.8], [12.4, 28.3], [13.6, 37.5], [19.6, 42.4],
  ] },
  // Behind the western fence and above the bend of the pine avenue.
  { layer: "wood", points: [
    [-24.6, 53.4], [-25.1, 68], [-22.9, 80.6], [-24.2, 96.1], [-23.3, 110.3],
    [-21.9, 125.4], [-81.4, 226.8], [-92.6, 241.6], [-99, 254.9], [-105, 268.7],
    [-112, 283.9], [-119.6, 296.5], [-126.8, 311.5], [-130.2, 323.4],
  ] },
  // Keep the shelter, the garden stairs and the north queue open.
  { layer: "edge", points: [
    [-187.15, 553.15], [-195.5, 555.8], [-200, 562], [-204.8, 568], [-202.4, 576.6],
    [-198.5, 582.9], [-200.8, 590.7], [-206.4, 585.6],
  ] },
  // Library parking bank and Esra side, then the isolated small crowns
  // in the lawn to the north. Leave the centre of that lawn open.
  { layer: "garden", points: [
    [-96.8, 568.7], [-89.9, 571.1], [-83.2, 573.4], [-79.1, 576.2], [-84, 568.3],
    [-59.6, 594], [-62.3, 595.4], [-65.5, 601.3],
  ] },
  { layer: "lawn", points: [
    [-109.8, 581], [-101.2, 583.7], [-82.6, 591.5], [-92.4, 602.7], [-107.6, 601.4],
    [-114, 589.5],
  ] },
  // Peniel return and the woods behind the dining hall retaining bank.
  { layer: "edge", points: [
    [-430.4, 564.8], [-433.7, 578], [-439.1, 590.8], [-446.7, 572.3],
  ] },
  { layer: "wood", points: [
    [-365, 639], [-358, 643.2], [-351.5, 644.6], [-345, 647.5], [-338.3, 650.5],
    [-330.3, 654], [-322, 655.5], [-314, 659.8], [-368.2, 654], [-358, 673.2],
    [-348, 681.8], [-337.2, 687.1], [-329.6, 685.2], [-320.5, 685.8], [-308.3, 680.7],
    [-371.5, 651.3],
  ] },
  // Childcare corner, then the wooded bank across the lane from the courts.
  { layer: "edge", points: [
    [61.4, 547.2], [65, 550.3], [55, 543.1], [51.8, 551.4], [48.2, 557.4],
    [59.2, 553.4],
  ] },
  { layer: "wood", points: [
    [101.1, 391], [104.5, 382], [109, 372], [113.3, 364], [117.3, 354],
    [122.5, 345], [109, 396.2], [114.5, 387], [120.1, 378], [124, 368],
    [128.7, 359.7], [133, 349.7], [136, 378.6], [132, 388.6], [123, 402],
    [116.1, 405.7], [127.9, 396.7], [139.6, 366],
  ] },
  // Ground-west W6–W8. Keep the clearing around the stone platform and
  // the gravel entrance open. The canopy does not imply a route between them.
  { layer: "wood", points: [
    [-300.2, 410.1], [-307.7, 402.6], [-315.6, 396.8], [-328.5, 399.5],
    [-311.2, 414], [-322.8, 409.3], [-331.8, 417.2], [-342.3, 420.5],
    [-303.3, 421.6], [-315.2, 424.9], [-325.4, 429.4], [-334.9, 432.4],
    [-352.7, 440.1], [-349.1, 450.7], [-338.1, 451.5], [-328.2, 445.2],
    [-313.6, 437.3], [-303.8, 432.3], [-318.8, 449.2], [-306.3, 453.6],
    [-357.2, 454.1], [-343.7, 462.4], [-332.5, 462.1], [-321.2, 460.6],
    [-290.2, 378.9], [-282.7, 376.7], [-273.9, 378.5], [-264.9, 379.5],
  ] },
  { layer: "edge", points: [
    [-330.7, 384.1], [-307.4, 391.4], [-296.4, 393.7], [-289.7, 409.9],
    [-391.2, 434.8], [-403.2, 433.1], [-421.6, 422.5], [-442.2, 407.5],
  ] },
  // W11–W15. Across the parking lane from Eden, then behind SAY, the
  // church-side beds and the second rank behind the dining hall.
  { layer: "wood", points: [
    [-368.5, 487.3], [-366.2, 498.7], [-367.6, 510.2], [-365, 521.4],
    [-358.2, 492.1], [-355.8, 504.2], [-356.5, 517.3], [-356.9, 531.1],
    [-347.9, 524.3], [-355.2, 545.4], [-361.1, 556.6], [-348, 558.1],
    [-318.4, 581.1], [-308.1, 576.7], [-297.3, 581.2], [-285.3, 579.3],
    [-373.9, 658.5], [-364.4, 669.4], [-353.2, 678.2], [-342.8, 686.7],
    [-332.2, 686.6], [-323.3, 691.4], [-314.1, 692.5],
  ] },
  { layer: "edge", points: [
    [-371.5, 496.1], [-369.6, 525.3], [-372.7, 535.2], [-366.1, 545.9],
    [-314.9, 586.5], [-303.4, 587.4], [-291.4, 589.4], [-376.8, 614.8],
  ] },
];

// Trunk height to crown tip, crown radius and trunk radius, in metres.
const profiles = {
  wood: [13.7, 6.7, 0.24], edge: [10.8, 4.45, 0.23],
  garden: [6.5, 3.15, 0.18], lawn: [3.65, 1.65, 0.11],
};

export const infillTrees = stands.flatMap(({ layer, points }) => points.map(([x, z]) => {
  // Stable variation local to this tree, independent of the western forest seed.
  const phase = Math.abs(x * 2.37 + z * 0.51) % (2 * Math.PI);
  const [height, spread, radius] = profiles[layer];
  return { x, z, phase, height: height * (1 + 0.13 * Math.cos(phase)),
    spread: spread * (1 + 0.14 * Math.sin(phase)), radius,
    pine: false, foreground: layer === "edge" || layer === "garden" };
}));

// Low, overlapping groups only where the bank is visible. Do not close the
// gap facing the rotary basin, the shuttle steps, or the childcare crossing.
export const lowPlanting: readonly (readonly [x: number, z: number, width: number, height: number])[] = [
  [-196.6, 574.3, 1.7, 1.4], [-197.2, 576.4, 1.85, 1.2], [-198.6, 578.4, 1.9, 1.5],
  [-199.2, 580.6, 1.9, 1.1], [-200.1, 582.6, 1.88, 1.4], [-200.8, 584.5, 1.72, 1.25],
  [-195.3, 562.3, 1.45, 1.17], [-196.2, 564.2, 1.73, 1.3], [-198.4, 566.2, 1.76, 1.1],
  [-95.7, 567.6, 1.71, 1.04], [-93.7, 568.5, 1.62, 1.3], [-91.6, 569.3, 1.75, 1.24],
  [-88.4, 570.2, 1.65, 1.1], [-86.2, 570.9, 1.43, 1.25], [-83.5, 571.8, 1.65, 1.45],
  [-64, 596.1, 1.53, 1.3], [-63, 594.4, 1.8, 1.1], [-62, 593.1, 1.45, 1.5],
  [-432.1, 561.5, 1.25, 0.91], [-431.5, 563.1, 1.41, 1.16], [-430.8, 565.3, 1.45, 1.02],
  [-293.3, 394.9, 1.68, 0.95], [-291.6, 396.5, 1.22, 0.7], [-285.6, 400.6, 1.15, 1.44],
  [-298.5, 410, 1.91, 1.2], [-301, 408.5, 1.88, 1.46], [-304.3, 408, 1.89, 1.5],
  [-353, 435.7, 2.4, 1.62], [-351, 439.3, 2.1, 1.1], [-348.9, 446.7, 1.76, 1.4],
  [-370.5, 527.2, 1.54, 1.23], [-371.5, 530.1, 1.71, 1.01], [-372.3, 534, 1.63, 1.25],
  [-317.4, 582.6, 1.57, 1.24], [-315.5, 583.8, 1.76, 1.02], [-313.3, 583.4, 1.52, 1.27],
  [59.4, 546.8, 1.52, 1.08], [60.8, 548.2, 1.45, 1.05], [62.5, 549.3, 1.38, 1.22],
  [64.1, 549.7, 1.29, 1.04], [65.7, 550.9, 1.25, 1], [66.2, 552.5, 1.2, 0.82],
];

// The sports lane bends to the east below the final tree. End before the
// school sign and leave both sides of the crossing free.
export const sportsBanks = [
  [[94.9, 380], [98.3, 369.4], [101.1, 360.9], [104, 350.4], [105.6, 345.1]],
  [[102.4, 390.5], [106.1, 380.2], [109.3, 370.1], [113.2, 359.7], [116, 354]],
] as const;
