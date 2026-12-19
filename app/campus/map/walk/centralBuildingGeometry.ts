import type { WorldPoint } from "./campusWorld";

// VWorld GIS building layer, 2026-11-06. The library's south return and west recess
// are distinct edges. The roof clerestory reaches the registered 13.8 m.
const libraryPoints = [
  [-98.54, 513.24], [-104.17, 528.10], [-85.18, 535.12], [-84.09, 532.27],
  [-55.57, 542.50], [-43.57, 509.29], [-70.24, 499.52], [-70.93, 501.80],
  [-73.09, 501.09], [-71.90, 497.14], [-94.26, 488.85], [-102.52, 511.40],
].map(([x, z]): WorldPoint => ({ x, z }));
export const libraryBuilding = { id: 382309963, height: 11.5, points: libraryPoints };
export const libraryClerestoryHeight = 13.8;

// VWorld's main wall corners. The facade modules draw the separate glass bays
// from the school plan and street views, along with the ground-floor entrances.
const paulPoints = [[-60.43, 473.02], [-5.97, 489.01], [-0.10, 469.80], [-54.58, 453.69]]
  .map(([x, z]): WorldPoint => ({ x, z }));
export const paulBuilding = { id: 382309962, height: 15.99, points: paulPoints };
