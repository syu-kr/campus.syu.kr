import type { WorldPoint } from "./campusWorld";

const points = (coordinates: readonly (readonly [number, number])[]): WorldPoint[] =>
  coordinates.map(([x, z]) => ({ x, z }));

// VWorld building rings, transformed to the campus coordinate system.
// The register joins the two wings differently than the public GIS geometry.
export const westMemorialBuildingId = 1019613106;
export const westMemorialHeight = 18.9;

export const multiHallOutline = points([
  [-404.64, 584.52], [-402.73, 586.97], [-401.47, 590.20], [-400.74, 593.75],
  [-398.71, 596.30], [-398.19, 596.13], [-395.75, 594.23], [-393.70, 594.32],
  [-386.31, 589.11], [-383.43, 586.46], [-382.31, 585.25], [-378.68, 584.67],
  [-378.09, 583.88], [-375.00, 579.53], [-373.71, 578.75], [-372.83, 577.54],
  [-372.36, 575.97], [-372.58, 574.42], [-373.32, 573.26], [-374.25, 572.41],
  [-376.04, 572.05], [-377.25, 572.27], [-385.93, 561.02], [-385.45, 559.37],
  [-385.53, 557.75], [-386.57, 556.23], [-387.67, 555.39], [-389.19, 555.15],
  [-390.57, 555.32], [-402.67, 563.77], [-406.13, 566.58], [-408.20, 569.53],
  [-409.54, 574.74], [-412.85, 574.16], [-414.50, 575.55], [-414.47, 576.29],
  [-414.16, 576.87], [-412.98, 578.35], [-412.02, 578.66], [-407.84, 581.48],
]);

export const campusChurchOutline = points([
  [-421.93, 610.73], [-418.26, 610.33], [-415.81, 609.08], [-413.66, 607.63],
  [-411.31, 605.34], [-406.79, 599.42], [-402.62, 598.40], [-401.17, 597.46],
  [-400.82, 595.90], [-400.92, 593.20], [-401.65, 590.00], [-402.91, 586.89],
  [-404.91, 584.42], [-408.13, 581.39], [-412.05, 578.75], [-414.41, 577.84],
  [-416.35, 578.14], [-417.46, 579.12], [-418.95, 582.67], [-427.71, 585.83],
  [-430.84, 588.41], [-433.81, 592.34], [-435.24, 595.60], [-435.45, 599.00],
  [-435.27, 601.80], [-435.61, 608.94], [-427.41, 610.15],
]);

// Use the outer perimeter for map lookup and shadows. The door-level wall
// footprints separately expose the recesses hidden by the roof projection.
export const westMemorialOutline = [
  ...campusChurchOutline.slice(0, 9), ...multiHallOutline.slice(4, 38),
  ...campusChurchOutline.slice(15),
];

export const diningBuildingId = 382309970;
export const diningBuildingHeight = 11.4;
export const diningBuildingOutline = points([
  [-326.91, 607.53], [-331.33, 606.23], [-335.22, 605.63], [-336.28, 605.86],
  [-336.49, 607.31], [-339.39, 606.98], [-342.40, 607.02], [-345.21, 607.48],
  [-344.91, 604.59], [-346.80, 604.66], [-348.45, 605.21], [-349.73, 630.24],
  [-349.86, 636.36], [-346.96, 636.47], [-346.49, 635.75], [-346.20, 632.10],
  [-337.79, 632.66], [-337.95, 634.74], [-328.46, 635.11],
]);

// The GIS return on the southwest eave projects 0.26 m past the glass wall.
export const diningBuildingFootprint = { points: diningBuildingOutline.filter((_, i) => i !== 9) };
