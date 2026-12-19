import type { WorldPoint } from "./campusWorld";

// Half widths left/right along each mapped way. Keep the nominal clearance
// envelope for tree placement. Only the asphalt between the verges changes.
// Widths are estimated from photographs.
export const libraryLawnOffset = 1.95;
export const libraryBayOffset = 2.75;

export function carriagewayEdges(id: number, p: WorldPoint, half: number): readonly [number, number] {
  switch (id) {
    case 968368464: // R19, garden kerb to parallel parking line (1212021310).
      return [libraryLawnOffset, libraryBayOffset];
    case 1483392076: // R28 and R29 both have the planted median on the left.
    case 1483392082:
      // Retain the existing outer kerb and flare into the fountain markings.
      return [p.z > 528 ? 2.55 : 2.35, half];
    case 968368474: // R27, only the Science 1 bend (1212021108/1130/1138).
      // The adjoining greenhouse apron and marked bays are separate surfaces.
      if (p.x >= -28 && p.z >= 606) {
        // The mapped line runs close to the bank here. The inside
        // parking stripe is 3.57 m from it, not centred on the road.
        if (p.x >= -14 && p.x < 0) return [3.57, 0.63];
        if (p.x >= -23 && p.x < -14) return [3.35, 0.85];
        return [2.1, 2.1];
      }
      break;
  }
  return [half, half];
}
