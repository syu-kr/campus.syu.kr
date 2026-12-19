import { northGreenhouseNeighbor } from "./buildingsSupplement";
import type { WorldPoint } from "./campusWorld";

const point = ([x, z]: number[]): WorldPoint => ({ x, z });

// VWorld GIS outlines and registered heights for the three green roofs visible
// together in the September 2026 school aerial. Retain their OSM way IDs.
export const greenhouseNorthBuildings = [
  { id: 382309983, height: 7.7,
    points: [[-102.16,725.26],[-102.37,726.66],[-99.14,726.89],[-98.46,722.19],
      [-97.42,722.25],[-96.92,714.73],[-99.62,714.51],[-99.53,713.48],
      [-108.28,712.59],[-108.96,717.51],[-109.92,717.39],[-110.58,723.70],
      [-105.73,724.23],[-105.75,725.01]].map(point) },
  { id: 382309984, height: 7.7,
    points: [[-84.48,727.28],[-84.48,728.60],[-81.04,728.90],[-80.74,724.21],
      [-79.80,724.26],[-79.00,717.12],[-81.93,716.86],[-81.88,715.55],
      [-90.41,714.43],[-91.21,719.49],[-92.03,719.36],[-92.77,725.54],
      [-87.96,726.18],[-87.91,727.02]].map(point) },
  northGreenhouseNeighbor,
];
