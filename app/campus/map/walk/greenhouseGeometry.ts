import { frame } from "./worldMesh";

// The two VWorld polygons correspond to the brick and glazed parts of the
// 2002 greenhouse. The 13.4 m registration is for the whole building.
export const greenhouseMain = {
  id: 1535572122,
  height: 13.4,
  points: [
    { x: -81.06, z: 656.60 }, { x: -66.85, z: 658.25 },
    { x: -69.50, z: 676.88 }, { x: -83.59, z: 675.37 },
  ],
};

export const greenhouseGrowingRange = {
  id: 8000000012,
  name: "",
  // Eave and ridge estimates from the VWorld 3D model, checked against photos.
  eave: 5.6,
  height: 10.6,
  points: [
    { x: -65.65, z: 654.71 }, { x: -31.23, z: 658.78 },
    { x: -32.56, z: 674.50 }, { x: -68.09, z: 669.81 },
  ],
};

// 1212021141 and the orthophoto show twelve spans. Share the beam
// centres and their estimated setback from the glazing with collision.
const [west, east] = greenhouseGrowingRange.points;
const length = Math.hypot(east.x - west.x, east.z - west.z);
const south = frame(west.x, west.z, -Math.atan2(east.z - west.z, east.x - west.x));
export const greenhouseSupports = { depth: 1.83, foot: 0.32 };
const bays = 12, inset = 0.075;
const { depth, foot } = greenhouseSupports;
export const greenhousePosts = Array.from({ length: bays + 1 }, (_, i) => {
  const u = inset + (length - 2 * inset) * i / bays;
  const [x, , z] = south(u, 0, -depth);
  return { u, x, z, radius: foot / Math.SQRT2 };
});

export const greenhouseRearAddition = {
  id: 8000000013,
  name: "",
  // Approximate crest of the low addition visible in VWorld LoD4.
  height: 4.4,
  points: [
    { x: -69.44, z: 676.89 }, { x: -63.89, z: 677.26 },
    { x: -63.07, z: 671.15 }, { x: -68.46, z: 670.23 },
  ],
};

export const workyardShed = {
  id: 8000000014,
  name: "",
  // The register has no valid height. Approximate the crest from VWorld LoD4.
  height: 4.4,
  points: [
    { x: -86.70, z: 682.05 }, { x: -56.14, z: 685.72 },
    { x: -56.73, z: 691.83 }, { x: -87.27, z: 688.50 },
  ],
};

export const scienceOneServiceShed = {
  id: 8000000015,
  name: "",
  // The small gabled roof is distinct from the equipment beside it in LoD4.
  height: 2.55,
  points: [
    { x: -42.30, z: 640.68 }, { x: -40.54, z: 634.73 },
    { x: -36.24, z: 636.13 }, { x: -38.16, z: 642.19 },
  ],
};
