import { expect, it } from "vitest";
import { buildings } from "./campusWorld";
import { distanceToEdge } from "./groundMovement";
import { drawPenielEntrance } from "./penielEntrance";
import { drawSalemEntrance, salemEntrance } from "./salemEntrance";
import { drawWestDormExterior, penielBuildingId, salemBuildingId } from "./westDormExteriors";
import { WorldMesh } from "./worldMesh";

function vertices(draw: (mesh: WorldMesh) => void) {
  const mesh = new WorldMesh();
  draw(mesh);
  const { positions, colors } = mesh.finish();
  return Array.from({ length: positions.length / 3 }, (_, i) => ({
    x: positions[3 * i], y: positions[3 * i + 1], z: positions[3 * i + 2],
    r: colors[3 * i], g: colors[3 * i + 1], b: colors[3 * i + 2],
  }));
}

it.each([penielBuildingId, salemBuildingId])("keeps the single sash and six paired bays on the short wing of %i", id => {
  const { points } = buildings.find(b => b.id === id)!;
  const [bend, tip] = id === penielBuildingId ? [points[1], points[2]] : [points[2], points[3]];
  const windows = vertices(mesh => drawWestDormExterior(mesh, points, id))
    .filter(p => p.b - p.r > 15 && distanceToEdge(p, bend, tip) < 0.09);
  const edges = (height: number) => new Set(windows.filter(p => Math.abs(p.y - height) < 0.005)
    .map(p => Math.round(100 * Math.hypot(p.x - bend.x, p.z - bend.z))));
  // The low opening pane sits below a much taller pane. Both share the same jambs.
  const sashes = edges(1.32);
  expect(sashes.size).toBe(2 * 13);
  expect([...sashes].filter(cm => cm < 290)).toHaveLength(2);
  expect(edges(2.79)).toEqual(sashes);
  expect(edges(7.65).size).toBe(2 * 12);
});

it("centres one pair of pulls on the Salem tactile approach and a second pair on the left door", () => {
  const { door, start: { yaw } } = salemEntrance;
  const handles = vertices(drawSalemEntrance).filter(p => Math.abs(p.y - 1.08) < 0.005)
    .map(p => (p.x - door.x) * Math.cos(yaw) - (p.z - door.z) * Math.sin(yaw));
  for (const seam of [0, -2.84]) {
    const offsets = handles.map(u => u - seam).filter(u => Math.abs(u) < 0.13);
    expect(offsets.some(u => u < -0.06)).toBe(true);
    expect(offsets.some(u => u > 0.06)).toBe(true);
  }
  expect(handles.some(u => u > -2.5 && u < -0.3)).toBe(false);
});

it("curves the Peniel shelter down from the forecourt to the parking edge", () => {
  const roof = vertices(drawPenielEntrance).filter(p => p.z > 565 && p.y > 1.8 && p.g > p.r + 35);
  const heights = new Set(roof.map(p => p.y));
  expect(heights.size).toBeGreaterThan(3);
  expect(roof.some(p => p.z < 566 && p.y > 2.4)).toBe(true);
  expect(roof.some(p => p.z > 569 && p.y < 2)).toBe(true);
});
