import type { WorldPoint } from "./campusWorld";
import { insideRing } from "./groundMovement";
import { terrainHeight } from "./terrain";
import type { WorldMesh } from "./worldMesh";

// A single byte per 6 m campus cell. Only the height envelope is reflected,
// not a second render of the scene. Zero denotes open sky even below the datum.
export const canopyGrid = { west: -792, south: -54, width: 192, height: 136, step: 6 } as const;

export function canopyHeights({ positions, colors, ranges }: ReturnType<WorldMesh["finish"]>) {
  const { west, south, width, height, step } = canopyGrid;
  const pixels = new Uint8Array(width * height);
  for (const range of ranges) {
    if (range.finish !== "greenery" || range.layer !== "solid") continue;
    const end = (range.start + range.count) * 3;
    for (let i = range.start * 3; i < end; i += 3) {
      // Exclude the trunks, railings and cast shadows from the skyline.
      if (colors[i + 1] <= colors[i] || colors[i + 1] <= colors[i + 2]) continue;
      const x = Math.floor((positions[i] - west) / step);
      const z = Math.floor((positions[i + 2] - south) / step);
      if (x < 0 || z < 0 || x >= width || z >= height) continue;
      const index = x + z * width;
      const level = Math.round((positions[i + 1] + 16) * 2);
      pixels[index] = Math.max(pixels[index], Math.min(255, level));
    }
  }
  return pixels;
}

// WebGL 1 LUMINANCE_ALPHA lets the three existing reflection samples read
// roofs and crowns together. Both channels use the same half-metre datum.
export function reflectionHeights(scene: ReturnType<WorldMesh["finish"]>,
  buildings: readonly {points: readonly WorldPoint[]; height: number}[]) {
  const leaves = canopyHeights(scene);
  const pixels = new Uint8Array(leaves.length * 2);
  for (let i = 0; i < leaves.length; i++) pixels[2*i+1] = leaves[i];
  const { west, south, width, height, step } = canopyGrid;
  for (const {points, height: rise} of buildings) {
    if (points.length < 3) continue;
    const xs = points.map(p => (p.x - west)/step), zs = points.map(p => (p.z - south)/step);
    const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(width-1, Math.floor(Math.max(...xs)));
    const z0 = Math.max(0, Math.floor(Math.min(...zs))), z1 = Math.min(height-1, Math.floor(Math.max(...zs)));
    const roof = terrainHeight(points[0].x,points[0].z) + rise;
    for (let z=z0; z<=z1; z++) for (let x=x0; x<=x1; x++) {
      if (!insideRing(west+(x+0.5)*step, south+(z+0.5)*step, points)) continue;
      const index = 2*(x+z*width);
      pixels[index] = Math.max(pixels[index], Math.min(255, Math.round((roof+16)*2)));
    }
  }
  return pixels;
}
