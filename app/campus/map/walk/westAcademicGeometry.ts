import type { WorldPoint } from "./campusWorld";

const outline = (coordinates: readonly (readonly [number, number])[]): WorldPoint[] =>
  coordinates.map(([x, z]) => ({ x, z }));

// VWorld building polygons. Roof heights without a register value follow LoD4.
export const theologyBuilding = { id: 382309972, height: 14.5, points: outline([
  [-269.32, 425.82], [-270.39, 426.66], [-266.06, 432.13], [-264.9, 431.53],
  [-259.75, 438.39], [-261.03, 439.09], [-252.36, 450.6], [-249.88, 449.17],
  [-250.28, 448.57], [-237.92, 439.3], [-237.7, 439.57], [-235.5, 438.34],
  [-244.41, 426.61], [-245.67, 427.66], [-260.41, 407.76], [-259.1, 407.27],
  [-267.57, 395.41], [-269.61, 396.73], [-269.38, 397.11], [-281.77, 406.35],
  [-281.99, 406.08], [-284.24, 407.68], [-275.88, 419.31], [-274.68, 418.66],
]) };
export const theologyFrontWall = [theologyBuilding.points[16], theologyBuilding.points[11]] as const;
export const theologyLowerWall = [theologyBuilding.points[19], theologyBuilding.points[18]] as const;

export const smithBuilding = { id: 1535572129, height: 4.05, points: outline([
  [-288.14, 430.33], [-295.35, 436.21], [-284.63, 450.60], [-296.3, 458.92],
  [-290.68, 467.14], [-271.22, 453.19],
]) };
export const smithFrontWall = [smithBuilding.points[0], smithBuilding.points[5]] as const;

export const samuelBuilding = { id: 381133973, height: 11.5, points: outline([
  [-331.19, 527.75], [-335.03, 530.55], [-331.46, 535.21], [-327.46, 532.45],
  [-307.4, 559.34], [-299.4, 553.26], [-318.38, 528.56], [-314.91, 526.0],
  [-321.37, 517.39], [-324.83, 519.72], [-343.15, 494.59], [-351.28, 500.79],
]) };
export const samuelFrontWall = [samuelBuilding.points[8], samuelBuilding.points[7]] as const;
export const samuelRearWall = [samuelBuilding.points[4], samuelBuilding.points[11]] as const;
export const musicBuilding = { id: 382309969, height: 12.75, points: outline([
  [-222.36, 576.93], [-226.32, 571.31], [-218.06, 566.11], [-223.41, 558.04],
  [-235.79, 567.12], [-233.98, 569.59], [-234.93, 570.33], [-242.66, 559.34],
  [-254.68, 569.55], [-249.62, 576.77], [-259.75, 583.58], [-252.07, 594.33],
  [-237.43, 582.95], [-233.55, 587.94], [-227.72, 583.78], [-232.08, 577.92],
  [-229.01, 575.58], [-226.33, 579.87],
]) };

export const sayFrontWall = outline([[-284.81, 553.97], [-296.18, 561.81]]);
export const sayRearWall = outline([[-288.22, 548.48], [-299.73, 556.49]]);
