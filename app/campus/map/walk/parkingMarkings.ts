import type { WorldMesh } from "./worldMesh";

type Point = readonly [x: number, z: number];

export function drawParkingLine(mesh: WorldMesh, a: Point, b: Point, height: number, color: number, width = 0.11) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  if (!length) return;
  const x = -dz * width / (2 * length), z = dx * width / (2 * length);
  mesh.quad([a[0] - x, height, a[1] - z], [a[0] + x, height, a[1] + z],
    [b[0] + x, height, b[1] + z], [b[0] - x, height, b[1] - z], color);
}

type ParkingRow = {
  first: Point;
  last: Point;
  depth: number;
  bays: number;
  height?: number;
  color?: number;
  backLine?: boolean;
};

// Positive depth is on the left looking along the lane-side edge from first to last.
export function drawParkingRow(mesh: WorldMesh, {
  first, last, depth, bays, height = 0.062, color = 0xe7e3d8, backLine = true,
}: ParkingRow) {
  const dx = last[0] - first[0], dz = last[1] - first[1], length = Math.hypot(dx, dz);
  const offset: Point = [-dz * depth / length, dx * depth / length];
  for (let i = 0; i <= bays; i++) {
    const a: Point = [first[0] + dx * i / bays, first[1] + dz * i / bays];
    drawParkingLine(mesh, a, [a[0] + offset[0], a[1] + offset[1]], height, color);
  }
  if (backLine) drawParkingLine(mesh, [first[0] + offset[0], first[1] + offset[1]],
    [last[0] + offset[0], last[1] + offset[1]], height, color);
}
